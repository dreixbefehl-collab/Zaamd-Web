"""Copy four exact original app audio files; no audio conversion or game-rule changes."""
import hashlib,pathlib,sys,tempfile,urllib.request,zipfile,subprocess
URL='https://github.com/dreixbefehl-collab/Zaamd2/releases/download/ending-v1/Zaamd_BGM_v1.zip'
SHA='7ce89be20f54e47efbd9e8d6be7d23af4fa1cc65463689fbde5859f93a498cee'
FILES=[["4Unit Deployment.mp3","novel-bgm/unit-deployment.mp3"],["2War Room Protocol.mp3","novel-bgm/war-room-protocol.mp3"],["3Unit Lockdown.m4a","novel-bgm/unit-lockdown.m4a"],["13Tactical Aftermathematical End.m4a","novel-bgm/tactical-aftermathematical-end.m4a"]]
def stage(dest):
    with tempfile.TemporaryDirectory() as tmp:
        pack=pathlib.Path(tmp)/'bgm.zip';h=hashlib.sha256();total=0
        with urllib.request.urlopen(urllib.request.Request(URL,headers={'User-Agent':'Zaamd-Web audio staging'}),timeout=60) as response, pack.open('wb') as out:
            while True:
                data=response.read(1024*1024)
                if not data: break
                total+=len(data)
                if total>25*1024*1024: raise ValueError('archive too large')
                h.update(data);out.write(data)
        if total!=21399921 or h.hexdigest()!=SHA: raise ValueError('BGM archive digest mismatch')
        with zipfile.ZipFile(pack) as z:
            for source,target in FILES:
                name='Zaamd_BGM_v1/audio/'+source
                assert z.namelist().count(name)==1
                data=z.read(name);assert len(data)>1000
                out=dest/target;out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(data)
                assert out.read_bytes()==data
                print('VERIFIED original audio',target,len(data),hashlib.sha256(data).hexdigest())
if __name__=='__main__': stage(pathlib.Path(sys.argv[1]).resolve())
