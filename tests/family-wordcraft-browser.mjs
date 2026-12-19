import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root=fileURLToPath(new URL('../',import.meta.url)),out=resolve(root,'qa/family-wordcraft');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png','.mp3':'audio/mpeg'};
const server=createServer(async(req,res)=>{
  try{const url=new URL(req.url,'http://localhost'),path=resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!path.startsWith(root.endsWith(sep)?root:root+sep))throw Error('Bad path');
    res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.end(await readFile(path));
  }catch{res.statusCode=404;res.end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[];
try{
  const context=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/family/index.html');
  await page.locator('#setup-start').click();await page.locator('#parent-pin').fill('248623');await page.locator('#setup-pin-confirm').fill('248623');
  await page.locator('#pin-submit').click();await page.waitForFunction(()=>!document.querySelector('#pin-dialog').open);
  await page.locator('#nickname').fill('นักอ่าน QA');await page.locator('#create-profile button[type=submit]').click();
  await page.waitForFunction(()=>!!ArshavinFamily.activeProfile());
  const profileId=await page.evaluate(()=>{
    localStorage.setItem(ArshavinFamily.scopedKey('arshavin.wordcraft.save.v1'),JSON.stringify({version:1,stars:30,round:1,settings:{muted:true,music:false,largeText:false,reducedMotion:true,quality:'low',language:'th'}}));
    return ArshavinFamily.activeProfile().id;
  });
  await page.goto(base+'/wordcraft/index.html');await page.waitForFunction(()=>!!window.WordcraftGame&&ArshavinLearning.active());
  await page.locator('#start-btn').click();await page.locator('#book-btn').click();await page.locator('[data-practice="th-001"]').click();
  const word=await page.evaluate(()=>WORDCRAFT_CONTENT.words.find(w=>w.id==='th-001'));
  const optionTexts=await page.locator('.word-choice').allTextContents();
  const wrongIndex=optionTexts.findIndex(text=>text!==word.word);
  assert.ok(wrongIndex>=0);
  await page.locator('.word-choice').nth(wrongIndex).click();
  assert.equal(await page.evaluate(()=>WordcraftGame.diagnostics().phase),'listen','incorrect listening remains practice');
  await page.getByRole('button',{name:word.word,exact:true}).click();
  await page.waitForFunction(()=>WordcraftGame.diagnostics().phase==='spell');
  assert.notEqual([...word.tiles].reverse().join(''),word.word,'fixture has a genuine incorrect ordering');
  for(const tile of [...word.tiles].reverse())await page.getByRole('button',{name:'ชิ้นคำ '+tile,exact:true}).and(page.locator('.letter-tile:not([disabled])')).first().click();
  await page.locator('#submit-word').click();
  assert.equal(await page.evaluate(()=>WordcraftGame.diagnostics().phase),'spell','incorrect spelling stays open');
  while(await page.locator('.answer-slot.filled').count())await page.locator('.answer-slot.filled').first().click();
  for(const tile of word.tiles)await page.getByRole('button',{name:'ชิ้นคำ '+tile,exact:true}).and(page.locator('.letter-tile:not([disabled])')).first().click();
  await page.locator('#submit-word').click();
  await page.waitForFunction(()=>WordcraftGame.diagnostics().phase==='success'&&!WordcraftGame.diagnostics().adventure.cinematic);
  await page.locator('#success-next').click();
  await page.locator('#book-btn').click();await page.locator('[data-book-tab="sentences"]').click();
  const sentenceId=await page.locator('[data-sentence]').first().getAttribute('data-sentence');
  const sentence=await page.evaluate(id=>WORDCRAFT_CONTENT.sentences.find(s=>s.id===id),sentenceId);
  await page.locator('[data-sentence]').first().click();
  await page.locator('#sentence-check').click();
  assert.equal(await page.evaluate(()=>ArshavinFamily.history({source:'wordcraft-sentence'}).length),0,'incomplete sentence is not a submitted answer');
  assert.notEqual([...sentence.parts].reverse().join(sentence.joiner??''),sentence.text);
  for(const part of [...sentence.parts].reverse())await page.getByRole('button',{name:part,exact:true}).and(page.locator('.sentence-tiles .letter-tile:not([disabled])')).first().click();
  await page.locator('#sentence-check').click();assert.equal(await page.evaluate(()=>WordcraftGame.diagnostics().sentence.done),false);
  while(await page.locator('.sentence-slots .answer-slot.filled').count())await page.locator('.sentence-slots .answer-slot.filled').first().click();
  for(const part of sentence.parts)await page.getByRole('button',{name:part,exact:true}).and(page.locator('.sentence-tiles .letter-tile:not([disabled])')).first().click();
  await page.locator('#sentence-check').click();
  await page.waitForFunction(()=>WordcraftGame.diagnostics().sentence?.done&&!WordcraftGame.diagnostics().adventure.cinematic);
  await page.locator('#panel-close').click();
  await page.locator('#book-btn').click();await page.locator('[data-book-tab="monsters"]').click();await page.locator('#monster-lessons').click();
  const questionId=await page.locator('[data-knowledge-id]').first().getAttribute('data-knowledge-id');
  const question=await page.evaluate(id=>WordcraftCombatContent.questions.find(q=>q.id===id),questionId);
  await page.locator('[data-knowledge-id]').first().click();
  const wrongChoice=question.choices.findIndex((_,index)=>index!==question.correctIndex);
  await page.locator('[data-answer="'+wrongChoice+'"]').click();
  assert.equal(await page.evaluate(()=>WordcraftGame.diagnostics().adventure.lesson.done),false);
  await page.locator('[data-answer="'+question.correctIndex+'"]').click();
  await page.waitForFunction(()=>WordcraftGame.diagnostics().adventure.lesson?.done&&!WordcraftGame.diagnostics().adventure.cinematic);
  await page.locator('#knowledge-next').click();
  const history=await page.evaluate(()=>ArshavinFamily.history({limit:2000}));
  assert.equal(history.length,8,'exactly wrong+correct for four real activity types');
  const expected=[
    {source:'wordcraft-listen',id:word.id+':listen',answer:word.word},
    {source:'wordcraft-spell',id:word.id+':spell',answer:word.word},
    {source:'wordcraft-sentence',id:sentence.id,answer:sentence.text},
    {source:'wordcraft-knowledge',id:question.id,answer:question.choices[question.correctIndex]}
  ];
  for(const task of expected){
    const rows=history.filter(row=>row.source===task.source).sort((a,b)=>a.attemptNumber-b.attemptNumber);
    assert.equal(rows.length,2,task.source);
    assert.deepEqual(rows.map(row=>row.isCorrect),[false,true],task.source+': original action correctness');
    assert.deepEqual(rows.map(row=>row.attemptNumber),[1,2]);
    assert.ok(rows.every(row=>row.profileId===profileId&&row.questionId===task.id&&row.correctAnswer===task.answer));
    assert.notEqual(rows[0].given,task.answer);assert.equal(rows[1].given,task.answer);
    assert.ok(rows.every(row=>row.prompt&&row.given&&row.sessionId&&row.timestamp&&row.timingScope==='answer'&&row.durationMs>=0));
  }
  assert.ok(history.filter(row=>['wordcraft-listen','wordcraft-spell'].includes(row.source)).every(row=>row.assisted),'guided/muted word practice is explicitly assisted');
  assert.equal(await page.evaluate(()=>ArshavinFamily.stats().accuracy),50);
  const snapshot=await page.evaluate(()=>WordcraftGame.snapshot());
  assert.equal(snapshot.sentences,1);assert.equal(snapshot.words[word.id].listenErrors,1);assert.equal(snapshot.words[word.id].spellErrors,1);
  assert.equal(await page.evaluate(()=>localStorage.getItem('arshavin.wordcraft.save.v1')),null,'profile play never writes guest save');
  await page.reload();await page.waitForFunction(()=>!!window.WordcraftGame&&ArshavinLearning.active());
  assert.equal(await page.evaluate(()=>ArshavinFamily.stats().attempts),8,'attempt history survives reload');
  assert.equal((await page.evaluate(()=>WordcraftGame.snapshot())).sentences,1,'profile game save survives reload');
  await page.goto(base+'/family/index.html');await page.locator('#parent-open').click();await page.locator('#parent-pin').fill('248623');await page.locator('#pin-submit').click();
  await page.waitForFunction(()=>!document.querySelector('#pin-dialog').open);await page.locator('#tab-report').click();
  assert.equal(await page.locator('.attempt').count(),8);
  assert.match(await page.locator('#report-summary').innerText(),/50%/);
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:resolve(out,'real-game-history-390.png'),fullPage:true});
  assert.deepEqual(errors,[]);
  await writeFile(resolve(out,'report.json'),JSON.stringify({passed:true,engine:'Chromium actual Wordcraft controls',attempts:8,correct:4,incorrect:4,accuracy:50,profileScopedSave:true,reload:true,history,errors,
    limitations:['Muted test fixture uses explicit visual/guided support; does not test real listening or pronunciation.','No physical Android/installed-WebView behavior claimed.']},null,2));
  console.log('PASS Wordcraft family journal: eight real wrong/correct answers across listening,spelling,sentences,knowledge; original rewards/errors,profile-scoped save,reload and parent report50% confirmed.');
  await context.close();
}finally{await browser.close();await new Promise(r=>server.close(r));}
