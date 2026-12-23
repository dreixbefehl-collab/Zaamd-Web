"""Fingerprint the two staged candidate clients. No deployment or approval authority."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

PREFIXES = ('battleroyal-preview', 'fumblez-preview')
def fingerprint(root, commit):
    if not re.fullmatch(r'[0-9a-f]{40}', commit):
        raise ValueError('A full immutable candidate commit is required')
    files = {}
    for prefix in PREFIXES:
        directory = root / prefix
        if not directory.is_dir() or directory.is_symlink():
            raise ValueError('Missing candidate namespace: ' + prefix)
        for path in sorted(directory.rglob('*')):
            if path.is_symlink():
                raise ValueError('Symlink not allowed: ' + str(path))
            if path.is_file():
                files[path.relative_to(root).as_posix()] = hashlib.sha256(path.read_bytes()).hexdigest()
    for required in ('battleroyal-preview/online.html', 'battleroyal-preview/online.mjs',
                     'fumblez-preview/fumblez-four-unit/index.html',
                     'fumblez-preview/fumblez-four-unit/app.mjs'):
        if required not in files:
            raise ValueError('Missing candidate entry: ' + required)
    return {'schema': 1, 'commit': commit, 'files': files}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=('write', 'verify'))
    parser.add_argument('root', type=Path)
    parser.add_argument('manifest', type=Path)
    args = parser.parse_args()
    root, manifest = args.root.resolve(), args.manifest.resolve()
    if root == manifest or root in manifest.parents:
        raise ValueError('Manifest must stay outside staged public assets')
    commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
    current = fingerprint(root, commit)
    if args.mode == 'write':
        with manifest.open('x', encoding='utf8') as out:
            json.dump(current, out, sort_keys=True, indent=2)
            out.write('\n')
    elif json.loads(manifest.read_text(encoding='utf8')) != current:
        raise SystemExit('Candidate differs from the recorded immutable commit or staged bytes')
    print('Candidate fingerprint:', commit, len(current['files']), 'files; not an approval')

if __name__ == '__main__':
    main()
