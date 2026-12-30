// Keeps cover images web-sized. Cover files can arrive as multi-megabyte originals (3000 px and up);
// the site never shows those. This script, run by version-assets.mjs before every publish:
//  1. shrinks any cover in assets/artwork over 1200 px or 500 KB, in place (used in the enlarged view),
//  2. writes a 640 px copy to assets/artwork/small/ for the cards and the player,
//     and records it as "small" in artwork.js.
// The copy's name holds a hash of its source, so a replaced cover gets a fresh copy by itself.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = file => path.join(root, file);
const FOLDER = 'assets/artwork/', SMALL = FOLDER + 'small/';
const convert = (...args) => execFileSync('convert', args, {stdio: ['ignore', 'pipe', 'pipe']});
const size = file => convert(at(file) + '[0]', '-format', '%w %h', 'info:').toString().split(' ').map(Number);

export async function shrinkCovers() {
  try { execFileSync('convert', ['-version'], {stdio: 'ignore'}); }
  catch { console.log('::warning::ImageMagick is missing, so covers were not resized.'); return; }
  const text = await fs.readFile(at('artwork.js'), 'utf8');
  const artwork = JSON.parse(text.slice(text.indexOf('{')).trim().replace(/;$/, ''));
  const isCover = file => typeof file === 'string' && file.startsWith(FOLDER) && /\.(jpe?g|png|webp)$/i.test(file);
  await fs.mkdir(at(SMALL), {recursive: true});
  const keep = new Set();
  let shrunk = 0, made = 0;
  for (const entry of Object.values(artwork)) {
    const file = entry.artwork;
    if (!isCover(file)) continue;
    try {
      let bytes = await fs.readFile(at(file)), [width, height] = size(file);
      if (Math.max(width, height) > 1200 || bytes.length > 500e3) {
        const temporary = at(file) + '.tmp.jpg';
        convert(at(file) + '[0]', '-resize', '1200x1200>', '-colorspace', 'sRGB', '-strip', '-interlace', 'Plane', '-quality', '80', temporary);
        const smaller = await fs.readFile(temporary);
        if (smaller.length < bytes.length * .95) { await fs.writeFile(at(file), bytes = smaller); [width, height] = size(file); shrunk++; }
        await fs.rm(temporary);
      }
      if (Math.max(width, height) <= 640) { delete entry.small; continue; }
      const small = `${SMALL}${path.parse(file).name}-${crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.jpg`;
      if (!await fs.access(at(small)).then(() => true, () => false)) {
        convert(at(file) + '[0]', '-resize', '640x640>', '-strip', '-interlace', 'Plane', '-quality', '78', at(small));
        made++;
      }
      entry.small = small; keep.add(path.basename(small));
    } catch (error) { console.log(`::warning::Cover ${file} was not resized: ${error.message.split('\n')[0]}`); if (entry.small) keep.add(path.basename(entry.small)); }
  }
  for (const name of await fs.readdir(at(SMALL))) if (!keep.has(name)) await fs.rm(at(SMALL + name));
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const next = ('const artwork = ' + JSON.stringify(artwork, null, 2) + ';\n').replace(/\n/g, eol);
  if (next !== text) await fs.writeFile(at('artwork.js'), next);
  console.log(`Covers: ${shrunk} shrunk, ${made} small copies made.`);
}
