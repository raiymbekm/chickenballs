// Publishes releases from the CBR release board (board/) to the website.
//
// Runs in the "Refresh latest release and publish" workflow. It reads the
// board's Scheduled and Released items from Supabase, and once an item's
// release date has passed it looks the track up on the streaming services.
// As soon as at least one streaming link is verified, the track is added to
// the catalog (with the board's cover, genre and audio for local play) and
// featured as the latest release if it is the newest. Later runs keep adding
// links as more services list the track, for 90 days after release.
//
// Needs the SUPABASE_SERVICE_KEY repository secret: the project's secret API key
// (Supabase → Project Settings → API Keys → Secret keys, starts with sb_secret_). Without it the script does nothing.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const key = process.env.SUPABASE_SERVICE_KEY;
if (!key) {
  console.log('SUPABASE_SERVICE_KEY is not set; skipping board releases.');
  process.exit(0);
}
const configText = await fs.readFile(path.join(root, 'board', 'config.js'), 'utf8');
const supabase = configText.match(/url:\s*"([^"]+)"/)[1];

const readJson = async name => JSON.parse(await fs.readFile(path.join(root, name), 'utf8'));
const settings = await readJson('release-settings.json');
const catalog = await readJson('catalog.json');
let latest = await readJson('latest-release.json');
const artworkText = await fs.readFile(path.join(root, 'artwork.js'), 'utf8');
const artwork = JSON.parse(artworkText.split('=').slice(1).join('=').trim().replace(/;\s*$/, ''));

