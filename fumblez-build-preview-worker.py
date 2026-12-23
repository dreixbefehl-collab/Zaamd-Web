"""Build a local-only preview Worker from the pinned public server baseline.

The existing public API, alarms, matchmaking, homepage and shared modules stay
at the old revision. Only the authenticated preview entrypoints are inserted.
No deployment, public promotion or live configuration changes are performed.
"""
import argparse
import json
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parent
PIN = 'b528dc4fca7d45802a59c8a573f84029ba85cbc6'

def git(path, *args):
    return subprocess.check_output(['git', '-C', str(path), *args], text=True).strip()

def insert_before(source, anchor, addition):
    if source.count(anchor) != 1:
        raise ValueError('Unexpected baseline anchor: ' + anchor)
    return source.replace(anchor, addition + anchor, 1)

def extract(source, start, end):
    if source.count(start) != 1:
        raise ValueError('Unexpected candidate anchor: ' + start)
    pos = source.index(start)
    return source[pos:source.index(end, pos + len(start))]

def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError('Unexpected preview route: ' + old)
    return source.replace(old, new, 1)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('public_checkout', type=Path)
    parser.add_argument('assets', type=Path)
    args = parser.parse_args()
    old, assets = args.public_checkout.resolve(), args.assets.resolve()
    if old == ROOT or git(old, 'rev-parse', 'HEAD') != PIN or git(old, 'status', '--porcelain'):
        raise ValueError('A separate clean pinned public checkout is required')
    if not all((assets / f).is_file() for f in ('online.html', 'battleroyal-preview/online.html',
                                               'fumblez-preview/fumblez-four-unit/index.html')):
        raise ValueError('Missing separately staged public or preview assets')
    baseline = (old / 'friend-worker.js').read_text()
    candidate = (ROOT / 'friend-worker.js').read_text()
    four_do = extract(candidate, "    if(path==='/four-preview-owner-access'", '    if(path==="/health"')
    br_do = extract(candidate, "    if(request.method==='GET'&&path==='/battleroyal-preview-access')", '    if(request.method==="POST"&&path==="/battleroyal-api")')
    four_assets = extract(candidate, "    if(path==='/fumblez-preview'||path.startsWith(FOUR_PREVIEW_PREFIX))", "    if(path==='/battleroyal'||")
    br_assets = extract(candidate, "    if(path==='/battleroyal'||path.startsWith('/battleroyal/')||", "    if(path==='/battleroyal-api'||")
    br_assets = replace_once(br_assets, "if(path==='/battleroyal'||path.startsWith('/battleroyal/')||path==='/battleroyal-preview'||path.startsWith('/battleroyal-preview/'))", "if(path==='/battleroyal-preview'||path.startsWith('/battleroyal-preview/'))")
    br_api = extract(candidate, "    if(path==='/battleroyal-api'||path==='/battleroyal-preview-api')", "    if(request.method==='GET'&&path==='/arena-notice-socket')")
    br_api = replace_once(br_api, "if(path==='/battleroyal-api'||path==='/battleroyal-preview-api')", "if(path==='/battleroyal-preview-api')")
    imports = """import {FOUR_PREVIEW_PREFIX,fourPreviewOwner,fourPreviewFetch} from './four-preview-gate.mjs';
import {withOwnerPreviewHome} from './fumblez-preview-home.mjs';
import {ownerCpuPreviewRequest} from './fumblez-preview-server/cpu-service.mjs';
import {cards as brPreviewCards} from './fumblez-preview-server/cards-data.mjs';
import {allowedBattleRoyalPilots,battleRoyalShop} from './fumblez-preview-server/wallet.mjs';
"""
    do_anchor = '    if(path==="/health"'
    # The first health route is unique at the full statement prefix.
    do_anchor = '    if(path==="/health"&&request.method==="GET")'
    public_anchor = "    if(path==='/battleroyal'||path.startsWith('/battleroyal/'))"
    home_anchor = " if(['/rear-home','/test','/practice','/arena','/arena-intro'].includes(path)"
    home_addition = " if(path==='/rear-home')content=await withOwnerPreviewHome(content,request,env,readSession(request));\n"
    additions = [(do_anchor, four_do + br_do), (public_anchor, four_assets + br_assets + br_api), (home_anchor, home_addition)]
    source = baseline
    for anchor, addition in additions:
        source = insert_before(source, anchor, addition)
    source = imports + source
    # Strong invariant: removing the additions must reproduce the old Worker
    # exactly, including public asset routing and the original public API.
    restored = source.removeprefix(imports)
    for _, addition in reversed(additions):
        restored = replace_once(restored, addition, '')
    if restored != baseline:
        raise ValueError('Public Worker changed outside preview additions')
    dest = old / 'fumblez-preview-server'
    if dest.exists() or (old / 'four-preview-gate.mjs').exists():
        raise ValueError('Preview namespace already exists')
    dest.mkdir()
    for file in (ROOT / 'fumblez-battleroyal').glob('*.mjs'):
        if not file.name.endswith('.test.mjs'):
            shutil.copyfile(file, dest / file.name)
    shutil.copyfile(ROOT / 'four-preview-gate.mjs', old / 'four-preview-gate.mjs')
    shutil.copyfile(ROOT / 'fumblez-preview-home.mjs', old / 'fumblez-preview-home.mjs')
    (old / 'friend-worker.js').write_text(source)
    # Separate temporary config only: the checked-in live config remains intact.
    config = json.loads((old / 'wrangler-live.jsonc').read_text())
    config['assets']['directory'] = str(assets)
    config['vars']['BATTLEROYAL_OWNER_PREVIEW_ENABLED'] = '1'
    config['vars']['FOUR_PREVIEW_ENABLED'] = '1'
    (old / 'wrangler-preview-dry-run.json').write_text(json.dumps(config, indent=2))
    print('Original public Worker reproduced byte-for-byte after removing preview additions.')
    print('Separate preview server namespace built; dry-run configuration only.')

if __name__ == '__main__':
    main()
