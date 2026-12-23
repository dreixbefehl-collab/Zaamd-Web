"""Stage only the account-gated four-unit client. Never deploy."""
import shutil
import sys
import tempfile
from pathlib import Path
from importlib.util import spec_from_file_location, module_from_spec

ROOT = Path(__file__).resolve().parent.parent
PREFIX = 'fumblez-preview'
FOUR = ('index.html','style.css','app.mjs','attack-fx.mjs','board.mjs','card-catalog.mjs','combat.mjs','playback-adapter.mjs','reference.mjs','guide-api-client.mjs','guide-registration-client.mjs','shared-shop.mjs','sp-check.mjs','stages.mjs','streak.mjs','view-state.mjs')
BR = ('bgm.mjs','se.mjs','dice.mjs','layout.mjs','pilot-marks.mjs')
def stage(destination):
    root = Path(destination).resolve()
    if root == ROOT or ROOT in root.parents:
        raise ValueError('Use an isolated output directory')
    target = root / PREFIX
    if target.exists():
        raise ValueError('Preview destination already exists')
    root.mkdir(parents=True, exist_ok=True)
    spec = spec_from_file_location('br_stage',ROOT/'fumblez-battleroyal'/'stage.py')
    module = module_from_spec(spec)
    spec.loader.exec_module(module)
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp)/'br'
        module.stage(source)
        for folder in ('fumblez-four-unit','fumblez','fumblez-battleroyal'):
            (target/folder).mkdir(parents=True)
        for name in FOUR:
            shutil.copyfile(ROOT/'fumblez-four-unit'/name,target/'fumblez-four-unit'/name)
        for name in ('engine.mjs','playback.mjs'):
            shutil.copyfile(ROOT/'fumblez'/name,target/'fumblez'/name)
        for name in (*BR,'asset-index.json','card-back.webp'):
            shutil.copyfile(source/name,target/'fumblez-battleroyal'/name)
        shutil.copyfile(ROOT/'fumblez-battleroyal'/'cards-data.mjs',target/'fumblez-battleroyal'/'cards-data.mjs')
        shutil.copytree(source/'cards',target/'fumblez-battleroyal'/'cards')
    print('Four-unit private preview staged; no test fixtures or server modules.')
if __name__ == '__main__':
    if len(sys.argv)!=2:
        raise SystemExit('usage: python3 fumblez-four-unit/stage.py OUTPUT_DIRECTORY')
    stage(sys.argv[1])
