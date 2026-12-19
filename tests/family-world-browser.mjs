import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {fresh,transition,evaluate,solve} from '../world/rules.mjs';
import {readingChoices} from '../world/reading-rules.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const quests=JSON.parse(await readFile(resolve(root,'world/quests.json'),'utf8')).quests;
const words=JSON.parse(await readFile(resolve(root,'world/reading.json'),'utf8')).entries;
const out=resolve(root,'qa/family-android');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  const path=resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
  if(!path.startsWith(root.endsWith(sep)?root:root+sep))throw Error('Bad path');
  res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.end(await readFile(path));
 }catch{res.writeHead(404);res.end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});
const errors=[];
try{
 const context=await browser.newContext({viewport:{width:1000,height:800},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/family/index.html');
 await page.locator('#setup-start').click();
 await page.locator('#parent-pin').fill('248623');
 await page.locator('#setup-pin-confirm').fill('248623');
 await page.locator('#pin-submit').click();
 await page.waitForFunction(()=>!document.querySelector('#pin-dialog').open);
 await page.locator('#nickname').fill('WORLD tester');
 await page.locator('#create-profile button[type=submit]').click();
 await page.waitForFunction(()=>!!ArshavinFamily.activeProfile());
 const id=await page.evaluate(()=>ArshavinFamily.activeProfile().id);
 await page.evaluate(()=>localStorage.setItem('arshavin.world.v1',JSON.stringify({inventory:{wood:77,stone:5,crystal:0}})));
 await page.locator('#play-links a[href*="/world/"],#play-links a[href*="../world/"]').click();
 await page.waitForFunction(()=>!!window.ArshavinGame);
 const observe=()=>page.evaluate(()=>ArshavinGame.observe());
 const act=action=>page.evaluate(a=>ArshavinGame.act(a),action);
 const records=()=>page.evaluate(()=>ArshavinFamily.history({limit:200}));
 assert.equal((await observe()).inventory.wood,8,'new profile does not inherit legacy save');
 assert.equal(await page.locator('a[href="../family/index.html"]').count(),1);
 const chosen=['order','sort','plan','tune'].map(mode=>quests.find(q=>q.mode===mode));
 async function fill(q,state){
  if(q.mode==='sort'){
   for(let n=0;n<q.items.length;n++){
    const label=await page.locator('#quest-content .sort-card b').innerText();
    const i=q.items.findIndex(item=>item.label===label);assert.ok(i>=0);
    await page.locator('[data-focus="sort-'+i+'-'+state.assign[i]+'"]').click();
    if(n<q.items.length-1)await page.locator('[data-focus="sort-next"]').click();
   }
  }else if(q.mode==='tune')await page.locator('[data-focus="tune-'+state.value+'"]').click();
  else for(const i of state.picks)await page.locator('[data-focus="'+q.mode+'-'+i+'"]').click();
 }
 for(const q of chosen){
  await act({type:'travel',id:q.id});await page.waitForFunction(()=>document.querySelector('#quest').open);
  const before=(await records()).length;
  await page.locator('#submit-mission').click();
  assert.equal((await records()).length,before,'empty mission does not create an answer');
  const correct=solve(q),bad=fresh(q);
  if(q.mode==='order')bad.picks=[...correct.picks].reverse();
  if(q.mode==='sort')bad.assign=correct.assign.map(x=>(x+1)%q.bins.length);
  if(q.mode==='tune')bad.value=q.values.findIndex(v=>v.value<q.range[0]||v.value>q.range[1]);
  if(q.mode==='plan'){
   const i=q.actions.findIndex((_,i)=>!evaluate(q,transition(q,fresh(q),{type:'choose',index:i})).done);
   assert.ok(i>=0);bad.picks=[i];
  }
  assert.equal(evaluate(q,bad).done,false);
  await fill(q,bad);await page.locator('#submit-mission').click();
  assert.equal((await observe()).quest.result.done,false);
  await page.locator('#reset-mission').click();
  if(q.mode==='order'){await page.locator('#hint').click();await page.locator('#hint').click();}
  await fill(q,correct);await page.locator('#submit-mission').click();
  assert.equal((await observe()).quest.result.done,true);
  const history=(await records()).filter(r=>r.questionId===q.id+':'+q.mode).reverse();
  assert.equal(history.length,2,q.mode);
  assert.deepEqual(history.map(r=>r.isCorrect),[false,true]);
  assert.deepEqual(history.map(r=>r.attemptNumber),[1,2],'reset does not reset evidence ticket');
  assert.ok(history.every(r=>r.source==='world-mission'&&r.profileId===id&&r.given&&r.correctAnswer));
  if(q.mode==='order')assert.equal(history[1].assisted,true,'hiding hint does not erase assistance');
  await page.locator('#close-quest').click();await page.waitForFunction(()=>!ArshavinGame.observe().quest);
 }
 console.log('PASS WORLD profile mission records: four modes, empty input, wrong/correct, labels, assistance, stable attempt numbers');
 const word=words[0];
 await page.locator('#word-camp').click();
 await page.waitForFunction(()=>document.querySelector('#reading').open);
 const beforeReading=(await records()).length;
 await page.locator('#read-check').click();assert.equal((await records()).length,beforeReading);
 await page.locator('#reading .word-options').getByRole('button',{name:word.wrong[0],exact:true}).click();
 await page.locator('#read-check').click();
 await page.locator('#read-example').click();await page.locator('#read-example').click();
 await page.locator('#reading .word-options').getByRole('button',{name:word.word,exact:true}).click();
 await page.locator('#read-check').click();await page.locator('#read-next').click();
 async function chunks(sequence){
  for(const chunk of sequence){
   const buttons=page.locator('#reading .word-tiles button:not([disabled])');
   const texts=await buttons.allTextContents(),i=texts.indexOf(chunk);assert.ok(i>=0,chunk);
   await buttons.nth(i).click();
  }
 }
 assert.ok(word.chunks.length>1);
 await chunks([...word.chunks].reverse());await page.locator('#read-check').click();
 await page.locator('#read-reset').click();await chunks(word.chunks);
 await page.locator('#read-check').click();await page.locator('#read-next').click();
 async function pauseChoice(index){
  const text=readingChoices(word,'pause')[index].replaceAll(' │ ','│');
  const bs=page.locator('#reading .pause-options button'),labels=await bs.allTextContents();
  const i=labels.indexOf(text);assert.ok(i>=0,text);await bs.nth(i).click();
 }
 await pauseChoice(1);await page.locator('#read-check').click();
 await pauseChoice(0);await page.locator('#read-check').click();
 const reading=(await records()).filter(r=>r.source==='world-reading').reverse();
 assert.equal(reading.length,6);
 for(const mode of ['spell','blocks','pause']){
  const rows=reading.filter(r=>r.questionId===word.id+':'+mode);
  assert.deepEqual(rows.map(r=>r.isCorrect),[false,true],mode);
  assert.deepEqual(rows.map(r=>r.attemptNumber),[1,2]);
  assert.ok(rows.every(r=>r.profileId===id&&r.given&&r.correctAnswer));
 }
 assert.equal(reading.find(r=>r.questionId===word.id+':spell'&&r.isCorrect).assisted,true);
 assert.ok(reading.filter(r=>r.questionId===word.id+':blocks').every(r=>r.assisted),'visible model is assisted work');
 assert.equal((await observe()).literacy[word.id],7);
 await page.locator('#read-close').click();await page.waitForFunction(()=>!document.querySelector('#reading').open);
 assert.equal((await records()).length,14);
 const save=await page.evaluate(id=>({legacy:JSON.parse(localStorage.getItem('arshavin.world.v1')),profile:JSON.parse(localStorage.getItem('arshavin.profile.'+id+'.arshavin.world.v1'))}),id);
 assert.equal(save.legacy.inventory.wood,77);assert.equal(save.profile.done.length,4);
 await page.reload();await page.waitForFunction(()=>!!window.ArshavinGame);
 assert.equal((await observe()).completed.length,4);assert.equal((await observe()).literacy[word.id],7);
 for(const viewport of [{width:390,height:844},{width:844,height:390}]){
  await page.setViewportSize(viewport);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'WORLD overflow '+JSON.stringify(viewport));
 }
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:resolve(out,'family-world-390.png'),fullPage:true});
 console.log('PASS WORLD reading records: spell/blocks/pause, answer labels, model assistance, profile save/reload, portrait/landscape layout');
 await act({type:'camp'});
 assert.equal(await page.evaluate(()=>ArshavinGate.startPractice()),true);
 await page.waitForFunction(()=>document.querySelector('#family-learning-gate').open);
 const gateSnapshot=await observe();
 for(const action of [{type:'walk',dx:1,dy:0},{type:'travel',id:chosen[0].id},{type:'build',material:'wood'},{type:'remove'},{type:'camp'},{type:'interact'}]){
  await act(action);assert.deepEqual(await observe(),gateSnapshot,'gate blocks '+action.type);
 }
 await page.getByRole('button',{name:'จบรอบทดลอง',exact:true}).click();
 await page.waitForFunction(()=>!ArshavinGate.isBlocking());
 await page.evaluate(()=>dispatchEvent(new CustomEvent('arshavin-native-lifecycle',{detail:{active:false}})));
 const paused=await observe();await act({type:'walk',dx:1,dy:0});assert.deepEqual(await observe(),paused);
 await page.locator('#word-camp').click();assert.equal(await page.locator('#reading').evaluate(e=>e.open),false);
 await page.evaluate(()=>dispatchEvent(new CustomEvent('arshavin-native-lifecycle',{detail:{active:true}})));
 await act({type:'camp'});await act({type:'walk',dx:1,dy:0});assert.equal((await observe()).position.x,5);
 const legacy=await browser.newContext({viewport:{width:1000,height:800},reducedMotion:'reduce',serviceWorkers:'block'});
 const oldPage=await legacy.newPage();oldPage.on('pageerror',e=>errors.push(e.message));
 await oldPage.addInitScript(()=>localStorage.setItem('arshavin.world.v1',JSON.stringify({inventory:{wood:77,stone:5,crystal:0}})));
 await oldPage.goto(base+'/world/index.html');await oldPage.waitForFunction(()=>!!window.ArshavinGame);
 assert.equal(await oldPage.evaluate(()=>ArshavinGame.observe().inventory.wood),77);
 assert.equal(await oldPage.evaluate(()=>ArshavinFamily.activeProfile()),null);
 assert.equal(await oldPage.evaluate(()=>ArshavinFamily.stats(null).attempts),0);
 assert.equal(await oldPage.evaluate(()=>ArshavinGate.isBlocking()),false);
 assert.deepEqual(errors,[],'No JavaScript errors');
 await legacy.close();await context.close();
 console.log('PASS WORLD gate/native lifecycle blocks gameplay, profile/legacy saves remain separate. No physical device claims.');
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
