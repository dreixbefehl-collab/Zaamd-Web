"""Read-only inspection of public, pinned chapter-one release assets.
Do not extract arbitrary archive entries or change the app repository.
"""
import urllib.request, zipfile, hashlib, pathlib, tempfile, re, collections, json
BASE='https://github.com/dreixbefehl-collab/Zaamd2/releases/download/ending-v1/'
ASSETS={
'Zaamd_Story_Panels_Chapter1_v5.zip':'4d1b64f9d333cc1a49302a25c5ad5b7bbef8e3ee1cefd969f84cb65f453c1fc8',
'Zaamd_Story_Images_Chapter1_v1.zip':'dd3b518044925527e0d5577392fec5cc5a2e059dd1ac5061a9eac2ad953bbc6e',
'Zaamd_Images_v9.zip':'65130b7df20603da0eb80d9fdc95c6adfd18039a2c432e9c73780e7d3dd68ecf',
}
SOURCE='https://raw.githubusercontent.com/dreixbefehl-collab/Zaamd2/d1998c94683e64b3e4e29416a5247f45a21cf8cf/Zaamd_Clean_Rebuild.zip'
def download(url, dest, digest=None):
    h=hashlib.sha256(); total=0
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Zaamd-Web chapter1 inspection'}),timeout=60) as response, dest.open('wb') as out:
        while True:
            b=response.read(1024*1024)
            if not b: break
            total+=len(b)
            if total>100*1024*1024: raise ValueError('archive exceeds inspection bound')
            out.write(b); h.update(b)
    if digest and h.hexdigest()!=digest: raise ValueError('sha256 mismatch')
    print('VERIFIED',dest.name,total,h.hexdigest())
with tempfile.TemporaryDirectory() as tmp:
    folder=pathlib.Path(tmp)
    for name,digest in ASSETS.items():
        dest=folder/name
        download(BASE+name,dest,digest)
        with zipfile.ZipFile(dest) as archive:
            entries=[x for x in archive.infolist() if not x.is_dir()]
            print('ARCHIVE',name,'entries',len(entries),'uncompressed',sum(x.file_size for x in entries))
            print('EXTENSIONS',collections.Counter(pathlib.PurePosixPath(x.filename).suffix for x in entries))
            print('DIRECTORIES',collections.Counter(str(pathlib.PurePosixPath(x.filename).parent) for x in entries))
            for x in entries[:350]: print('ENTRY',x.filename,x.file_size)
            for x in entries:
                if x.file_size<=100000 and pathlib.PurePosixPath(x.filename).suffix.lower() in {'.json','.txt','.md','.csv'} and re.search(r'story|chapter|panel|manifest|mapping|index',x.filename,re.I):
                    print('MANIFEST',x.filename,archive.read(x).decode('utf-8',errors='replace')[:10000])
    dest=folder/'source.zip';download(SOURCE,dest)
    with zipfile.ZipFile(dest) as archive:
        entries=[x for x in archive.infolist() if not x.is_dir()]
        print('SOURCE ENTRIES',len(entries))
        for x in entries:
            if re.search(r'story|chapter|panel|novel|lib/main\.dart|pubspec\.yaml',x.filename,re.I):
                print('SOURCE ENTRY',x.filename,x.file_size)
        for x in entries:
            if x.file_size>6*1024*1024 or not x.filename.endswith('.dart'): continue
            content=archive.read(x).decode('utf-8',errors='replace')
            lines=content.splitlines()
            patterns=r'Zaamd_Story_|story.?panels?|chapter1|story.?images?|小説|脱走、戦闘|始まりの終わり|第12話'
            hits=[i for i,l in enumerate(lines) if re.search(patterns,l,re.I)]
            if not hits: continue
            print('SOURCE MATCHES',x.filename,len(hits))
            selected=set()
            for i in hits[:150]: selected.update(range(max(0,i-3),min(len(lines),i+5)))
            for i in sorted(selected): print(f'{i+1}: {lines[i][:600]}')

    with zipfile.ZipFile(dest) as archive:
        content=archive.read('Zaamd_Clean_Rebuild/lib/main.dart').decode('utf-8')
        lines=content.splitlines()
        print('BGM SOURCE READER')
        for i in range(4246-1,4465): print(f'{i+1}: {lines[i]}')
        hits=[i for i,l in enumerate(lines) if re.search(r'storyBgm|storyMusic|episodeBgm|chapter1Bgm|novelBgm|Zaamd_BGM_v1|class .*Bgm',l,re.I)]
        selected=set()
        for i in hits: selected.update(range(max(0,i-8),min(len(lines),i+16)))
        for i in sorted(selected): print(f'BGM {i+1}: {lines[i]}')
    bgm=folder/'bgm.zip'
    download(BASE+'Zaamd_BGM_v1.zip',bgm)
    with zipfile.ZipFile(bgm) as archive:
        for x in archive.infolist():
            if not x.is_dir(): print('BGM ENTRY',x.filename,x.file_size)
