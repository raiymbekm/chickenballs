// Copies the board's own data (every track, the title ideas, planned releases, cover concepts) into its
// private Supabase database, where only signed-in members can read it. None of it is published
// with the website any more: .github/workflows/releases.yml leaves these files out.
//
// The updater's key can always change a row but may not be allowed to add one, so the board makes
// the empty row when a member signs in; until then this reports that the row is missing.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const key = process.env.SUPABASE_SERVICE_KEY?.trim();
if (!key) { console.log('SUPABASE_SERVICE_KEY is not set; the board data stays as it is.'); process.exit(0); }
const readJson = async (name, fallback) => { try { return JSON.parse(await fs.readFile(path.join(root, 'board', name), 'utf8')); } catch (error) { if (error.code === 'ENOENT') return fallback; throw error; } };
const url = (await fs.readFile(path.join(root, 'board/config.js'), 'utf8')).match(/url:\s*"([^"]+)"/)[1] + '/rest/v1/docs';
const headers = {apikey: key, ...(key.startsWith('sb_') ? {} : {Authorization: `Bearer ${key}`}), 'Content-Type': 'application/json'};
async function call(query, options = {}) {
  const response = await fetch(url + query, {...options, headers: {...headers, ...options.headers}, signal: AbortSignal.timeout(25000)});
  const text = await response.text();
  if (!response.ok) throw Error(`Database answered ${response.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

const row = '?col=eq.base&id=eq.main', tracks = await readJson('tracks.json', null);
if (!tracks) { console.log('No board files here.'); process.exit(0); }
const data = {tracks, sync: await readJson('sync-status.json', null), ...await readJson('base.json', {})};
const [current] = await call(row + '&select=data');
if (!current) {
  try {
    await call('', {method: 'POST', headers: {Prefer: 'return=minimal'}, body: JSON.stringify({col: 'base', id: 'main', data, updated_at: new Date().toISOString()})});
    console.log(`Board data saved: ${tracks.length} tracks.`);
  } catch (error) { console.log(`::warning::The board's private row does not exist yet. A member has to sign in on the board once. (${error.message})`); }
} else {
  // The database sorts keys its own way, so compare without their order.
  const sorted = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v);
  if (sorted(current.data) === sorted(data)) console.log('Board data is up to date.');
  else {
    const saved = await call(row + '&select=id', {method: 'PATCH', headers: {Prefer: 'return=representation'}, body: JSON.stringify({data, updated_at: new Date().toISOString()})});
    if (!saved?.length) throw Error('The board data was not saved');
    console.log(`Board data saved: ${tracks.length} tracks.`);
  }
}
