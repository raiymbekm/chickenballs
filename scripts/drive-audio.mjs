// Copies the Google Drive tracks to Cloudflare R2 so the website and the board
// play them in their own players instead of Google's.
//
// Runs in the "Refresh latest release and publish" workflow:
//  1. Adds new MP3s from the shared Drive folders to the board (board/tracks.json).
//  2. Copies every track that has a Drive link but no audio in this repository to R2.
//     A file replaced in Drive is copied again, because the size is part of its name.
//  3. Points the track's audio at the copy in catalog.json/.js and board/tracks.json.
// A track that can't be copied keeps its Drive link and is tried again next time.
//
// Needs the CLOUDFLARE_R2_TOKEN repository secret (an R2 "Admin Read & Write" API
// token value) and accountId in audio-store-settings.json. Without them it does nothing.
// The Drive files must be shared as "Anyone with the link".
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const API = process.env.R2_API_BASE || 'https://api.cloudflare.com/client/v4';
const DOWNLOAD = process.env.DRIVE_DOWNLOAD_BASE || 'https://drive.usercontent.google.com/download';
const FOLDER = process.env.DRIVE_FOLDER_BASE || 'https://drive.google.com/embeddedfolderview';
const MAX_BYTES = 300e6; // Limit of the R2 upload endpoint.
const SITE_ORIGINS = ['https://chickenballsrecords.com', 'https://www.chickenballsrecords.com', 'https://raiymbekm.github.io'];

export const driveId = url => String(url || '').match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]{10,})/)?.[1];
const resourceKey = url => String(url || '').match(/[?&]resourcekey=([\w-]+)/)?.[1];
const isStored = (url, base) => url.startsWith(base + '/') || /^https:\/\/pub-[\da-f]+\.r2\.dev\//.test(url);

const entities = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'"};
const decode = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
  hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(+dec) : entities[name] ?? all);
export function parseFolder(html) {
  return [...html.matchAll(/id="entry-([\w-]{10,})"[\s\S]*?class="flip-entry-title">([^<]*)</g)]
    .map(m => ({id: m[1], name: decode(m[2]).trim()}));
}
export function cleanTitle(name) {
  let title = name.replace(/\.mp3$/i, ''), artist = 'peacepipe04';
  for (const alias of ['Fetch Quest', 'peacepipe04']) {
    const prefix = new RegExp(`^${alias}\\s*-\\s*`, 'i');
    if (prefix.test(title)) { artist = alias; title = title.replace(prefix, ''); }
  }
  title = title.replace(/[_ ]?(mastered|master)([_ ]?mp3)?$/i, '').replace(/^[ _-]+|[ _-]+$/g, '');
  return {title: title || name, artist};
}
// Seconds of an MP3: the frame count in its Xing/Info header, or its size at a constant bitrate.
export function mp3Seconds(bytes) {
  let at = 0;
  if (bytes.toString('latin1', 0, 3) === 'ID3') at = 10 + ((bytes[6] & 127) << 21 | (bytes[7] & 127) << 14 | (bytes[8] & 127) << 7 | bytes[9] & 127);
  for (const end = Math.min(bytes.length - 200, at + 100000); at < end; at++) {
    if (bytes[at] !== 0xff || (bytes[at + 1] & 0xe6) !== 0xe2) continue; // Layer III only.
    const version = bytes[at + 1] >> 3 & 3, rate = bytes[at + 2] >> 2 & 3, bitrate = bytes[at + 2] >> 4;
    if (version === 1 || rate === 3 || !bitrate || bitrate === 15) continue;
    const mpeg1 = version === 3, hz = [44100, 48000, 32000][rate] / (mpeg1 ? 1 : version === 2 ? 2 : 4);
    const kbps = (mpeg1 ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320] : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160])[bitrate];
    const mono = bytes[at + 3] >> 6 === 3, tag = at + 4 + (mpeg1 ? (mono ? 17 : 32) : (mono ? 9 : 17));
    if (['Xing', 'Info'].includes(bytes.toString('latin1', tag, tag + 4)) && bytes[tag + 7] & 1)
      return bytes.readUInt32BE(tag + 8) * (mpeg1 ? 1152 : 576) / hz;
    return (bytes.length - at) * 8 / (kbps * 1000);
  }
  return null;
}

async function pool(items, size, work) {
  const queue = [...items];
  await Promise.all(Array.from({length: size}, async () => { while (queue.length) await work(queue.shift()); }));
}
async function retry(work) {
  for (let attempt = 1; ; attempt++) {
    try { return await work(); } catch (error) {
      if (attempt === 3 || error.final) throw error;
      await new Promise(done => setTimeout(done, attempt * 2000));
    }
  }
}