const today = new Date().toISOString().slice(0, 10);
const daysSince = date => (Date.parse(today) - Date.parse(date)) / 86400000;
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/\s*[([]?(feat\.?|ft\.?)\s.*$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
const decode = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
// Same request headers as update-latest.mjs: with a browser user agent, Spotify
// serves an empty app shell instead of the release page.
const browser = {'Accept-Language': 'en-US,en;q=0.9'};
async function get(url, options = {}) {
  const response = await fetch(url, {headers: browser, signal: AbortSignal.timeout(25000), ...options});
  if (!response.ok) throw Error(`${response.status} ${url}`);
  return response;
}
const text = async url => (await get(url)).text();
const json = async url => (await get(url)).json();

// ---- Board ----
// New-style Supabase secret keys (sb_secret_…) go in the apikey header only; a
// legacy service_role key is a JWT and also goes in Authorization.
const db = key.startsWith('sb_') ? {apikey: key} : {apikey: key, Authorization: `Bearer ${key}`};
async function boardItems() {
  const response = await fetch(`${supabase}/rest/v1/docs?select=id,data&col=eq.items&limit=5000`, {headers: db, signal: AbortSignal.timeout(25000)});
  if (!response.ok) throw Error(`Board read failed: ${response.status} ${await response.text()}`);
  return (await response.json()).map(row => ({id: row.id, ...row.data}));
}
// Ticks "Released" and "Added to chickenballsrecords.com" on the board item. Re-reads the item
// first so an edit made in the meantime is kept.
async function tickBoard(id) {
  const response = await fetch(`${supabase}/rest/v1/docs?select=data&col=eq.items&id=eq.${encodeURIComponent(id)}`, {headers: db});
  const [row] = response.ok ? await response.json() : [];
  if (!row) return;
  const data = row.data;
  data.checks = (data.checks || []).map(([label, done]) => [label, /^released$|added to chickenballsrecords/i.test(label) ? 1 : done]);
  if (data.kind === 'scheduled') data.kind = 'released';
  Object.assign(data, {by: 'site', at: Date.now(), act: 'added to chickenballsrecords.com'});
  const patch = await fetch(`${supabase}/rest/v1/docs?col=eq.items&id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH', headers: {...db, 'Content-Type': 'application/json', Prefer: 'return=minimal'},
    body: JSON.stringify({data, updated_at: new Date().toISOString()})
  });
  if (!patch.ok) console.warn(`Could not tick the board item ${id}: ${patch.status}`);
}

// ---- Streaming lookups. Each returns {url, ...extra} or null. ----
const artistIds = settings.spotifyArtists || {};
const spotifyAlbumCache = {};
async function spotify(title, artist) {
  const artistId = artistIds[artist];
  if (!artistId) return null;
  if (!spotifyAlbumCache[artistId]) {
    const page = await text(`https://open.spotify.com/artist/${artistId}`);
    spotifyAlbumCache[artistId] = [...new Set([...page.matchAll(/\/album\/([A-Za-z0-9]{22})/g)].map(m => m[1]))].slice(0, 15);
  }
  for (const album of spotifyAlbumCache[artistId]) {
    const page = await text(`https://open.spotify.com/album/${album}`);
    const meta = name => decode(page.match(new RegExp(`<meta[^>]*property="${name}"[^>]*content="([^"]+)"`))?.[1] ||
      page.match(new RegExp(`<meta[^>]*content="([^"]+)"[^>]*property="${name}"`))?.[1] || '');
    const names = [meta('og:title'), decode(page.match(/<title>(.*?) - (?:Single|EP|Album|Compilation) by /)?.[1] || '')];
    for (const m of page.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)) {
      try { names.push(JSON.parse(m[1]).name); } catch {}
    }
    if (!names.some(name => norm(name) === norm(title))) continue;
    if (!page.includes(`/artist/${artistId}`) && !page.includes(`spotify:artist:${artistId}`)) continue;
    const track = page.match(/(?:\/track\/|spotify:track:)([A-Za-z0-9]{22})/)?.[1];
    return {
      url: track ? `https://open.spotify.com/track/${track}` : `https://open.spotify.com/album/${album}`,
      spotify: track || album, spotifyKind: track ? 'track' : 'album',
      artworkUrl: meta('og:image')
    };
  }
  return null;
}
async function appleMusic(title, artist) {
  const data = await json(`https://itunes.apple.com/search?entity=song&limit=25&term=${encodeURIComponent(artist + ' ' + title)}`);
  const hit = data.results.find(r => norm(r.trackName) === norm(title) && norm(r.artistName) === norm(artist));
  return hit ? {url: hit.trackViewUrl, durationSeconds: hit.trackTimeMillis ? hit.trackTimeMillis / 1000 : null} : null;
}
async function deezer(title, artist) {
  const data = await json(`https://api.deezer.com/search?q=${encodeURIComponent(`artist:"${artist}" track:"${title}"`)}`);
  const hit = (data.data || []).find(r => norm(r.title) === norm(title) && norm(r.artist?.name) === norm(artist));
  return hit ? {url: hit.link} : null;
}
// YouTube Music tracks are uploads on the artist's auto-generated "<artist> - Topic" channel.
async function youtubeMusic(title, artist) {
  const page = await text(`https://www.youtube.com/results?search_query=${encodeURIComponent(artist + ' ' + title)}`);
  const data = JSON.parse(page.match(/var ytInitialData = (.*?);<\/script>/s)?.[1] || 'null');
  const found = [];
  const walk = v => {
    if (!v || typeof v !== 'object') return;
    if (v.videoRenderer) found.push(v.videoRenderer);
    for (const child of Object.values(v)) walk(child);
  };
  walk(data);
  const hit = found.find(v => norm(v.title?.runs?.map(r => r.text).join('')) === norm(title) &&
    norm(v.ownerText?.runs?.map(r => r.text).join('')) === norm(`${artist} - Topic`));
  return hit ? {url: `https://music.youtube.com/watch?v=${hit.videoId}`, youtube: hit.videoId} : null;
}
const lookups = {spotify, appleMusic, deezer, youtubeMusic};

// ---- Files ----
async function download(url, target) {
  const bytes = Buffer.from(await (await get(url, {signal: AbortSignal.timeout(120000)})).arrayBuffer());
  await fs.mkdir(path.dirname(path.join(root, target)), {recursive: true});
  await fs.writeFile(path.join(root, target), bytes);
  return bytes;
}
const safe = id => id.replace(/[^\w-]/g, '');
async function localAudio(item) {
  const au = typeof item.au === 'string' ? item.au : '';
  if (au.startsWith('../assets/audio/')) {
    const file = au.slice(3);
    try { const bytes = await fs.readFile(path.join(root, file)); return {audio: file, bytes}; } catch {}
  }
  if (au.startsWith(supabase + '/storage/')) {
    const file = `assets/audio/board/${safe(item.id)}.mp3`;
    return {audio: file, bytes: await download(au, file)};
  }
  return null;
}
async function cover(item, spotifyArtwork) {
  const url = item.coverFull || item.img || spotifyArtwork;
  if (!url || !/^https:\/\//.test(url)) return null;
  const file = `assets/artwork/board-${safe(item.id)}.jpg`;
  await download(url, file);
  return file;
}

// The board's genre can be a whole sentence; the site shows a short name.
const GENRES = [[/drum\s*(&|and|n)\s*bass|\bdnb\b|\bd&b\b|jump[- ]?up/i, 'Drum & bass'], [/dubstep|brostep/i, 'Dubstep'], [/hardstyle/i, 'Hardstyle'], [/uk garage|\bukg\b|garage/i, 'UK garage'],
  [/drumstep/i, 'Drumstep'], [/moombah/i, 'Moombahton'], [/future bass/i, 'Future bass'], [/bass house/i, 'Bass house'], [/electro house/i, 'Electro house'], [/techno/i, 'Techno'], [/trance/i, 'Trance'], [/house/i, 'House'], [/trap/i, 'Trap']];
function shortGenre(text) {
  const first = GENRES.map(([pattern, name]) => ({name, index: text.search(pattern)})).filter(g => g.index >= 0).sort((a, b) => a.index - b.index)[0];
  return text.length <= 24 ? text : first ? first.name : 'Electronic';
}

// ---- Main ----
const items = (await boardItems()).filter(item => !item.del && ['scheduled', 'released'].includes(item.kind) &&
  item.t && item.d && item.d <= today && daysSince(item.d) <= 90);
console.log(`${items.length} board releases are out and inside the 90-day link window.`);
let changed = false;
const published = [], toTick = [];
for (const item of items) {
  const artist = item.a && item.a !== 'Unassigned' ? item.a : null;
  if (!artist) { console.log(`Skipping "${item.t}": no artist on the board.`); continue; }
  let entry = catalog.find(t => t.boardId === item.id) ||
    catalog.find(t => norm(t.title) === norm(item.t) && t.artist === artist && t.releaseStatus === 'official');
  const links = {...(entry?.streamingLinks || {})};
  for (const [platform, url] of Object.entries(item.links || {})) if (/^https:\/\//.test(url) && !links[platform]) links[platform] = url;
  const found = {};
  for (const [platform, lookup] of Object.entries(lookups)) {
    if (links[platform] && platform !== 'spotify') continue;
    if (links[platform] && entry?.spotify) continue;
    try {
      const hit = await lookup(item.t, artist);
      if (hit) { links[platform] = hit.url; found[platform] = hit; }
    } catch (error) { console.warn(`${platform} lookup for "${item.t}" failed: ${error.message}`); }
  }
  if (!Object.keys(links).length) { console.log(`"${item.t}" is not on any streaming service yet.`); continue; }
  const before = JSON.stringify(entry?.streamingLinks || {});
  if (!entry) {
    const id = found.spotify ? `spotify-${found.spotify.spotify}` : `board-${safe(item.id)}`;
    entry = {title: item.t, id, artist, type: 'Release', releaseStatus: 'official', label: 'Chicken Balls Records',
      releaseDate: item.d, officialReleaseDate: item.d, releaseDateSource: 'Release board', officialReleaseDateSource: 'Release board',
      description: `${item.t}, the new ${String(item.ep || 'single').toLowerCase() === 'single' ? 'single' : 'release'} from ${artist}, released on Chicken Balls Records.`};
    catalog.unshift(entry);
    published.push(item);
  }
  entry.boardId = item.id;
  if ((item.checks || []).some(([label, done]) => /added to chickenballsrecords/i.test(label) && !done)) toTick.push(item.id);
  entry.streamingLinks = links;
  if (found.spotify) Object.assign(entry, {spotify: found.spotify.spotify, spotifyKind: found.spotify.spotifyKind});
  if (found.youtubeMusic && !entry.youtube) entry.youtube = found.youtubeMusic.youtube;
  if (item.genre && !entry.genre) entry.genre = shortGenre(String(item.genre).trim());
  const seconds = found.appleMusic?.durationSeconds;
  if (seconds && !entry.duration) Object.assign(entry, {durationSeconds: seconds, duration: `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`});
  if (!entry.audio) {
    try {
      const local = await localAudio(item);
      if (local) Object.assign(entry, {audio: local.audio, audioBytes: local.bytes.length, audioSha256: crypto.createHash('sha256').update(local.bytes).digest('hex')});
    } catch (error) { console.warn(`Audio for "${item.t}" failed: ${error.message}`); }
  }
  if (!entry.artwork && !artwork[entry.id]) {
    try {
      const file = await cover(item, found.spotify?.artworkUrl);
      if (file) { entry.artwork = file; artwork[entry.id] = {title: `${artist} - ${item.t}`, artwork: file, artworkSource: 'Release board', provider: 'Official release artwork'}; }
    } catch (error) { console.warn(`Cover for "${item.t}" failed: ${error.message}`); }
  }
  entry.releaseVerification = {checkedAt: today, reason: `Exact title and artist found on ${Object.keys(links).join(', ')}.`, sources: Object.values(links)};
  if (published.includes(item) || JSON.stringify(links) !== before) { changed = true; console.log(`${published.includes(item) ? 'Published' : 'Updated links for'} "${item.t}": ${Object.keys(links).join(', ')}`); }
}

if (changed) {
  const newest = catalog.filter(t => t.boardId && items.some(i => i.id === t.boardId)).sort((a, b) => b.releaseDate.localeCompare(a.releaseDate))[0];
  if (newest && (newest.id === latest.id || newest.releaseDate >= latest.releaseDate)) {
    latest = {...(newest.id === latest.id ? latest : {}), ...newest, verifiedAt: new Date().toISOString()};
    await fs.writeFile(path.join(root, 'latest-release.json'), JSON.stringify(latest, null, 2) + '\n');
    await fs.writeFile(path.join(root, 'latest-release.js'), ('window.latestRelease = ' + JSON.stringify(latest, null, 2) + ';\n').replace(/\n/g, '\r\n'));
  }
  await fs.writeFile(path.join(root, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
  await fs.writeFile(path.join(root, 'catalog.js'), 'const catalog = ' + JSON.stringify(catalog, null, 2) + ';\n');
  await fs.writeFile(path.join(root, 'artwork.js'), ('const artwork = ' + JSON.stringify(artwork, null, 2) + ';\n').replace(/\n/g, '\r\n'));
}
// Tick the board only once the site files are written; the workflow publishes them next.
for (const id of toTick) await tickBoard(id).catch(error => console.warn(`Could not tick the board item ${id}: ${error.message}`));
console.log(changed ? 'Board releases saved.' : 'No board release changes.');
