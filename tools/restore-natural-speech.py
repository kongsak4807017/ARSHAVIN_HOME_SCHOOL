"""Restore only completed, hash-verified audio from our previous build artifact."""
import hashlib
import json
import pathlib
import re
import shutil
import sys

root = pathlib.Path(__file__).resolve().parents[1]
source = root / sys.argv[1] / 'wordcraft'
audit = source / 'speech-natural/audit.json'
if not audit.exists():
    print('No interrupted-build artifact to restore; using repository/cache files.')
    sys.exit(0)
restored = 0
for row in json.loads(audit.read_text(encoding='utf-8')):
    path = row['path']
    if not re.fullmatch(r'speech-natural/(th|en)/[a-f0-9]{24}\.mp3', path):
        raise ValueError('Unexpected recording path')
    original = source / path
    if not original.exists():
        continue
    data = original.read_bytes()
    if len(data) != row['bytes'] or hashlib.sha256(data).hexdigest() != row['sha256']:
        raise ValueError('Interrupted-build file failed integrity validation')
    target = root / 'wordcraft' / path
    if target.exists():
        continue
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(original, target)
    restored += 1
print(f'Restored {restored} completed recordings without contacting the speech service.')