// ---- Google Drive ----
const downloadUrl = (id, key) => `${DOWNLOAD}?id=${id}&export=download&confirm=t${key ? `&resourcekey=${key}` : ''}`;
// Google answers with a web page instead of the file when it isn't shared or is over its quota.
function requireAudio(response) {
  const type = response.headers.get('content-type') || '';
  if (!response.ok || !/^(audio\/|application\/octet-stream)/.test(type)) throw Error(`Drive answered ${response.status} ${type}`);
}
async function driveSize(id, key) {
  const response = await fetch(downloadUrl(id, key), {headers: {Range: 'bytes=0-0'}, signal: AbortSignal.timeout(30000)});
  await response.body?.cancel();
  requireAudio(response);
  const size = Number(response.headers.get('content-range')?.split('/')[1]);
  if (!size) throw Error('Drive did not give the file size');
  return size;
}
async function driveDownload(id, key, size) {
  const response = await fetch(downloadUrl(id, key), {signal: AbortSignal.timeout(180000)});
  requireAudio(response);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length !== size) throw Error(`Drive sent ${bytes.length} of ${size} bytes`);
  return bytes;
}
async function driveFolder(id) {
  const response = await fetch(`${FOLDER}?id=${id}`, {signal: AbortSignal.timeout(30000)});
  if (!response.ok) throw Error(`Drive folder answered ${response.status}`);
  const files = parseFolder(await response.text());
  if (!files.length) throw Error('Drive folder listed no files');
  return files;
}

