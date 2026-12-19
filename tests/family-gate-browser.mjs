import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=resolve(root,'qa/family-android');await mkdir(out,{recursive:true});
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.mp3':'audio/mpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{
 try{const url=new URL(req.url,'http://localhost'),path=resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));if(!path.startsWith(root.endsWith(sep)?root:root+sep))throw Error('Path');res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.end(await readFile(path));}
 catch{res.writeHead(404);res.end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/family/index.html');
 const profileId=await page.evaluate(async()=>{
   await ArshavinFamily.setPin('248623');const profile=ArshavinFamily.createProfile({nickname:'Gate test',avatar:'🦉'});
   ArshavinFamily.setPolicy({enabled:true,intervalMinutes:1,baseQuestions:3,maxExtraQuestions:12,maxGateMinutes:1});
   localStorage.setItem(ArshavinFamily.scopedKey('arshavin.learning-timer.v1'),JSON.stringify({version:1,usedMs:59500,cycle:0,round:null}));
   localStorage.setItem(ArshavinFamily.scopedKey('arshavin.wordcraft.save.v1'),JSON.stringify({version:1,stars:25,round:1,settings:{muted:true,music:false,largeText:true,reducedMotion:true,quality:'low'}}));
   return profile.id;
 });
 await page.goto(base+'/wordcraft/index.html');
 await page.waitForFunction(()=>!!window.ArshavinGate&&!!window.WordcraftGame,null,{timeout:60000});
 await page.waitForFunction(()=>document.querySelector('#family-learning-gate')?.open,null,{timeout:20000});
 assert.equal(await page.evaluate(()=>ArshavinGate.snapshot().round.preview),false,'real foreground clock opens scheduled round without direct begin');
 assert.ok(await page.evaluate(()=>ArshavinGate.snapshot().usedMs>=60000));
 const gate=page.locator('#family-learning-gate');
 for(const size of [[390,844],[844,390],[360,800]]){
   await page.setViewportSize({width:size[0],height:size[1]});
   const geometry=await gate.evaluate(el=>{const b=el.getBoundingClientRect();return{top:b.top,bottom:b.bottom,width:b.width,viewport:innerHeight,innerWidth,overflow:el.scrollWidth>el.clientWidth+1};});
   assert.ok(geometry.top>=-1&&geometry.bottom<=geometry.viewport+1,'gate fits viewport '+size+JSON.stringify(geometry));
   assert.ok(!geometry.overflow,'no gate horizontal overflow '+size);
   const buttons=await page.locator('#family-gate-footer button').evaluateAll(list=>list.map(el=>{const b=el.getBoundingClientRect();return{top:b.top,bottom:b.bottom,viewport:innerHeight};}));
   assert.ok(buttons.every(b=>b.top>=0&&b.bottom<=b.viewport+1),'gate help controls visible '+size);
 }
 await page.setViewportSize({width:390,height:844});
 const correctIndex=await page.evaluate(()=>{const s=ArshavinGate.snapshot();return WordcraftCombatContent.questions.find(q=>q.id===s.round.queue[s.round.cursor].id).correctIndex;});
 const wrong=(correctIndex+1)%3;
 await page.locator('[data-gate-choice="'+wrong+'"]').click();
 assert.equal(await page.evaluate(()=>ArshavinGate.snapshot().round.added),1);
 await page.locator('[data-gate-choice="'+wrong+'"]').click();
 assert.equal(await page.evaluate(()=>ArshavinGate.snapshot().round.added),3);
 assert.equal(await page.evaluate(()=>ArshavinGate.snapshot().round.queue.length),6);
 assert.equal(await page.locator('.gate-guided').count(),1,'two errors enable visible guided answer');
 await page.locator('[data-gate-choice="'+correctIndex+'"]').click();
 assert.equal(await page.evaluate(()=>ArshavinGate.snapshot().round.cursor),1);
 assert.equal(await page.evaluate(()=>ArshavinFamily.stats().attempts),3);
 await page.screenshot({path:resolve(out,'family-gate-mobile-correct.png'),fullPage:true});
 await page.reload();
 await page.waitForFunction(()=>document.querySelector('#family-learning-gate')?.open,null,{timeout:60000});
 assert.equal(await page.evaluate(()=>ArshavinGate.snapshot().round.cursor),1,'completed question retained after reload');
 assert.equal(await page.evaluate(()=>ArshavinGate.snapshot().round.errors),2);
 assert.equal(await page.evaluate(()=>ArshavinGate.snapshot().round.added),3);
 // Native managed mode supersedes this separate in-app timer without erasing its earned answers.
 const beforeManaged=await page.evaluate(()=>{const before=ArshavinGate.snapshot();window.dispatchEvent(new CustomEvent('arshavin-device-learning-state',{detail:{enabled:true}}));return before;});
 await page.waitForTimeout(2200);
 assert.equal(await page.evaluate(()=>ArshavinGate.isBlocking()),false,'in-app overlay must not compete with native device gate');
 assert.equal(await gate.evaluate(el=>el.open),false);
 assert.deepEqual(await page.evaluate(()=>ArshavinGate.snapshot()),beforeManaged,'native mode pauses the in-app budget and preserves pending answers');
 assert.equal(await page.evaluate(()=>ArshavinGate.startPractice()),false,'no second review while native mode owns scheduling');
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('arshavin-device-learning-state',{detail:{enabled:false}})));
 await page.waitForFunction(()=>document.querySelector('#family-learning-gate')?.open);
 assert.equal(await page.evaluate(()=>ArshavinGate.snapshot().round.cursor),1,'resuming ordinary mode retains previously earned answers');
 await page.locator('.gate-parent').click();
 await page.locator('.gate-parent-form input').fill('000000');
 await page.locator('.gate-parent-form button[type=submit]').click();
 await page.waitForFunction(()=>document.querySelector('#family-gate-status').textContent.includes('รหัส'));
 assert.equal(await page.evaluate(()=>ArshavinGate.isBlocking()),true,'wrong parent PIN cannot unlock');
 await page.locator('.gate-parent-form input').fill('248623');
 await page.locator('.gate-parent-form button[type=submit]').click();
 await page.waitForFunction(()=>!ArshavinGate.isBlocking());
 assert.equal(await page.evaluate(()=>ArshavinGate.snapshot().round),null,'parent override unblocks without deleting history');
 assert.equal(await page.evaluate(()=>ArshavinFamily.stats().attempts),3);
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('arshavin-native-lifecycle',{detail:{active:false}})));
 const inactiveStart=await page.evaluate(()=>ArshavinGate.snapshot().usedMs);
 await page.waitForTimeout(2100);
 assert.equal(await page.evaluate(()=>ArshavinGate.snapshot().usedMs),inactiveStart,'inactive native lifecycle excludes clock');
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('arshavin-native-lifecycle',{detail:{active:true}})));
 await page.waitForTimeout(1200);
 assert.ok(await page.evaluate(()=>ArshavinGate.snapshot().usedMs)>inactiveStart,'resumed foreground continues clock');
 // An older inactive tab must adopt the newer timer before resuming.
 const sameProfilePage=await context.newPage();sameProfilePage.on('pageerror',e=>errors.push(e.message));
 await sameProfilePage.goto(base+'/wordcraft/index.html');
 await sameProfilePage.waitForFunction(()=>!!window.ArshavinGate&&!!window.WordcraftGame,null,{timeout:60000});
 await sameProfilePage.bringToFront();await sameProfilePage.waitForTimeout(2200);
 const advancedTime=await sameProfilePage.evaluate(()=>ArshavinGate.snapshot().usedMs);
 await page.bringToFront();await page.waitForTimeout(1300);
 const resumedTime=await page.evaluate(()=>ArshavinGate.snapshot().usedMs);
 assert.ok(resumedTime>=advancedTime,'older tab resumes latest shared timer instead of rolling backward: '+resumedTime+' >= '+advancedTime);
 await sameProfilePage.close();
 await page.evaluate(()=>ArshavinLearnerStorage.setItem('arshavin.test.profile-isolation','original'));
 const parentPage=await context.newPage();
 await parentPage.goto(base+'/family/index.html');
 const newId=await parentPage.evaluate(async()=>{await ArshavinFamily.authenticate('248623');return ArshavinFamily.createProfile({nickname:'Other player',avatar:'🐱'}).id;});
 await page.bringToFront();
 await page.waitForFunction(()=>document.querySelector('#family-gate-body')?.textContent.includes('เปลี่ยนผู้เรียน'),null,{timeout:10000});
 const isolation=await page.evaluate(({profileId,newId})=>{
   let refused=false;try{ArshavinLearnerStorage.setItem('arshavin.test.profile-isolation','bad');}catch{refused=true;}
   return{refused,old:localStorage.getItem('arshavin.profile.'+profileId+'.arshavin.test.profile-isolation'),newValue:localStorage.getItem('arshavin.profile.'+newId+'.arshavin.test.profile-isolation')};
 },{profileId,newId});
 assert.deepEqual(isolation,{refused:true,old:'original',newValue:null},'old game cannot overwrite another profile after second-tab selection');
 assert.deepEqual(errors,[],'No page JavaScript errors');
 console.log('PASS family timed gate browser: real timed trigger; visible controls at3viewports; errors add1+2; guidance; correct cursor saved across reload; wrong/right parent PIN; native lifecycle pause/resume; managed-mode precedence and retained pending answers; same-profile tab timer continuity; second-tab profile isolation. No physical device enforcement claimed.');
 await context.close();
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
