"""Stage a release-candidate asset directory; never deploy or change live flags."""
import hashlib
import json
from pathlib import Path
import shutil
import sys
from zipfile import ZipFile

SOURCE = Path(__file__).resolve().parent
MACHINES = ['general','emperor','officer','soldier','king','knight','army','guard','scholar','knight-2','knight-3']
SPECIAL_JPG = {'emperor-master','arkin-master','bull-master'}
# Explicit client allowlist: do not publish server handlers or test fixtures.
CLIENT = ('preview.html','preview.css','preview.mjs','cards.json','play.mjs',
          'core.mjs','battle.mjs','dice.mjs','layout.mjs','guide.mjs',
          'session.mjs','pilot-basics.mjs')
def stage(destination):
    dest = Path(destination).resolve()
    if dest == SOURCE or SOURCE in dest.parents:
        raise ValueError('Use an isolated output directory')
    dest.mkdir(parents=True, exist_ok=True)
    if any(dest.iterdir()):
        raise ValueError('Output directory must be empty')
    cards = json.loads((SOURCE/'cards.json').read_text())
    expected = {'machines/'+name+'.png' for name in MACHINES}
    expected |= {'pilots/'+p['id']+('.jpg' if p['id'] in SPECIAL_JPG else '.png') for p in cards['pilots']}
    if len(expected) != 28:
        raise ValueError('Unexpected card count')
    with ZipFile(SOURCE/'battleroyal-cards.zip') as archive:
        names = archive.namelist()
        if len(names) != len(set(names)) or set(names) != expected|{'manifest.json'}:
            raise ValueError('Unexpected archive member')
        if archive.testzip() is not None:
            raise ValueError('Corrupt archive')
        hashes = {}
        for name in sorted(expected):
            info = archive.getinfo(name)
            if not 0 < info.file_size <= 3_000_000:
                raise ValueError('Unexpected image size')
            raw = archive.read(name)
            if name.endswith('.png') and not raw.startswith(b'\x89PNG\r\n\x1a\n'):
                raise ValueError('Invalid PNG')
            if name.endswith('.jpg') and not raw.startswith(b'\xff\xd8'):
                raise ValueError('Invalid JPEG')
            target = dest/'cards'/name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(raw)
            hashes[name] = hashlib.sha256(raw).hexdigest()
    for name in CLIENT:
        shutil.copyfile(SOURCE/name,dest/name)
    (dest/'asset-index.json').write_text(json.dumps({'files':sorted(expected),'sha256':hashes},sort_keys=True),encoding='utf-8')
    print('BattleRoyal staged: 28 validated individual card images, explicit client files, no ZIP or server handlers.')
if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('usage: python3 stage.py OUTPUT_DIRECTORY')
    stage(sys.argv[1])
