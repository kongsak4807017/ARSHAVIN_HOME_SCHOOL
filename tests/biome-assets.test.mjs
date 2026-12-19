import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
const root = fileURLToPath(new URL('../', import.meta.url));
const read = p => readFile(resolve(root, p), 'utf8');

test('Every offline Wordcraft asset exists and matches its actual SHA-256 and length', async () => {
  const sw = await read('wordcraft/sw.js');
  const manifest = JSON.parse(sw.match(/const ASSETS\s*=\s*(\[[\s\S]*?\]);/)[1]);
  assert.equal(new Set(manifest.map(a => a.path)).size, manifest.length);
  const context=vm.createContext({window:{}});
  vm.runInContext(await read('wordcraft/speech-manifest.js'),context);
  const speech=context.window.WORDCRAFT_SPEECH;
  assert.equal(context.window.WORDCRAFT_SPEECH_META.schemaVersion,2);
  assert.equal(manifest.filter(a => a.path.endsWith('.mp3')).length,new Set(Object.values(speech)).size);
  assert.ok(Object.keys(speech).length >= 1000,'All learning items have a natural recording');
  assert.ok(!manifest.some(a=>/^speech\//.test(a.path)),'Retired MMS clips are not installed offline');
  const cached=new Set(manifest.map(a=>a.path));
  for(const path of Object.values(speech))assert.ok(cached.has(path),path+' is cached');
  for (const asset of manifest) {
    const buffer = await readFile(resolve(root, 'wordcraft', asset.path));
    assert.equal(buffer.length, asset.bytes, asset.path + ' length');
    assert.equal(createHash('sha256').update(buffer).digest('hex'), asset.sha256, asset.path + ' integrity');
  }
});

test('All game and homepage entry points resolve within the repository', async () => {
  for (const page of ['index.html', 'world/index.html', 'wordcraft/index.html']) {
    const html = await read(page);
    const base = resolve(root, page, '..');
    const refs = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)].map(m => m[1]);
    for (const ref of refs.filter(x => !/^(https?:|data:|#|mailto:)/.test(x))) {
      await access(resolve(base, ref.split(/[?#]/)[0]));
    }
  }
});

test('School, World and Wordcraft keep separate service-worker caches', async () => {
  const school = await read('service-worker.js');
  assert.ok(school.includes("'./wordcraft/'"), 'School worker must leave Wordcraft to its own worker');
  assert.ok(school.includes("'./world/'"), 'School worker must leave World to its own worker');
  const world = await read('world/sw.js');
  assert.ok(world.includes('biome-renderer.mjs'), 'Biome renderer is available offline');
  assert.match(world, /const CACHE\s*=\s*['"]arshavin-world-v\d+(?:-[a-z0-9-]+)?['"]/, 'World uses its own versioned cache namespace');
  assert.match(school, /const CACHE\s*=\s*['"]arshavin-grade4-v\d+['"]/, 'School uses a distinct versioned cache namespace');
  const wordcraft = await read('wordcraft/sw.js');
  assert.ok(wordcraft.includes('encodeURIComponent(BASE.pathname)'), 'Wordcraft cache remains scoped to its installation path');
});

test('Release-marked entry assets agree with the narrowly scoped offline worker marker',async()=>{
  const html=await read('wordcraft/index.html');
  const sw=await read('wordcraft/sw.js');
  const release=sw.match(/const RELEASE = '([^']+)'/)[1];
  for(const file of ['game.js','audio.js','rules.js','content.js','content-th-daily.js','content-en-daily.js','persistence.js','offline.js','speech-manifest.js','ui.css','combat-content.js','combat-rules.js','combat-fx.js','combat-fx.css','adventure.js','adventure.css','sound-catalog.js','world.js'])assert.ok(html.includes(file+'?v='+release),file);
  assert.ok(sw.includes("url.search !== '?v=' + RELEASE"),'Only the exact public release query can use the static cache');
});
