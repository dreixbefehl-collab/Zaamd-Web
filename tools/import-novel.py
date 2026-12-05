"""Stage only the current production app's chapter-one covers and panels.
The source package is public; a pinned digest prevents silent version drift.
No second-chapter data, no image transformations, no repository write access.
"""
import hashlib, json, pathlib, re, sys, tempfile, urllib.request, zipfile
URL='https://github.com/dreixbefehl-collab/Zaamd2/releases/download/ending-v1/Zaamd_Images_v9.zip'
SHA='65130b7df20603da0eb80d9fdc95c6adfd18039a2c432e9c73780e7d3dd68ecf'
COUNTS=[8,13,11,10,12,25,25,30,30,35,33,34]
ROOT=pathlib.Path(__file__).resolve().parents[1]
def catalog():
    raw=(ROOT/'novel-catalog.mjs').read_text(encoding='utf-8')
    return json.loads(raw.split('Object.freeze(',1)[1].rsplit(');',1)[0])
def import_assets(dest):
    entries=catalog()
    assert len(entries)==12
    with tempfile.TemporaryDirectory() as tmp:
        pack=pathlib.Path(tmp)/'images.zip'
        h=hashlib.sha256(); total=0
        with urllib.request.urlopen(urllib.request.Request(URL,headers={'User-Agent':'Zaamd-Web chapter1 staging'}),timeout=60) as response, pack.open('wb') as out:
            while True:
                b=response.read(1024*1024)
                if not b: break
                total+=len(b)
                if total>50*1024*1024: raise ValueError('archive too large')
                h.update(b);out.write(b)
        if h.hexdigest()!=SHA: raise ValueError('chapter one package digest mismatch')
        assert total==43230462
        with zipfile.ZipFile(pack) as z:
            paths=[x.filename for x in z.infolist() if not x.is_dir()]
            expected=set()
            for ep,n in enumerate(COUNTS,1):
                tag=f'{ep:02}'
                row=entries[ep-1]
                prefix=f'assets/novel/c1-e{tag}/'
                assert row['id']==f'c1-e{tag}' and row['chapter']==1 and row['episode']==ep
                sources=[f'Zaamd_Images/images/covers/episode_{tag}.jpg']+[f'Zaamd_Images/panels/ep{tag}/panel_{i:02}.webp' for i in range(1,n+1)]
                targets=[prefix+'000.jpg']+[prefix+f'{i:03}.webp' for i in range(1,n+1)]
                assert row['pages']==targets
                for source,target in zip(sources,targets):
                    assert paths.count(source)==1,source
                    data=z.read(source)
                    assert len(data)>100,source
                    if target.endswith('.webp'): assert data[:4]==b'RIFF' and data[8:12]==b'WEBP',source
                    else: assert data[:2]==b'\xff\xd8',source
                    out=dest/target
                    out.parent.mkdir(parents=True,exist_ok=True)
                    out.write_bytes(data)
                    assert out.read_bytes()==data
                    expected.add(target)
            actual={str(p.relative_to(dest)) for p in (dest/'assets/novel').rglob('*') if p.is_file()}
            assert actual==expected and len(actual)==278
            all_panels={p for p in paths if re.fullmatch(r'Zaamd_Images/panels/ep\d{2}/panel_\d{2}\.webp',p)}
            assert len(all_panels)==266
            print('VERIFIED exact production chapter 1: 12 covers, 266 panels; 278 unchanged images')
if __name__=='__main__':
    if len(sys.argv)!=2: raise SystemExit('usage: import-novel.py STAGING_DIRECTORY')
    import_assets(pathlib.Path(sys.argv[1]).resolve())
