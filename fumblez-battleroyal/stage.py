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
          'session.mjs','pilot-basics.mjs','battle-view.mjs','remote-client.mjs','online.html','online.mjs','password-code.mjs','card-picker.mjs','bgm.mjs','se.mjs','practice.html','practice.mjs',
          'deck-editor.mjs','deck-editor.css','pilot-deck.mjs','deck-battle.mjs','deck-play.mjs',
          'deck-battle-view.mjs','deck-view-parts.mjs','deck-view-parts.css','deck-visuals.mjs',
          'deck-practice.html','deck-practice.mjs','public-guide-client.mjs','new-guide.html','lesson-entry.mjs','inma-lesson.mjs','lesson-battle.mjs','lesson-client.mjs','lesson.css','deck-guide.mjs','three-player-stages.mjs','eleven-stage-challenge.mjs','inma-dialogue.mjs','deck-rules.html','pilot-marks.mjs','special-info.mjs')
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
        paths = {}
        for name in sorted(expected):
            info = archive.getinfo(name)
            if not 0 < info.file_size <= 3_000_000:
                raise ValueError('Unexpected image size')
            raw = archive.read(name)
            if raw.startswith(bytes.fromhex('89504e470d0a1a0a')):
                ext = '.png'
            elif raw.startswith(bytes.fromhex('ffd8')):
                ext = '.jpg'
            elif raw.startswith(b'RIFF') and raw[8:12] == b'WEBP':
                ext = '.webp'
            else:
                raise ValueError('Unsupported image format: '+name+' '+raw[:12].hex())
            actual = str(Path(name).with_suffix(ext))
            paths[name] = actual
            if actual != name:
                print('Card format corrected: '+name+' -> '+actual)
            target = dest/'cards'/actual
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(raw)
            hashes[name] = hashlib.sha256(raw).hexdigest()
    back = SOURCE.parent/'fumblez'/'card-back.webp'
    raw = back.read_bytes()
    if not (raw[:4] == b'RIFF' and raw[8:12] == b'WEBP'):
        raise ValueError('Invalid legacy card back')
    shutil.copyfile(back,dest/'card-back.webp')
    for name in CLIENT:
        shutil.copyfile(SOURCE/name,dest/name)
    (dest/'asset-index.json').write_text(json.dumps({'files':sorted(expected),'sha256':hashes,'paths':paths},sort_keys=True),encoding='utf-8')
    print('BattleRoyal staged: 28 validated individual card images, explicit client files, no ZIP or server handlers.')
if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('usage: python3 stage.py OUTPUT_DIRECTORY')
    stage(sys.argv[1])
