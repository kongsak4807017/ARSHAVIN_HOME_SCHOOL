import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'qa/biome-release');
await mkdir(output, { recursive: true });
const mime = { '.html':'text/html;charset=utf-8', '.mjs':'text/javascript', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.mp3':'audio/mpeg', '.svg':'image/svg+xml', '.png':'image/png', '.ttf':'font/ttf', '.webmanifest':'application/manifest+json' };
const server = createServer(async (req,res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = resolve(root, '.' + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''));
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) throw Error('Invalid path');
    res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream');
    res.end(await readFile(path));
  } catch { res.statusCode=404; res.end('Not found'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
try {
  const context = await browser.newContext({viewport:{width:1366,height:900},hasTouch:true});
  const page = await context.newPage();
  const errors=[]; page.on('pageerror',e=>{const detail=e.stack||e.message;if(!errors.includes(detail))errors.push(detail)});
  // Home must retain learning links and expose complete artwork at every size.
  await page.goto(base+'/index.html');
  assert.equal(await page.locator('.lesson-card').count(),52);
  assert.equal(await page.locator('a[href="wordcraft/index.html"]').count()>=1,true);
  const sceneImages = new Set();
  for(const biome of ['plains','crystal','jungle','desert','snow']) {
    await page.locator('[data-preview-biome="'+biome+'"]').click();
    await page.waitForFunction(b=>document.querySelector('.pixel-world').dataset.biomeScene===b,biome);
    await page.waitForTimeout(120);
    assert.equal(await page.locator('[data-preview-biome="'+biome+'"]').getAttribute('aria-pressed'),'true');
    sceneImages.add(await page.locator('#biome-preview').evaluate(c=>c.toDataURL()));
    await page.locator('.pixel-world').screenshot({path:resolve(output,'home-biome-'+biome+'.png')});
  }
  assert.equal(sceneImages.size,5,'Each home biome renders different artwork');
  await page.locator('[data-preview-biome="plains"]').click();
  await page.screenshot({path:resolve(output,'home-desktop.png')});
  for(const size of [[768,1024],[390,844]]) {
    await page.setViewportSize({width:size[0],height:size[1]});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Home overflow '+size);
    await page.screenshot({path:resolve(output,'home-'+size.join('x')+'.png')});
  }
  // Use an isolated test save, never the user's browser storage.
  await page.addInitScript(()=>{
    if(!localStorage.getItem('arshavin.wordcraft.save.v1'))localStorage.setItem('arshavin.wordcraft.save.v1',JSON.stringify({version:1,stars:25,round:1,settings:{muted:true,music:false,largeText:true,reducedMotion:true,quality:'low',language:'th'}}));
  });
  await page.setViewportSize({width:1024,height:768});
  await page.goto(base+'/wordcraft/index.html');
  await page.waitForFunction(()=>!!window.WordcraftGame,{},{timeout:45000});
  await page.locator('#start-btn').click();
  assert.equal(await page.evaluate(()=>WordcraftGame.diagnostics().started),true);
  const initial=await page.evaluate(()=>WordcraftGame.snapshot());
  await page.locator('#book-btn').click();
  await page.locator('[data-practice="th-001"]').click();
  const word=await page.evaluate(()=>WORDCRAFT_CONTENT.words.find(w=>w.id==='th-001'));
  await page.getByRole('button',{name:word.word,exact:true}).click();
  for(const tile of word.tiles)await page.getByRole('button',{name:'ชิ้นคำ '+tile,exact:true}).and(page.locator('.letter-tile:not([disabled])')).first().click();
  await page.locator('#submit-word').click();
  await page.waitForFunction(()=>WordcraftGame.diagnostics().phase==='success');
  await page.waitForFunction(()=>!WordcraftGame.diagnostics().adventure.cinematic);
  assert.equal((await page.evaluate(()=>WordcraftGame.snapshot())).stars,initial.stars+1);
  await page.screenshot({path:resolve(output,'wordcraft-spelling.png')});
  await page.locator('#success-next').click();
  const woodBefore=await page.evaluate(()=>WordcraftGame.snapshot().wood);
  await page.locator('#gather-btn').click();
  await page.locator('[data-gather="wood"]').click();
  await page.waitForFunction(n=>WordcraftGame.snapshot().wood>n,woodBefore,{timeout:20000});
  for(let i=0;i<4;i++) {
    await page.locator('#map-btn').click();
    await page.locator('[data-world="'+i+'"]').click();
    await page.waitForFunction(i=>WordcraftGame.snapshot().biome===i,i);
    await page.waitForFunction(()=>document.querySelector('#reward-pop').classList.contains('hidden'));
    await page.screenshot({path:resolve(output,'wordcraft-biome-'+i+'.png')});
    const status=await page.evaluate(()=>WordcraftGame.diagnostics());
    console.log('Wordcraft biome',i,JSON.stringify(status.world));
    assert.deepEqual(errors,[],'Biome '+i+' must finish rendering without runtime errors');
    if(!status.world.software)assert.ok(status.world.drawCalls>=4,'WebGL must render landscape layers as well as actors');
  }
  await page.reload();
  await page.waitForFunction(()=>!!window.WordcraftGame);
  assert.equal((await page.evaluate(()=>WordcraftGame.snapshot())).biome,3,'Biome persisted');
  assert.equal((await page.evaluate(()=>WordcraftGame.snapshot())).stars,initial.stars+1,'Learning reward persisted');
  await page.locator('#start-btn').click();
  for(const size of [[768,1024],[1024,768],[390,844]]) {
    await page.setViewportSize({width:size[0],height:size[1]});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Wordcraft page overflow '+size);
    await page.locator('#book-btn').click();
    await page.locator('[data-practice="th-001"]').click();
    await page.getByRole('button',{name:word.word,exact:true}).click();
    await page.waitForFunction(()=>WordcraftGame.diagnostics().phase==='spell');
    assert.ok(await page.locator('.challenge-card').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Large spelling dialog overflow '+size);
    assert.ok(await page.locator('.tile-bank').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Letter tiles overflow '+size);
    await page.screenshot({path:resolve(output,'wordcraft-tablet-'+size.join('x')+'.png')});
    await page.locator('#challenge-close').click();
  }
  // Wait for the actual, hash-verified offline install before removing network.
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/wordcraft/sw.js'),{},{timeout:60000});
  const cached=await page.evaluate(async()=>{const names=await caches.keys();const name=names.find(n=>n.startsWith('arshavin-wordcraft-static:'));return name?(await(await caches.open(name)).keys()).length:0});
  assert.ok(cached>=520,'Complete Wordcraft offline cache');
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(()=>!!window.WordcraftGame,{},{timeout:45000});
  assert.equal((await page.evaluate(()=>WordcraftGame.snapshot())).biome,3);
  assert.deepEqual(errors,[],'Browser runtime errors');
  console.log('Wordcraft: four biomes, real spelling buttons/reward, save reload, tablet layouts, complete integrity-verified offline reload PASS');
  await context.close();
} finally {
  await browser.close();
  await new Promise(r=>server.close(r));
}
