"""Add only a third gated preview to the already reproduced deployed Worker.
No deployment here. Preserve public and both old private asset trees byte-for-byte.
"""
import hashlib,json,subprocess,sys,shutil
from pathlib import Path
ROOT=Path(__file__).resolve().parent
PIN='5700cc043c8feca10d25c4cbee57df6154f912fe'
BASE='b528dc4fca7d45802a59c8a573f84029ba85cbc6'
def head(p):return subprocess.check_output(['git','-C',str(p),'rev-parse','HEAD'],text=True).strip()
def hashes(p):return {f.relative_to(p).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for f in p.rglob('*') if f.is_file()}
def insert(s,a,b):
    if s.count(a)!=1:raise ValueError('unexpected anchor '+a)
    return s.replace(a,b+a,1)
def main():
    public,previous,assets,manifest=map(lambda p:Path(p).resolve(),sys.argv[1:])
    if head(public)!=BASE or head(previous)!=PIN:raise ValueError('pinned checkout mismatch')
    subprocess.run([sys.executable,str(previous/'fumblez-stage-isolated.py'),str(public),BASE,str(assets),str(manifest)],check=True)
    subprocess.run([sys.executable,str(previous/'fumblez-build-preview-worker.py'),str(public),str(assets)],check=True)
    existing=hashes(assets)
    worker=public/'friend-worker.js'
    baseline=worker.read_text()
    subprocess.run([sys.executable,str(ROOT/'fumblez-battleroyal/stage.py'),str(assets/'battleroyal-original-preview')],check=True)
    if {k:v for k,v in hashes(assets).items() if not k.startswith('battleroyal-original-preview/')}!=existing:raise ValueError('existing asset changed')
    imports="import {profileFields as originalProfileFields} from './player-account.mjs';\nimport {originalOwnerCpuPreviewRequest} from './br-original-preview-server/cpu-service.mjs';\nimport {cards as brOriginalCards} from './br-original-preview-server/cards-data.mjs';\nimport {allowedBattleRoyalPilots as originalAllowedPilots,battleRoyalShop as originalReadShop} from './br-original-preview-server/wallet.mjs';\n"
    internal=(ROOT/'br-original-preview-internal.txt').read_text()
    routes=(ROOT/'br-original-preview-routes.txt').read_text()
    source=imports+insert(insert(baseline,"    if(request.method==='GET'&&path==='/battleroyal-preview-access')",internal),"    if(path==='/battleroyal-preview'||path.startsWith('/battleroyal-preview/'))",routes)
    if source.removeprefix(imports).replace(internal,'',1).replace(routes,'',1)!=baseline:raise ValueError('existing worker changed')
    worker.write_text(source)
    dst=public/'br-original-preview-server'
    dst.mkdir()
    for f in (ROOT/'fumblez-battleroyal').glob('*.mjs'):
        if not f.name.endswith('.test.mjs'):shutil.copyfile(f,dst/f.name)
    shutil.copyfile(ROOT/'br-original-preview-home.mjs',public/'fumblez-preview-home.mjs')
    cfg=public/'wrangler-preview-dry-run.json'
    config=json.loads(cfg.read_text())
    config['vars']['BATTLEROYAL_OWNER_PREVIEW_ENABLED']='0'
    config['vars']['FOUR_PREVIEW_ENABLED']='0'
    config['vars']['BR_ORIGINAL_PREVIEW_ENABLED']='1'
    cfg.write_text(json.dumps(config,indent=2))
    manifest.write_text(json.dumps({'commit':head(ROOT),'previous':PIN,'public':BASE,'files':hashes(assets)},sort_keys=True))
    print('Three independent private/public namespaces verified. No deployment.')
if __name__=='__main__':main()
