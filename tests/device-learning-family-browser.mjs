import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,'qa/device-learning-family');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.ttf':'font/ttf','.svg':'image/svg+xml','.json':'application/json'};
const browser=await chromium.launch({headless:true});
const errors=[],checks=[];
async function serve(context){
  await context.route('**/*',async route=>{
    try{
      const u=new URL(route.request().url());
      if(!['appassets.androidplatform.net','ordinary.example'].includes(u.hostname))throw new Error('Unexpected host');
      const relative=decodeURIComponent(u.pathname).replace(/^\/assets\/site\//,'/');
      const file=resolve(root,'.'+relative);
      if(!file.startsWith(root.endsWith(sep)?root:root+sep))throw new Error('Invalid path');
      await route.fulfill({status:200,contentType:mime[extname(file)]||'application/octet-stream',body:await readFile(file)});
    }catch{await route.fulfill({status:404,body:'Not found'});}
  });
}
try{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
 await serve(context);
 await context.addInitScript(()=>{
   if(location.origin!=='https://appassets.androidplatform.net')return;
   const saved=JSON.parse(localStorage.getItem('__native-test-state')||'null');
   window.__native=saved||{status:{managed:false,enabled:false,profileId:'',intervalMinutes:10,baseQuestions:3,maxExtra:12,remainingMs:600000,phase:'disabled',serviceAvailable:true,serviceRunning:false,monitoringGaps:0,droppedJournal:0},receipts:[]};
   window.__calls=[];
   window.__saveNative=()=>localStorage.setItem('__native-test-state',JSON.stringify(__native));
   window.ArshavinNative={postMessage(raw){
     const req=JSON.parse(raw);__calls.push(req);
     setTimeout(()=>{
       let data,error;
       if(req.type==='getCapabilities')data={native:true,bridgeVersion:2,deviceLearningController:true,deviceWideTimer:__native.status.managed,focusSupported:true,focusMode:'none'};
       else if(req.type==='deviceLearningStatus')data={...__native.status};
       else if(req.type==='deviceLearningJournal')data={receipts:__native.receipts.slice(0,req.payload.limit),dropped:__native.status.droppedJournal};
       else if(req.type==='acknowledgeDeviceLearningJournal'){__native.receipts=__native.receipts.filter(r=>!req.payload.ids.includes(r.id));__saveNative();data={acknowledged:req.payload.ids.length};}
       else if(req.type==='configureDeviceLearning'){
         if(!__native.status.managed)error='Device owner required';
         else {Object.assign(__native.status,req.payload,{phase:req.payload.enabled?'available':'disabled'});__saveNative();data={...__native.status};}
       }else data={};
       window.ArshavinNative.onmessage({data:JSON.stringify({id:req.id,ok:!error,data,error})});
     },5);
   }};
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 const url='https://appassets.androidplatform.net/assets/site/family/index.html';
 await page.goto(url);await page.locator('#setup-start').click();
 await page.locator('#parent-pin').fill('248623');await page.locator('#setup-pin-confirm').fill('248623');await page.locator('#pin-submit').click();
 await page.waitForFunction(()=>!document.querySelector('#pin-dialog').open);
 await page.locator('#nickname').fill('เจ้าของเวลา');await page.locator('#create-profile button[type=submit]').click();
 await page.waitForFunction(()=>ArshavinFamily.profiles().length===1);
 const first=await page.evaluate(()=>ArshavinFamily.activeProfile());
 await page.locator('#nickname').fill('คนที่สอง');await page.locator('#create-profile button[type=submit]').click();
 await page.waitForFunction(()=>ArshavinFamily.profiles().length===2);
 const second=await page.evaluate(()=>ArshavinFamily.activeProfile());
 await page.locator('[data-select="'+first.id+'"]').click();await page.waitForFunction(id=>ArshavinFamily.activeProfile().id===id,first.id);
 await page.locator('#tab-policy').click();
 await page.waitForFunction(()=>document.querySelector('#device-learning-status').textContent.includes('ยังไม่ได้ตั้ง'));
 assert.equal(await page.locator('#device-learning-enabled').isDisabled(),true);
 checks.push('Ordinary APK does not claim device-owner enforcement');
 await page.evaluate(()=>{__native.status.managed=true;__native.status.serviceRunning=true;__saveNative();ArshavinFamily.setPolicy({enabled:true,intervalMinutes:10});});
 await page.locator('#device-learning-refresh').click();await page.waitForFunction(()=>!document.querySelector('#device-learning-fields').disabled);
 await page.locator('#device-learning-enabled').check();await page.locator('#device-learning-interval').fill('1');await page.locator('#device-learning-base').fill('2');await page.locator('#device-learning-extra').fill('4');
 await page.locator('#device-learning-form button[type=submit]').click();
 await page.waitForFunction(()=>__native.status.enabled);
 assert.equal(await page.evaluate(()=>__native.status.profileId),first.id);
 assert.equal(await page.evaluate(()=>__native.status.intervalMinutes),1);
 assert.equal(await page.evaluate(()=>__native.status.baseQuestions),2);
 assert.equal(await page.evaluate(()=>__native.status.maxExtra),4);
 assert.equal(await page.evaluate(()=>ArshavinFamily.getPolicy().enabled),true,'In-app policy preserved; native runtime precedence is separate');
 checks.push('Parent form sends current profile and bounded settings to native authority');
 await page.locator('#tab-profiles').click();
 await page.locator('[data-select="'+second.id+'"]').click();
 await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('ปิดด่าน'));
 assert.equal(await page.evaluate(()=>ArshavinFamily.activeProfile().id),first.id);
 await page.locator('#nickname').fill('ต้องไม่เปลี่ยน');await page.locator('#create-profile button[type=submit]').click();
 await page.waitForTimeout(80);assert.equal(await page.evaluate(()=>ArshavinFamily.profiles().length),2);
 await page.locator('.details-card summary').click();await page.locator('#select-legacy').click();
 await page.waitForTimeout(80);assert.equal(await page.evaluate(()=>ArshavinFamily.activeProfile().id),first.id);
 await page.locator('[data-delete="'+first.id+'"]').click();await page.locator('#delete-form button[type=submit]').click();
 await page.waitForTimeout(80);assert.equal(await page.evaluate(()=>ArshavinFamily.profiles().length),2);
 checks.push('Create/select/legacy/delete-active cannot misattribute enabled native policy');
 await page.locator('[data-delete="'+second.id+'"]').click();await page.locator('#delete-form button[type=submit]').click();
 await page.waitForFunction(()=>ArshavinFamily.profiles().length===1);
 await page.evaluate(({first,second})=>{
   const row={id:'native-browser-1',profileId:first.id,questionId:'HB-01-t3',prompt:'ตัวอย่างโจทย์จากด่านจริง',given:'พักก่อน',correctAnswer:'พักก่อน',isCorrect:true,skill:'human-body',language:'mixed',hints:0,assisted:false,attemptNumber:1,durationMs:3200,timingScope:'native-observed-active-attempt',sessionId:'native-test-round',roundId:'round-1',createdAt:'2026-12-19T17:15:00Z'};
   __native.receipts=[row,{...row,id:'orphan-browser',profileId:second.id}];__native.status.monitoringGaps=2;__saveNative();
 },{first,second});
 await page.locator('#tab-policy').click();await page.locator('#device-learning-refresh').click();
 await page.waitForFunction(()=>ArshavinFamily.stats().attempts===1);
 await page.waitForFunction(()=>document.querySelector('#device-learning-journal').textContent.includes('นำเข้าไม่ได้'));
 assert.equal(await page.evaluate(()=>__native.receipts.length),1);
 assert.match(await page.locator('#device-learning-status').innerText(),/ติดตามไม่ได้ 2/);
 await page.locator('#tab-report').click();
 assert.equal(await page.locator('.attempt').count(),1);
 assert.match(await page.locator('.attempt .metadata').innerText(),/device-learning/);
 assert.match(await page.locator('.attempt .metadata').innerText(),/ขณะที่แอปสังเกตการใช้งานอยู่/);
 assert.equal(await page.locator('.attempt time').getAttribute('datetime'),'2026-12-19T17:15:00.000Z');
 checks.push('Native answer imports under frozen owner with original timestamp; deleted-profile receipt remains unACKed');
 await page.locator('#tab-policy').click();
 for(const [width,height] of [[360,800],[390,844],[844,390],[1024,600]]){
   await page.setViewportSize({width,height});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow '+width+'x'+height);
 }
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:resolve(out,'managed-parent-390.png'),fullPage:true});
 await page.reload();
 await page.waitForFunction(()=>!!ArshavinFamily.activeProfile());
 assert.equal(await page.evaluate(()=>ArshavinFamily.stats().attempts),1);
 assert.equal(await page.evaluate(()=>ArshavinFamily.parentStatus().unlocked),false);
 await page.locator('#parent-open').click();await page.locator('#parent-pin').fill('248623');await page.locator('#pin-submit').click();
 await page.waitForFunction(()=>!document.querySelector('#pin-dialog').open);
 await page.locator('#tab-policy').click();await page.locator('#device-learning-enabled').uncheck();await page.locator('#device-learning-form button[type=submit]').click();
 await page.waitForFunction(()=>!__native.status.enabled);
 await page.locator('#tab-profiles').click();await page.locator('#nickname').fill('เปลี่ยนได้เมื่อปิด');await page.locator('#create-profile button[type=submit]').click();
 await page.waitForFunction(()=>ArshavinFamily.profiles().length===2);
 checks.push('Reload retains reports and requires parent login; disabling managed policy permits changing profiles');
 await context.close();
 const ordinary=await browser.newContext({viewport:{width:360,height:800}});await serve(ordinary);
 const web=await ordinary.newPage();web.on('pageerror',e=>errors.push(e.message));await web.goto('https://ordinary.example/family/index.html');
 await web.waitForFunction(()=>document.querySelector('#device-learning-status').textContent.includes('เว็บ/PWA'));
 assert.equal(await web.locator('#device-learning-enabled').isDisabled(),true);
 assert.equal(await web.locator('#device-learning-refresh').isDisabled(),true);
 await ordinary.close();checks.push('Web/PWA keeps managed controls disabled');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({result:'PASS',checks,runtimeErrors:errors,scope:'Chromium with explicit native bridge mock; no Android enforcement or hardware assertion'},null,2));
}finally{await browser.close();}
