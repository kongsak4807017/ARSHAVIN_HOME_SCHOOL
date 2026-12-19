import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {chromium} from 'playwright';

const root=fileURLToPath(new URL('../',import.meta.url));
const rootSource=await readFile(resolve(root,'service-worker.js'),'utf8');
const shell=vm.runInNewContext(rootSource+'\n({cache:CACHE,paths:CORE});',{self:{addEventListener(){}}});
const worker=await readFile(resolve(root,'wordcraft/sw.js'),'utf8');
const gameAssets=JSON.parse(worker.match(/const ASSETS\s*=\s*(\[[\s\S]*?\]);/)[1]);
const gameBuild=worker.match(/const BUILD\s*=\s*["']([^"']+)/)[1];
const gameRelease=worker.match(/const RELEASE\s*=\s*["']([^"']+)/)[1];
const worldSource=await readFile(resolve(root,'world/sw.js'),'utf8');
const worldCache=worldSource.match(/const CACHE\s*=\s*["']([^"']+)/)[1];
const worldPaths=vm.runInNewContext(worldSource+'\nFILES;',{URL,self:{registration:{scope:'http://fixture/world/'},addEventListener(){}}}).map(url=>new URL(url).pathname);
const rootExpected=await Promise.all(shell.paths.map(async path=>{
 const name=new URL(path,'http://fixture/').pathname;
 const file=resolve(root,'.'+name+(name.endsWith('/')?'index.html':''));
 const data=await readFile(file);
 return {path:name,sha256:createHash('sha256').update(data).digest('hex')};
}));
const lessonPaths=[...new Set(rootExpected.filter(item=>item.path.startsWith('/subjects/')&&item.path.endsWith('.html')).map(item=>item.path))];
assert.equal(lessonPaths.length,52);
const shared=['store.js','native.js','learner-storage.js','journal.js','gate-core.js','gate.js','gate.css'].map(name=>'../family/'+name);
for(const path of [...shared,'mobile-ui.js','vendor/fonts.css','icon512.png'])assert.ok(gameAssets.some(asset=>asset.path===path),'manifest contains '+path);
assert.equal(gameAssets.filter(asset=>asset.path.startsWith('../')).length,7,'only reviewed external game dependencies');
assert.equal(gameAssets.filter(asset=>asset.path.endsWith('.mp3')).length,2669);

const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.ttf':'font/ttf','.woff2':'font/woff2','.mp3':'audio/mpeg','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/__offline_test__'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Offline test fixture</title>');return;}
  const path=resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
  if(!path.startsWith(root.endsWith(sep)?root:root+sep))throw Error('Bad path');
  res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');
  res.setHeader('Cache-Control',url.pathname.endsWith('sw.js')||url.pathname.endsWith('service-worker.js')?'no-cache':'public, max-age=0, must-revalidate');
  res.end(await readFile(path));
 }catch{res.writeHead(404);res.end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const context=await browser.newContext({viewport:{width:1000,height:800},reducedMotion:'reduce',hasTouch:true});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/__offline_test__');
 await page.evaluate(async()=>{
  const cache=await caches.open('qa-foreign-shared');
  await cache.put('/family/store.js',new Response('/* old foreign family module */',{headers:{'Content-Type':'text/javascript'}}));
 });
 await page.goto(base+'/family/index.html');
 await page.waitForFunction(()=>!!window.ArshavinFamily);
 await page.locator('#setup-start').click();
 await page.locator('#parent-pin').fill('248623');await page.locator('#setup-pin-confirm').fill('248623');
 await page.locator('#pin-submit').click();await page.waitForFunction(()=>!document.querySelector('#pin-dialog').open);
 await page.locator('#nickname').fill('Offline explorer');await page.locator('#create-profile button[type=submit]').click();
 await page.waitForFunction(()=>!!ArshavinFamily.activeProfile());
 const profileId=await page.evaluate(()=>ArshavinFamily.activeProfile().id);
 await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/service-worker.js'),{},{timeout:60000});
 await page.waitForFunction(async({name,paths})=>{
  const cache=await caches.open(name);
  return (await Promise.all(paths.map(path=>cache.match(new URL(path,location.origin))))).every(Boolean);
 },{name:shell.cache,paths:rootExpected.map(item=>item.path)},{timeout:60000});
 await page.goto(base+'/index.html');
 await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/service-worker.js'));
 await page.waitForTimeout(250);
 assert.ok((await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration(location.origin+'/');return r.active.scriptURL;})).endsWith('/service-worker.js'),'launcher must not replace the root worker');
 await context.setOffline(true);
 await page.goto(base+'/family/index.html');
 await page.waitForFunction(()=>!!window.ArshavinFamily);
 assert.equal(await page.evaluate(()=>ArshavinFamily.activeProfile().id),profileId);
 const checked=await page.evaluate(async(expected)=>{
  const mismatches=[];
  for(let start=0;start<expected.length;start+=8){
   await Promise.all(expected.slice(start,start+8).map(async item=>{
    const response=await fetch(item.path);
    const bytes=await response.arrayBuffer();
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
    if(!response.ok||hash!==item.sha256)mismatches.push(item.path);
   }));
  }
  return {count:expected.length,mismatches};
 },rootExpected);
 assert.deepEqual(checked.mismatches,[],'all root cached resources must match source bytes, not a foreign cache or HTML fallback');
 for(const path of [lessonPaths[0],lessonPaths.at(-1)]){
  await page.goto(base+path);await page.waitForFunction(()=>!!window.ArshavinFamily&&!!window.ArshavinLearning&&!!window.ArshavinGate);
  assert.equal(await page.evaluate(()=>ArshavinFamily.activeProfile().id),profileId);
  assert.equal(await page.evaluate(()=>WordcraftCombatContent.questions.length),104);
  assert.ok(await page.locator('form#quiz,form#quiz-form').count()>0);
 }
 console.log('PASS offline root: canonical worker, foreign-cache isolation, family reload, all '+checked.count+' exact cached resources including 52 lessons, rendered first/last lessons and 104-question bank');
 await context.setOffline(false);
 await page.goto(base+'/world/index.html');await page.waitForFunction(()=>!!window.ArshavinGame);
 await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/world/sw.js'),{},{timeout:60000});
 await page.waitForFunction(async({name,paths})=>{
  const cache=await caches.open(name);return (await Promise.all(paths.map(path=>cache.match(new URL(path,location.origin))))).every(Boolean);
 },{name:worldCache,paths:worldPaths},{timeout:60000});
 await context.setOffline(true);await page.reload();await page.waitForFunction(()=>!!window.ArshavinGame);
 assert.equal(await page.evaluate(()=>ArshavinFamily.activeProfile().id),profileId);
 assert.equal(await page.evaluate(()=>WordcraftCombatContent.questions.length),104);
 assert.ok((await page.locator('#offline-status').innerText()).includes('พร้อมเล่นออฟไลน์'));
 await page.locator('#word-camp').click();await page.waitForFunction(()=>document.querySelector('#reading').open);
 await page.locator('#read-close').click();
 assert.equal(await page.evaluate(()=>ArshavinGate.startPractice()),true);
 await page.getByRole('button',{name:'จบรอบทดลอง',exact:true}).click();
 console.log('PASS offline WORLD: complete '+worldPaths.length+'-resource cache, real reload, reading data, shared profile and learning gate');
 await context.setOffline(false);
 await page.goto(base+'/wordcraft/index.html',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!window.WordcraftGame,{},{timeout:60000});
 await page.waitForFunction(()=>WordcraftGame.diagnostics().offline.state==='ready',{},{timeout:120000});
 assert.equal(await page.evaluate(()=>WordcraftGame.version),'1.4.0-family');
 const cacheName='arshavin-wordcraft-static:'+encodeURIComponent('/wordcraft/')+':'+gameBuild;
 const cached=await page.evaluate(async name=>(await(await caches.open(name)).keys()).map(req=>req.url),cacheName);
 assert.equal(cached.length,gameAssets.length);
 for(const path of shared)assert.ok(cached.includes(new URL(path,base+'/wordcraft/').href));
 await context.setOffline(true);await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!!window.WordcraftGame,{},{timeout:60000});
 await page.waitForFunction(()=>WordcraftGame.diagnostics().offline.state==='ready',{},{timeout:15000});
 assert.equal(await page.evaluate(()=>ArshavinFamily.activeProfile().id),profileId);
 const offline=await page.evaluate(()=>WordcraftGame.diagnostics().offline);
 assert.equal(offline.release,gameRelease);assert.equal(offline.build,gameBuild);
 const mobile=await page.evaluate(async release=>{const r=await fetch('mobile-ui.js?v='+release);return {ok:r.ok,body:await r.text()};},gameRelease);
 assert.equal(mobile.ok,true);assert.ok(mobile.body.includes('Wordcraft'));
 assert.equal(await page.evaluate(()=>ArshavinGate.startPractice()),true);
 await page.getByRole('button',{name:'จบรอบทดลอง',exact:true}).click();
 assert.deepEqual(errors,[],'No offline JavaScript runtime errors');
 console.log('PASS offline Wordcraft: '+gameAssets.length+' verified resources, '+gameBuild+', family/profile/gate/mobile files, release-query offline reload. No physical-device claim.');
 await context.close();
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