// ---- Cloudflare R2 ----
function r2({accountId, bucket}, token) {
  const buckets = `${API}/accounts/${accountId}/r2/buckets`;
  async function call(url, {method = 'GET', json, body, headers = {}} = {}) {
    const response = await fetch(url, {method, signal: AbortSignal.timeout(180000), body: json ? JSON.stringify(json) : body,
      headers: {Authorization: `Bearer ${token}`, ...(json ? {'Content-Type': 'application/json'} : {}), ...headers}});
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.success) {
      const error = Error(`Cloudflare answered ${response.status}: ${(data?.errors || []).map(e => `${e.code} ${e.message}`).join('; ')}`);
      error.status = response.status;
      error.final = response.status >= 400 && response.status < 500 && response.status !== 429;
      throw error;
    }
    return data;
  }
  return {
    // Creates the bucket if needed, lets the site's players read it, and returns its public address.
    async setUp() {
      try { await call(`${buckets}/${bucket}`); } catch (error) {
        if (error.status !== 404) throw error;
        await call(buckets, {method: 'POST', json: {name: bucket}});
      }
      await call(`${buckets}/${bucket}/cors`, {method: 'PUT', json: {rules: [{
        allowed: {origins: SITE_ORIGINS, methods: ['GET', 'HEAD'], headers: ['range']},
        exposeHeaders: ['Content-Length', 'Content-Range', 'Accept-Ranges'], maxAgeSeconds: 86400}]}});
      const {result} = await call(`${buckets}/${bucket}/domains/managed`, {method: 'PUT', json: {enabled: true}});
      return `https://${result.domain}`;
    },
    async keys() {
      const keys = new Set();
      for (let cursor = ''; ;) {
        const data = await call(`${buckets}/${bucket}/objects?per_page=1000${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
        for (const object of data.result) keys.add(object.key);
        const next = data.result_info?.cursor;
        if (!next || next === cursor || !data.result.length) return keys;
        cursor = next;
      }
    },
    put: (key, bytes) => call(`${buckets}/${bucket}/objects/${key}`, {method: 'PUT', body: bytes, headers: {'Content-Type': 'audio/mpeg'}})
  };
}

export async function run(root, token) {
  const file = name => path.join(root, name);
  const readJson = async name => JSON.parse(await fs.readFile(file(name), 'utf8'));
  const settings = await readJson('scripts/audio-store-settings.json');
  if (!token || !settings.accountId) {
    console.log(`::warning::${token ? 'accountId' : 'The CLOUDFLARE_R2_TOKEN secret'} is not set; Drive tracks keep the Google Drive player.`);
    return null;
  }
  const catalog = await readJson('catalog.json'), tracks = await readJson('board/tracks.json');
  const before = {catalog: JSON.stringify(catalog), tracks: JSON.stringify(tracks)};

  const store = r2(settings, token);
  const managed = await retry(() => store.setUp());
  const base = (settings.publicBase || managed).replace(/\/$/, '');
  const stored = await retry(() => store.keys());
  console.log(`${stored.size} tracks are already on Cloudflare R2 (${base}).`);

  // ---- New files in the Drive folders ----
  const known = new Set((await readJson('archive-files.json')).map(f => f.id));
  const knownNames = new Set(); // File names, and "artist|title" for tracks saved without one.
  const nameKey = (artist, title) => `${artist}|${title}`.toLowerCase();
  for (const t of [...tracks, ...catalog]) {
    for (const [, id] of JSON.stringify(t).matchAll(/\/d\/([\w-]{10,})/g)) known.add(id);
    for (const name of [t.fn, t.originalFilename]) if (name) knownNames.add(name.toLowerCase());
    knownNames.add(nameKey(t.a || t.artist, t.t || t.title));
  }
  const added = [];
  for (const folder of settings.driveFolders) {
    try {
      for (const {id, name} of await retry(() => driveFolder(folder))) {
        if (!/\.mp3$/i.test(name) || known.has(id) || knownNames.has(name.toLowerCase())) continue;
        const {title, artist} = cleanTitle(name);
        if (knownNames.has(nameKey(artist, title))) continue;
        const track = {id: `drive-${id}`, t: title, a: artist, s: 'unofficial', d: new Date().toISOString().slice(0, 10), dur: null, sec: null, img: null,
          drive: `https://drive.google.com/file/d/${id}/view?usp=drivesdk`, yt: null, fn: name, ep: null, links: {}, shared: true, au: null};
        tracks.push(track); added.push(track); known.add(id); knownNames.add(name.toLowerCase()).add(nameKey(artist, title));
      }
    } catch (error) { console.warn(`::warning::Could not check Drive folder ${folder}: ${error.message}`); }
  }

  // ---- Copy ----
  const wanted = new Map(); // Drive id → the tracks that play it.
  const want = (t, field) => {
    const id = driveId(t.drive);
    if (!id || (t[field] && !isStored(t[field], base))) return; // Audio in the repository wins.
    if (!wanted.has(id)) wanted.set(id, {key: resourceKey(t.drive), uses: []});
    wanted.get(id).uses.push([t, field]);
  };
  for (const t of catalog) want(t, 'audio');
  for (const t of tracks) want(t, 'au');
  let copied = 0, failed = 0;
  await pool(wanted, 4, async ([id, {key: rk, uses}]) => {
    try {
      const size = await retry(() => driveSize(id, rk));
      if (size > MAX_BYTES) throw Error(`${Math.round(size / 1e6)} MB is over the ${MAX_BYTES / 1e6} MB limit`);
      const key = `${id}-${size}.mp3`;
      if (!stored.has(key)) {
        const bytes = await retry(() => driveDownload(id, rk, size));
        const seconds = mp3Seconds(bytes);
        if (!seconds) throw Error('not an MP3');
        await retry(() => store.put(key, bytes));
        copied++;
        for (const [t, field] of uses) if (field === 'au' && !t.sec) {
          t.sec = Math.round(seconds);
          t.dur = `${Math.floor(t.sec / 60)}:${String(t.sec % 60).padStart(2, '0')}`;
        }
      }
      for (const [t, field] of uses) t[field] = `${base}/${key}`;
    } catch (error) {
      failed++;
      console.warn(`::warning::"${uses[0][0].title || uses[0][0].t}" was not copied: ${error.message}`);
    }
  });

  if (JSON.stringify(catalog) !== before.catalog) {
    await fs.writeFile(file('catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
    await fs.writeFile(file('catalog.js'), 'const catalog = ' + JSON.stringify(catalog, null, 2) + ';\n');
  }
  if (JSON.stringify(tracks) !== before.tracks) await fs.writeFile(file('board/tracks.json'), JSON.stringify(tracks));
  if (added.length) await fs.writeFile(file('board/sync-status.json'), JSON.stringify({lastSync: new Date().toISOString(), added: added.map(t => t.t)}));
  const result = {wanted: wanted.size, copied, failed, added: added.map(t => t.t)};
  console.log(`Drive tracks: ${wanted.size}, copied now: ${copied}, not copied: ${failed}, new on the board: ${added.length}.`);
  return result;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href)
  await run(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), process.env.CLOUDFLARE_R2_TOKEN?.trim()).catch(error => {
    console.log(`::error::Drive tracks were not copied: ${error.message}`);
    process.exit(1);
  });
