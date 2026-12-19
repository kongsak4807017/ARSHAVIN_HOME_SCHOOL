#!/usr/bin/env node
// Verify signing + every packaged public file against source; write evidence only to build output.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { listAssets } from './android-sync-assets.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const apk=path.join(root,'android/app/build/outputs/apk/debug/app-debug.apk');
const reportPath=path.join(root,'android/app/build/reports/apk-verification.json');
await rm(reportPath,{force:true});
const windows=process.platform==='win32';
const signer=path.join(root,'.android-tools/sdk/build-tools/36.0.0',windows?'apksigner.bat':'apksigner');
if(!existsSync(apk)||!existsSync(signer))throw new Error('Build the debug APK and scoped SDK before verification');
const inspect=String.raw`
import hashlib,json,pathlib,sys,zipfile
apk=pathlib.Path(sys.argv[1])
root=pathlib.Path(sys.argv[2]).resolve()
with zipfile.ZipFile(apk) as archive:
    manifest=json.loads(archive.read('assets/asset-inventory.json'))
    current_sources=set(json.loads(sys.stdin.read()))
    packaged_sources={item['path'] for item in manifest['assets']}
    if current_sources!=packaged_sources:
        raise RuntimeError('APK source file set is stale; rebuild after files were added or removed')
    if manifest.get('entry')!='site/family/index.html':
        raise RuntimeError('Wrong APK launch asset')
    count=0
    total=0
    stale=[]
    for item in manifest['assets']:
        relative=item['path']
        source=(root/relative).resolve()
        if not source.is_relative_to(root):
            raise RuntimeError('Unsafe asset path')
        packaged=archive.read('assets/site/'+relative)
        digest=hashlib.sha256(packaged).hexdigest()
        if len(packaged)!=item['bytes'] or digest!=item['sha256']:
            raise RuntimeError('APK asset checksum mismatch: '+relative)
        if not source.is_file() or hashlib.sha256(source.read_bytes()).hexdigest()!=digest:
            stale.append(relative)
        count+=1
        total+=len(packaged)
    expected={'assets/site/'+item['path'] for item in manifest['assets']}
    actual={name for name in archive.namelist() if name.startswith('assets/site/') and not name.endswith('/')}
    if expected!=actual:
        raise RuntimeError('APK/runtime inventory file set mismatch')
    if count!=manifest['files'] or total!=manifest['bytes']:
        raise RuntimeError('APK inventory totals mismatch')
    if stale:
        raise RuntimeError('APK is stale; rebuild after source changes: '+', '.join(stale[:12]))
digest=hashlib.sha256()
with apk.open('rb') as stream:
    for chunk in iter(lambda:stream.read(1024*1024),b''):
        digest.update(chunk)
print(json.dumps({'apk':str(apk),'apkBytes':apk.stat().st_size,'sha256':digest.hexdigest(),'assetFiles':count,'bundledBytes':total,'allSourceHashesMatch':True},ensure_ascii=False))
`;
const python=process.env.PYTHON || (windows?'python':'python3');
const currentAssets=(await listAssets(root)).map(relative=>relative.split(path.sep).join('/'));
const check=spawnSync(python,['-c',inspect,apk,root],{cwd:root,encoding:'utf8',input:JSON.stringify(currentAssets)});
if(check.error)throw check.error;
if(check.status!==0)throw new Error(check.stderr||check.stdout||'APK content verification failed');
process.stdout.write(check.stdout);
const signature=windows
  ? spawnSync(process.env.ComSpec||'cmd.exe',['/d','/s','/c','""'+signer+'" verify --verbose "'+apk+'""'],{cwd:root,encoding:'utf8',windowsVerbatimArguments:true})
  : spawnSync(signer,['verify','--verbose',apk],{cwd:root,encoding:'utf8'});
if(signature.error)throw signature.error;
process.stdout.write(signature.stdout||'');
process.stderr.write(signature.stderr||'');
if(signature.status!==0)throw new Error('APK signature verification failed');
const report={...JSON.parse(check.stdout.trim()),signatureVerified:true,signatureEvidence:signature.stdout.trim(),verifiedAt:new Date().toISOString(),deviceRuntimeTested:false};
await mkdir(path.dirname(reportPath),{recursive:true});
await writeFile(reportPath,JSON.stringify(report,null,2)+'\n','utf8');
console.log('APK source hashes and development signature verified. This is not a device runtime test.');
console.log('Verification evidence: '+reportPath);
