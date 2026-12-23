"""Assemble old public BR and new gated candidates without changing public files.
Local/CI staging only. Never deploy or authorize a promotion.
"""
import argparse
import hashlib
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
PRIVATE = ('battleroyal-preview', 'fumblez-preview')

def git_head(path):
    return subprocess.check_output(['git', '-C', str(path), 'rev-parse', 'HEAD'], text=True).strip()

def run_stage(source, script, destination, *args):
    subprocess.run([sys.executable, str(source / script), str(destination), *args], check=True)

def hashes(root, exclude=()):
    return {p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in root.rglob('*') if p.is_file() and p.relative_to(root).parts[0] not in exclude}

def main():
    p = argparse.ArgumentParser()
    p.add_argument('public_checkout', type=Path)
    p.add_argument('public_sha')
    p.add_argument('destination', type=Path)
    p.add_argument('manifest', type=Path)
    a = p.parse_args()
    old, dest, manifest = a.public_checkout.resolve(), a.destination.resolve(), a.manifest.resolve()
    if not re.fullmatch(r'[a-f0-9]{40}', a.public_sha) or git_head(old) != a.public_sha:
        raise ValueError('Public baseline checkout does not match the pinned full commit')
    if old == ROOT or git_head(old) == git_head(ROOT):
        raise ValueError('Public baseline must be a separate checkout of the old revision')
    if dest == ROOT or ROOT in dest.parents or dest == old or old in dest.parents:
        raise ValueError('Use isolated output outside source trees')
    if dest.exists() and any(dest.iterdir()):
        raise ValueError('Destination must be empty')
    run_stage(old, 'fumblez-battleroyal/stage.py', dest)
    if any((dest / n).exists() for n in PRIVATE):
        raise ValueError('Private namespace collision')
    baseline = hashes(dest)
    if 'online.html' not in baseline or 'online.mjs' not in baseline:
        raise ValueError('Missing public baseline')
    run_stage(ROOT, 'fumblez-battleroyal/stage.py', dest, '--owner-preview')
    run_stage(ROOT, 'fumblez-four-unit/stage.py', dest)
    if hashes(dest, PRIVATE) != baseline:
        raise ValueError('Candidate staging changed existing public assets')
    run_stage(ROOT, 'fumblez-candidate-manifest.py', 'write', str(dest), str(manifest))
    run_stage(ROOT, 'fumblez-candidate-manifest.py', 'verify', str(dest), str(manifest))
    print('Public asset bytes preserved:', a.public_sha, len(baseline), 'files')
    print('Candidate asset staging verified; no deployment or approval granted.')

if __name__ == '__main__':
    main()
