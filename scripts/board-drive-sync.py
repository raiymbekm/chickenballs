#!/usr/bin/env python3
"""Add new Google Drive tracks to the CBR label board (board/tracks.json).

Usage: python3 -I scripts/board-drive-sync.py MANIFEST.json [REPO_ROOT]

MANIFEST is a JSON list, one object per Drive audio file in the shared folder
that is not on the board yet:
  {"id": "<drive file id>", "title": "<file name>", "created": "<RFC 3339>",
   "path": "<local path of the downloaded mp3, or null if it could not be downloaded>"}

Each file becomes an Unreleased track. A downloaded mp3 is copied to
assets/audio/<id>.mp3 so the board's player can play it; without one the track
keeps its Drive link only. board/sync-status.json records the time of the run.
"""
import json, os, re, shutil, subprocess, sys, datetime

manifest = json.load(open(sys.argv[1]))
DEFAULT_ALIAS = 'peacepipe04'  # the shared Drive folder is the Peacepipe04 folder
root = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else '.')
tp = os.path.join(root, 'board', 'tracks.json')
tracks = json.load(open(tp))
known = set()
for t in tracks:
    m = re.search(r'/d/([\w-]+)', t.get('drive') or '')
    if m: known.add(m.group(1))
    known.add(t['id'])
try:
    known |= {a['id'] for a in json.load(open(os.path.join(root, 'archive-files.json')))}
except FileNotFoundError:
    pass

def clean(name):
    t = re.sub(r'\.(mp3|wav|flac|m4a|aiff?)$', '', name, flags=re.I)
    alias = DEFAULT_ALIAS
    for a in ('Fetch Quest', 'peacepipe04'):
        if re.match(re.escape(a) + r'\s*-\s*', t, re.I):
            alias, t = a, re.sub(re.escape(a) + r'\s*-\s*', '', t, count=1, flags=re.I)
    t = re.sub(r'[_ ]?(mastered|master)([_ ]?mp3)?$', '', t, flags=re.I).strip(' _-')
    return t or name, alias

def duration(path):
    try:
        s = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                                           '-of', 'default=nw=1:nk=1', path], text=True).strip())
        return int(round(s))
    except Exception:
        return None

added = []
for f in manifest:
    fid = f['id']
    if not re.fullmatch(r'[\w-]{10,80}', fid) or fid in known:
        continue
    title, alias = clean(f['title'])
    t = {'id': 'drive-' + fid, 't': title, 'a': alias, 's': 'unofficial',
         'd': (f.get('created') or '')[:10] or None, 'dur': None, 'sec': None, 'img': None,
         'drive': f'https://drive.google.com/file/d/{fid}/view?usp=drivesdk', 'yt': None,
         'fn': f['title'], 'ep': None, 'links': {}, 'shared': True, 'au': None}
    p = f.get('path')
    if p and os.path.isfile(p) and os.path.getsize(p) > 10000:
        dst = os.path.join(root, 'assets', 'audio', fid + '.mp3')
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(p, dst)
        t['au'] = f'../assets/audio/{fid}.mp3'
        sec = duration(dst)
        if sec:
            t['sec'], t['dur'] = sec, f'{sec // 60}:{sec % 60:02d}'
    tracks.append(t)
    known.add(fid)
    added.append(title)

json.dump(tracks, open(tp, 'w'), ensure_ascii=False, separators=(',', ':'))
status = {'lastSync': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
          'added': added}
json.dump(status, open(os.path.join(root, 'board', 'sync-status.json'), 'w'), ensure_ascii=False)
print(json.dumps(status, ensure_ascii=False))
