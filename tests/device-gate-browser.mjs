import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile, stat } from 'node:fs/promises';
import vm from 'node:vm';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root,'qa/family-android/device-gate');
await mkdir(output,{recursive:true});
const origin = 'https://appassets.androidplatform.net';
const url = origin + '/assets/site/family/device-gate.html';
const mime = {'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.ttf':'font/ttf','.mp3':'audio/mpeg'};
const results = [], errors = [], external = [];
const bank=JSON.parse(await readFile(resolve(root,'family/device-gate-questions.json'),'utf8'));
assert.equal(bank.questions.length,104);
const speechContext={window:{}};vm.runInNewContext(await readFile(resolve(root,'wordcraft/speech-manifest.js'),'utf8'),speechContext);
assert.equal(speechContext.window.WORDCRAFT_SPEECH_META.schemaVersion,2);
const recordings=speechContext.window.WORDCRAFT_SPEECH;
let recordingReferences=0;
const recordingFiles=new Set();
for(const q of bank.questions){for(const text of [q.prompt,...q.choices,q.hint,q.explanation]){
 const source=recordings['th|'+text.trim().normalize('NFC')];
 assert.match(source||'',/^speech-natural\/th\/[A-Za-z0-9_-]+\.mp3$/,'Bundled speech for '+q.id+' '+text);
 recordingFiles.add(source);recordingReferences++;
}}
for(const file of recordingFiles)assert.ok((await stat(resolve(root,'wordcraft',file))).size>100,'Nonempty speech file '+file);
const questions=[1,0,2].map(correctIndex=>bank.questions.find(q=>q.correctIndex===correctIndex));
class NativeMock {
  constructor(){this.reset();}
  reset(){
    this.enabled=true;this.managed=true;this.phase='learning';this.roundId='native-round-01';
    this.cursor=0;this.added=0;this.errors=0;this.wrong=0;this.hints=0;this.revision=0;this.tokenSerial=0;
    this.total=3;this.finished=0;this.calls=[];this.failAfterAnswer=false;this.parentCalls=0;
  }
  question(){
    if(this.phase!=='learning')return null;
    const q=questions[this.cursor%questions.length];
    return {id:q.id,subject:q.subject,lessonId:q.id,prompt:q.prompt,choices:q.choices,
      token:this.roundId+'.'+this.cursor+'.'+this.tokenSerial,attemptNumber:this.wrong+1,
      ...(this.hints?{hint:q.hint}:{}),...((this.wrong>=2||this.hints>=2)?{guidedIndex:q.correctIndex}:{})};
  }
  snapshot(){
    return {managed:this.managed,enabled:this.enabled,phase:this.phase,roundId:this.roundId,revision:this.revision,
      profileId:'profile-test',completed:this.cursor,total:this.total,added:this.added,maxExtra:12,
      intervalMinutes:10,question:this.question()};
  }
  verify(payload){
    if(this.phase!=='learning'||payload?.roundId!==this.roundId||payload?.questionToken!==this.question().token)throw Error('Stale native question token');
  }
  async request(raw){
    const request=JSON.parse(raw);const {id,type,payload}=request;this.calls.push({type,payload});
    try{
      let data;
      if(type==='deviceGateState')data=this.snapshot();
      else if(type==='deviceGateAnswer'){
        this.verify(payload);
        if(!Number.isInteger(payload.choiceIndex)||payload.choiceIndex<0||payload.choiceIndex>=questions[this.cursor%questions.length].choices.length)throw Error('Invalid choice');
        const q=questions[this.cursor%questions.length],correct=payload.choiceIndex===q.correctIndex;
        let added=0;
        if(correct){this.cursor++;this.wrong=0;this.hints=0;if(this.cursor>=this.total)this.phase='complete';}
        else{this.wrong++;added=Math.min(2**Math.min(this.errors++,10),12-this.added);this.added+=added;this.total+=added;}
        this.tokenSerial++;this.revision++;
        data={state:this.snapshot(),outcome:{correct,explanation:q.explanation,added,done:this.phase==='complete'}};
        if(this.failAfterAnswer){this.failAfterAnswer=false;throw Error('Native reply interrupted after saved answer');}
      } else if(type==='deviceGateHint'){this.verify(payload);this.hints++;this.revision++;data={state:this.snapshot(),hint:questions[this.cursor%questions.length].hint};}
      else if(type==='deviceGateFinish'){
        if(this.phase!=='complete'||payload?.roundId!==this.roundId)throw Error('Native round is not complete');
        this.finished++;this.phase='available';data={state:this.snapshot()};
      } else if(type==='deviceGateParent'){this.parentCalls++;data={cancelled:true};}
      else throw Error('Unsupported native command');
      return {id,ok:true,data};
    }catch(error){return{id,ok:false,error:error.message};}
  }
}
const mock=new NativeMock();
const browser=await chromium.launch({headless:true});
async function routeAssets(context){
  await context.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(![origin,'https://ordinary-browser.example'].includes(u.origin)){external.push(u.href);await route.abort();return;}
    const relative=u.pathname.startsWith('/assets/site/')?u.pathname.slice('/assets/site/'.length):u.pathname.replace(/^\//,'');
    const file=resolve(root,relative);
    if(!file.startsWith(root.endsWith(sep)?root:root+sep)){await route.fulfill({status:404,body:'Not found'});return;}
    try{await route.fulfill({status:200,contentType:mime[extname(file)]||'application/octet-stream',body:await readFile(file)});}
    catch{await route.fulfill({status:404,body:'Not found'});}
  });
}
async function waitReady(page){
  await page.waitForFunction(()=>document.querySelector('#gate-app')?.dataset.mode==='learning'&&!document.querySelector('#gate-primary')?.textContent.includes('กำลัง'));
}
async function assertVisible(page,selector,label){
  const geo=await page.locator(selector).evaluate(el=>{const r=el.getBoundingClientRect();const at=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom,innerWidth,innerHeight,covered:!el.contains(at)&&at!==el};});
  assert.ok(geo.y>=-.5&&geo.bottom<=geo.innerHeight+.5&&geo.x>=-.5&&geo.right<=geo.innerWidth+.5,label+' inside viewport '+JSON.stringify(geo));
  assert.ok(!geo.covered,label+' uncovered');
  assert.ok(geo.height>=47.5,label+' touch target >=48px');
  results.push({label,geometry:geo});
}
async function choose(page,index){
  await page.locator('[data-choice="'+index+'"]').click();
  await page.locator('#gate-primary').click();
  await page.waitForFunction(()=>document.querySelector('#gate-app').dataset.busy!=='true');
}
try{
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  await routeAssets(context);
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.exposeFunction('__testNativeRequest',raw=>mock.request(raw));
  await page.addInitScript(()=>{
    window.ArshavinNative={postMessage(raw){
      window.__testNativeRequest(raw).then(result=>queueMicrotask(()=>window.ArshavinNative.onmessage?.({data:JSON.stringify(result)})));
    }};
  });
  await page.goto(url);await waitReady(page);
  assert.equal(await page.locator('#gate-primary').isDisabled(),true,'No submission before a selection');
  // Real bundled MP3 decode/playback in Chromium, with no OS TTS voice available.
  await page.evaluate(()=>{
    speechSynthesis.getVoices=()=>[];
    window.__realMediaTrace=[];
    const OriginalAudio=window.Audio;
    window.Audio=function(...args){
      const media=new OriginalAudio(...args);
      for(const name of ['playing','timeupdate','ended','error'])media.addEventListener(name,()=>window.__realMediaTrace.push({name,src:media.currentSrc,time:media.currentTime,duration:media.duration}));
      return media;
    };
    window.Audio.prototype=OriginalAudio.prototype;
  });
  await page.locator('#gate-read').click();
  await page.waitForFunction(()=>window.__realMediaTrace.filter(x=>x.name==='ended').length>=4,null,{timeout:60000});
  assert.match(await page.locator('#gate-reading-status').innerText(),/อ่านครบแล้ว/);
  const realAudio=await page.evaluate(()=>window.__realMediaTrace);
  assert.equal(realAudio.filter(x=>x.name==='error').length,0,'Bundled MP3s decode without errors');
  assert.ok(realAudio.some(x=>x.name==='timeupdate'&&x.time>0),'Actual media playback advances');
  assert.ok(realAudio.filter(x=>x.name==='ended').every(x=>Number.isFinite(x.duration)&&x.duration>0&&x.src.startsWith(origin)));
  await page.locator('#gate-content').evaluate(el=>el.scrollTop=0);
  // Tablet CSS viewports model the Galaxy Tab A9+ target; no physical-device claim.
  for(const size of [[360,800],[390,844],[844,390],[844,318],[844,294],[1024,600],[800,1280],[1280,800]]){
    await page.setViewportSize({width:size[0],height:size[1]});
    for(const selector of ['#gate-primary','#gate-parent','#gate-hint','#gate-read'])await assertVisible(page,selector,size.join('x')+' '+selector);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No outer horizontal overflow '+size);
    await page.screenshot({path:resolve(output,'gate-'+size.join('x')+'.png')});
  }
  await page.setViewportSize({width:390,height:844});
  const originalToken=mock.question().token;
  await choose(page,0);
  assert.equal(mock.added,1);assert.equal(mock.cursor,0);assert.equal(mock.finished,0);
  assert.match(await page.locator('#gate-feedback').innerText(),/เพิ่มภารกิจฝึก 1/);
  await choose(page,0);
  assert.equal(mock.added,3);assert.equal(mock.total,6);
  assert.equal(await page.locator('[data-guided=true]').count(),1,'Only native guidedIndex marks a suggested answer');
  await page.locator('#gate-hint').click();
  await page.waitForFunction(()=>!document.querySelector('#gate-hint').disabled);
  assert.equal(await page.locator('#gate-hint-text').innerText(),questions[0].hint);
  const forged=await page.evaluate(async()=>{try{await ArshavinNativeClient.request('deviceGateFinish',{roundId:'native-round-01'});return'accepted';}catch(e){return e.message;}});
  assert.match(forged,/not complete/);assert.equal(mock.finished,0,'Client cannot finish a native-incomplete round');
  const stale=await page.evaluate(async token=>{try{await ArshavinNativeClient.request('deviceGateAnswer',{roundId:'native-round-01',questionToken:token,choiceIndex:1});return'accepted';}catch(e){return e.message;}},originalToken);
  assert.match(stale,/Stale/);assert.equal(mock.cursor,0,'Native rejects a replayed question token');

  // Keyboard choice retains focus; Enter submits only from the primary control.
  await page.locator('[data-choice="1"]').focus();await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.choice),'1');
  assert.equal(await page.locator('[data-choice="1"]').getAttribute('aria-pressed'),'true');
  await page.locator('#gate-primary').focus();
  assert.notEqual(await page.locator('#gate-primary').evaluate(el=>getComputedStyle(el).outlineStyle),'none');
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#gate-app').dataset.mode==='correct');
  assert.equal(mock.cursor,1);assert.equal(mock.finished,0);
  assert.match(await page.locator('#gate-feedback').innerText(),/ถูกต้อง/);
  await page.screenshot({path:resolve(output,'gate-correct.png')});
  await page.reload();await waitReady(page);
  assert.equal(mock.cursor,1);assert.match(await page.locator('#gate-progress-text').innerText(),/1/,'Reload reads native progress');

  for(let i=0;i<3;i++)await page.locator('#gate-size').click();
  assert.match(await page.locator('#gate-size').getAttribute('aria-label'),/200/);
  assert.ok(await page.locator('#gate-prompt').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=47.5),'200% readable question text');
  await assertVisible(page,'#gate-primary','200% primary');
  await assertVisible(page,'#gate-parent','200% parent');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'200% no outer horizontal overflow');
  assert.ok(await page.locator('body').evaluate(el=>{const value=getComputedStyle(el).touchAction;return value==='manipulation'||value==='auto'||value.includes('pinch-zoom');}),'Native pinch is permitted');
  assert.equal(await page.locator('meta[name=viewport]').getAttribute('content'),'width=device-width, initial-scale=1, viewport-fit=cover');
  assert.equal(await page.locator('.scene-hero').evaluate(el=>getComputedStyle(el).animationName),'none','Reduced motion honored');
  await page.screenshot({path:resolve(output,'gate-200-percent.png')});
  await page.locator('#gate-size').click();

  // Muting is explicit and audio is gesture-started; no automatic network speech fallback.
  assert.equal(await page.locator('#gate-sound').getAttribute('aria-pressed'),'false');
  await page.locator('#gate-sound').click();assert.equal(await page.locator('#gate-sound').getAttribute('aria-pressed'),'true');
  await page.locator('#gate-sound').click();assert.equal(await page.locator('#gate-sound').getAttribute('aria-pressed'),'false');

  // Native saved an answer but response was lost: web shows uncertainty, then reconciles.
  mock.failAfterAnswer=true;
  await choose(page,questions[mock.cursor%questions.length].correctIndex);
  assert.equal(mock.cursor,2);assert.equal(mock.finished,0);
  assert.equal(await page.locator('#gate-app').getAttribute('data-mode'),'error');
  assert.equal(await page.locator('#gate-primary').isDisabled(),true);
  await page.locator('#gate-retry').click();await waitReady(page);
  assert.match(await page.locator('#gate-progress-text').innerText(),/2/);
  assert.equal(mock.cursor,2,'Retry fetches state and never resubmits an uncertain answer');

  // A synchronous double click dispatches one answer while the first is pending.
  await page.locator('[data-choice="'+questions[mock.cursor%questions.length].correctIndex+'"]').click();
  const beforeCalls=mock.calls.filter(c=>c.type==='deviceGateAnswer').length;
  await page.locator('#gate-primary').evaluate(el=>{el.click();el.click();});
  await page.waitForFunction(()=>document.querySelector('#gate-app').dataset.mode==='correct');
  assert.equal(mock.calls.filter(c=>c.type==='deviceGateAnswer').length,beforeCalls+1);
  await page.locator('#gate-primary').click();
  while(mock.phase==='learning'){
    await waitReady(page);
    await choose(page,questions[mock.cursor%questions.length].correctIndex);
    if(mock.phase==='learning')await page.locator('#gate-primary').click();
  }
  assert.equal(mock.phase,'complete');assert.equal(mock.finished,0,'Completing questions does not locally unpin');
  assert.match(await page.locator('#gate-primary').innerText(),/เปิดประตู/);
  await page.screenshot({path:resolve(output,'gate-complete.png')});
  await page.locator('#gate-primary').click();
  await page.waitForFunction(()=>document.querySelector('#gate-app').dataset.mode==='unavailable');
  assert.equal(mock.finished,1,'Only native accepted finish counts');
  const forbiddenReplay=await page.evaluate(async()=>{try{await ArshavinNativeClient.request('deviceGateFinish',{roundId:'native-round-01'});return'accepted';}catch(e){return e.message;}});
  assert.match(forbiddenReplay,/not complete/);assert.equal(mock.finished,1);

  // Parent entry survives loading/errors and does not masquerade as web-side unlock.
  await page.locator('#gate-parent').click();await page.waitForFunction(()=>!document.querySelector('#gate-parent').disabled);
  assert.equal(mock.parentCalls,1);

  const ordinary=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await routeAssets(ordinary);
  const plain=await ordinary.newPage();plain.on('pageerror',e=>errors.push(e.message));
  await plain.goto('https://ordinary-browser.example/family/device-gate.html');
  await plain.waitForFunction(()=>document.querySelector('#gate-app').dataset.mode==='unavailable');
  assert.match(await plain.locator('#gate-feedback').innerText(),/เบราว์เซอร์ทั่วไปไม่สามารถล็อกหรือปลดล็อกเครื่อง/);
  assert.equal(await plain.locator('#gate-primary').isDisabled(),true);
  assert.equal(await plain.locator('#gate-parent').isDisabled(),true);
  assert.equal(await plain.locator('#gate-primary').getAttribute('data-unlocked'),null);
  await plain.screenshot({path:resolve(output,'ordinary-web-unavailable.png')});
  await ordinary.close();
  // Deterministic audio queue/stop/error tests use a media transport mock, not a voice service.
  const audioContext=await browser.newContext({viewport:{width:800,height:1280},serviceWorkers:'block',reducedMotion:'reduce'});
  await routeAssets(audioContext);
  const audioPage=await audioContext.newPage();audioPage.on('pageerror',e=>errors.push(e.message));
  const audioNative=new NativeMock();
  await audioPage.exposeFunction('__testNativeRequest',raw=>audioNative.request(raw));
  await audioPage.addInitScript(()=>{
    window.ArshavinNative={postMessage(raw){window.__testNativeRequest(raw).then(result=>window.ArshavinNative.onmessage?.({data:JSON.stringify(result)}));}};
    speechSynthesis.getVoices=()=>[];
    window.__mockMedia=[];
    window.Audio=class{
      constructor(){this.src='';this.currentTime=0;this.paused=true;window.__mockMedia.push(this);}
      setAttribute(){}
      play(){this.paused=false;window.__mockPlayLog ||= [];window.__mockPlayLog.push(this.src);return Promise.resolve();}
      pause(){this.paused=true;}
    };
  });
  await audioPage.goto(url);await waitReady(audioPage);
  await audioPage.locator('#gate-read').click();
  assert.match(await audioPage.locator('#gate-reading-status').innerText(),/อ่านคำถาม/);
  assert.equal(await audioPage.locator('#gate-prompt').getAttribute('aria-current'),'true');
  assert.equal(await audioPage.evaluate(()=>__mockPlayLog.length),1);
  await audioPage.evaluate(()=>__mockMedia[0].onended());
  await audioPage.waitForFunction(()=>__mockPlayLog.length===2);
  assert.equal(await audioPage.locator('[data-choice="0"]').getAttribute('aria-current'),'true','Reading highlights the current answer');
  assert.ok(await audioPage.locator('#gate-primary').evaluate(el=>{const b=el.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight;}),'Reading autoscroll keeps the primary control in view');
  await audioPage.locator('#gate-read').click();
  assert.equal(await audioPage.evaluate(()=>__mockMedia[0].paused),true,'Stop pauses media');
  assert.equal(await audioPage.locator('.is-reading').count(),0,'Stop removes reading highlight');
  const afterStop=await audioPage.evaluate(()=>__mockPlayLog.length);
  await audioPage.waitForTimeout(50);
  assert.equal(await audioPage.evaluate(()=>__mockPlayLog.length),afterStop,'Cancelled queue does not play a later choice');
  await audioPage.locator('#gate-read').click();
  await audioPage.evaluate(()=>window.dispatchEvent(new CustomEvent('arshavin-native-lifecycle',{detail:{active:false}})));
  assert.equal(await audioPage.evaluate(()=>__mockMedia[0].paused),true,'Inactive native lifecycle stops recorded speech');
  assert.equal(await audioPage.locator('#gate-read').isDisabled(),true);
  await audioPage.evaluate(()=>window.dispatchEvent(new CustomEvent('arshavin-native-lifecycle',{detail:{active:true}})));
  await waitReady(audioPage);
  await audioPage.locator('#gate-read').click();
  await audioPage.evaluate(()=>__mockMedia[0].onerror());
  await audioPage.waitForFunction(()=>document.querySelector('#gate-reading-status').textContent.includes('เล่นเสียงส่วนนี้ไม่ได้'));
  assert.equal(await audioPage.locator('#gate-read').isEnabled(),true,'Playback error keeps retry button usable');
  await audioContext.close();
  assert.deepEqual(errors,[],'No page JavaScript errors');
  assert.deepEqual(external,[],'No third-party network requests');
  const report={passed:true,kind:'Chromium UI with mocked native transport; not Android device enforcement',viewportChecks:results.length,
    viewports:8,textScale:'200%',speech:{questions:bank.questions.length,references:recordingReferences,uniqueFiles:recordingFiles.size,realChromiumEndedSegments:realAudio.filter(x=>x.name==='ended').length,mockQueueAndLifecycle:true},tests:['wrong +1/+2 and native hints','native stale-token and incomplete-finish rejection','keyboard focus','reload/native progress',
      'lost response reconciliation','double-submit guard','native-only finish and replay rejection','parent request','ordinary-browser unavailable','reduced-motion','pinch permission','explicit audio','all104 bank speech coverage','real local MP3 decode/playback','speech queue highlight/stop/error/lifecycle','no external requests'],
    errors,external,results};
  await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({passed:true,viewportChecks:results.length,speech:report.speech,tests:report.tests,report:resolve(output,'report.json')},null,2));
  await context.close();
}finally{await browser.close();}
