import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { RUNTIME_ROOTS, RUNTIME_FILES, listAssets } from '../tools/android-sync-assets.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

test('Android asset selection includes game/lesson/PDF payloads but excludes development/private files',async()=>{
  const fixture=await fs.mkdtemp(path.join(os.tmpdir(),'arshavin-assets-'));
  try{
    for(const dir of RUNTIME_ROOTS)await fs.mkdir(path.join(fixture,dir));
    for(const name of RUNTIME_FILES)await fs.writeFile(path.join(fixture,name),'public');
    await fs.writeFile(path.join(fixture,'family/index.html'),'profiles');
    await fs.writeFile(path.join(fixture,'wordcraft/game.js'),'game');
    await fs.writeFile(path.join(fixture,'worksheets/paper.pdf'),'PDF fixture');
    await fs.writeFile(path.join(fixture,'family/.env'),'NEVER PACKAGE');
    await fs.writeFile(path.join(fixture,'family/secrets.keystore'),'NEVER PACKAGE');
    await fs.mkdir(path.join(fixture,'family/node_modules'));
    await fs.writeFile(path.join(fixture,'family/node_modules/private.js'),'NEVER PACKAGE');
    const assets=(await listAssets(fixture)).map(p=>p.split(path.sep).join('/'));
    assert.ok(assets.includes('family/index.html'));
    assert.ok(assets.includes('wordcraft/game.js'));
    assert.ok(assets.includes('worksheets/paper.pdf'));
    assert.ok(!assets.some(p=>p.includes('.env')||p.includes('keystore')||p.includes('node_modules')));
  }finally{await fs.rm(fixture,{recursive:true,force:true});}
});

test('Packaged inventory equals the checked source bytes (run android sync/build first)',{
  skip: existsSync(path.join(root,'android/app/build/generated/siteAssets/asset-inventory.json')) ? false : 'Requires Android asset sync/build; ordinary web CI does not produce APK assets'
},async()=>{
  const generated=path.join(root,'android/app/build/generated/siteAssets');
  const manifest=JSON.parse(await fs.readFile(path.join(generated,'asset-inventory.json'),'utf8'));
  assert.equal(manifest.entry,'site/family/index.html');
  assert.ok(manifest.files>100);
  const actual=await listAssets(root);
  assert.equal(manifest.assets.length,actual.length);
  assert.equal(manifest.files,actual.length);
  let bytes=0;
  for(const item of manifest.assets){
    const source=await fs.readFile(path.join(root,...item.path.split('/')));
    const bundled=await fs.readFile(path.join(generated,'site',...item.path.split('/')));
    assert.ok(source.equals(bundled),item.path+' differs from source');
    assert.equal(item.sha256,createHash('sha256').update(bundled).digest('hex'));
    assert.equal(item.bytes,bundled.length);
    bytes+=bundled.length;
  }
  assert.equal(manifest.bytes,bytes);
});
