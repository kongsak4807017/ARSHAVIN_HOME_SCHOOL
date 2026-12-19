import assert from 'node:assert/strict';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, relative, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { load as parseHTML } from 'cheerio';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'qa/family-lessons');
await mkdir(output, {recursive:true});
const specText = await readFile(resolve(root,'family/lesson-quizzes.js'),'utf8');
const sandbox = {window:{},document:{addEventListener(){}}};
vm.runInNewContext(specText,sandbox);
const specs = JSON.parse(JSON.stringify(sandbox.window.ArshavinLessonQuizSpecs));
assert.equal(Object.keys(specs).length,52,'All 52 native lesson contracts are present');
async function htmlFiles(directory) {
  const result=[];
  for(const entry of await readdir(directory,{withFileTypes:true})) {
    const path=resolve(directory,entry.name);
    if(entry.isDirectory())result.push(...await htmlFiles(path));
    else if(entry.name.endsWith('.html'))result.push(path);
  }
  return result;
}
const lessons=[];
for(const path of await htmlFiles(resolve(root,'subjects'))) {
  const html=await readFile(path,'utf8'),$=parseHTML(html);
  const files=$('script[src]').map((_,node)=>$(node).attr('src').split(/[?#]/)[0].split('/').at(-1)).get();
  const matches=files.filter(file=>specs[file]);
  if(matches.length) {
    assert.equal(matches.length,1,'Exactly one fixed-choice quiz contract per lesson '+path);
    const file=matches[0];
    lessons.push({path:relative(root,path).split(sep).join('/'),file,...specs[file]});
  }
}
lessons.sort((a,b)=>a.lessonId.localeCompare(b.lessonId,undefined,{numeric:true}));
assert.equal(lessons.length,52,'Exactly 52 actual lesson routes');
assert.equal(new Set(lessons.map(l=>l.lessonId)).size,52);
const itemCount=lessons.reduce((n,l)=>n+Object.keys(l.answers).length,0);
assert.equal(itemCount,155,'HB-01 has two fixed questions; other 51 lessons have three');

const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png','.mp3':'audio/mpeg','.pdf':'application/pdf'};
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    const path=resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!path.startsWith(root.endsWith(sep)?root:root+sep))throw new Error('Invalid path');
    res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');
    res.end(await readFile(path));
  }catch{res.statusCode=404;res.end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});
const results=[],errors=[];
let firstId,secondId;
try{
  const context=await browser.newContext({viewport:{width:1024,height:768},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push({url:page.url(),message:error.message}));
  await page.goto(base+'/family/index.html');
  await page.waitForFunction(()=>!!window.ArshavinFamily);
  // Set up through real parent controls in this fresh, isolated browser context.
  await page.locator('#setup-start').click();
  await page.locator('#parent-pin').fill('248623');
  await page.locator('#setup-pin-confirm').fill('248623');
  await page.locator('#pin-submit').click();
  await page.waitForFunction(()=>!document.querySelector('#pin-dialog').open);
  await page.locator('#nickname').fill('นักสำรวจ QA หนึ่ง');
  await page.locator('#avatar').selectOption('🦉');
  await page.locator('#create-profile button[type=submit]').click();
  await page.waitForFunction(()=>!!ArshavinFamily.activeProfile());
  firstId=await page.evaluate(()=>ArshavinFamily.activeProfile().id);
  assert.equal(await page.evaluate(()=>ArshavinFamily.getPolicy().enabled),false,'Timer deliberately off for lesson verification');

  async function quizForm(lesson){
    const forms=await page.locator('form').evaluateAll((forms,names)=>forms.map((form,index)=>({
      index,id:form.id,match:names.every(name=>[...form.elements].some(field=>field.name===name))
    })).filter(entry=>entry.match),Object.keys(lesson.answers));
    assert.equal(forms.length,1,lesson.lessonId+': unique native quiz form');
    return page.locator('form').nth(forms[0].index);
  }
  async function choose(form,name,value){
    const field=form.locator('[name="'+name+'"]');
    const first=field.first();
    const tag=await first.evaluate(el=>el.tagName);
    if(tag==='SELECT')await first.selectOption(value);
    if(tag!=='SELECT'){
      const option=form.locator('input[name="'+name+'"][value="'+value+'"]');
      assert.equal(await option.count(),1,'Existing answer option '+name+'/'+value);
      await option.check();
    }
  }
  async function feedback(form){
    return form.evaluate(form=>{
      const region=form.closest('section,article')||form.parentElement||form;
      const nodes=[...form.querySelectorAll('.feedback,[role="status"],[aria-live]'),
        ...region.querySelectorAll('[id*="quiz"][id*="feedback"],#quiz-result,#quiz-status,#assessment-feedback,.feedback,[role="status"]')];
      return [...new Set(nodes)].map(n=>n.textContent.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n');
    });
  }
  async function progress(){
    return page.evaluate(()=>{
      const prefix=ArshavinFamily.scopedKey('');
      return Object.fromEntries(Array.from({length:localStorage.length},(_,i)=>localStorage.key(i))
        .filter(key=>key&&key.startsWith(prefix)).map(key=>[key.slice(prefix.length),localStorage.getItem(key)]));
    });
  }
  async function labels(form,answers){
    return form.evaluate((form,answers)=>{
      const clean=node=>String(node?.textContent||'').replace(/\s+/g,' ').trim();
      const result={};
      for(const [name,value]of Object.entries(answers)){
        const fields=[...form.elements].filter(field=>field.name===name),select=fields.find(field=>field.tagName==='SELECT');
        const input=fields.find(field=>String(field.value)===String(value));
        result[name]=select?clean([...select.options].find(option=>option.value===value)):clean(input?.closest('label')||input?.labels?.[0]);
      }
      return result;
    },answers);
  }
  let expectedAttempts=0;
  for(const lesson of lessons){
    const response=await page.goto(base+'/'+lesson.path);
    assert.equal(response.status(),200,lesson.path);
    await page.waitForFunction(()=>!!window.ArshavinLessonQuizSpecs&&!!window.ArshavinLearning&&ArshavinLearning.active());
    const runtime=await page.evaluate(file=>ArshavinLessonQuizSpecs[file],lesson.file);
    assert.deepEqual(runtime.answers,lesson.answers,lesson.lessonId+': shipped contract loaded by actual HTML');
    assert.equal(await page.evaluate(()=>ArshavinFamily.activeProfile().id),firstId);
    const form=await quizForm(lesson),submit=form.locator('button[type="submit"],input[type="submit"]').first();
    assert.equal(await submit.count(),1,lesson.lessonId+': native submit control exists');
    const beforeProgress=await progress();
    const before=await page.evaluate(()=>ArshavinFamily.history({source:'lesson-quiz',limit:2000}).length);
    assert.equal(before,expectedAttempts);
    await submit.click();
    assert.equal(await page.evaluate(()=>ArshavinFamily.history({source:'lesson-quiz',limit:2000}).length),before,lesson.lessonId+': incomplete form cannot create attempts');

    const entries=Object.entries(lesson.answers),[firstName,firstCorrect]=entries[0];
    const alternatives=await form.locator('[name="'+firstName+'"]').evaluateAll((fields,correct)=>{
      const select=fields.find(field=>field.tagName==='SELECT');
      const values=select?[...select.options].filter(option=>!option.disabled).map(option=>option.value):fields.filter(field=>!field.disabled).map(field=>field.value);
      return values.filter(value=>value&&value!==correct);
    },firstCorrect);
    assert.ok(alternatives.length,lesson.lessonId+': native incorrect option');
    const wrongAnswers={...lesson.answers,[firstName]:alternatives[0]};
    for(const [name,value]of Object.entries(wrongAnswers))await choose(form,name,value);
    const correctLabels=await labels(form,lesson.answers),wrongLabels=await labels(form,wrongAnswers);
    assert.ok(Object.values(correctLabels).every(Boolean),lesson.lessonId+': readable original answer labels');
    await submit.click();
    expectedAttempts+=entries.length;
    await page.waitForFunction(n=>ArshavinFamily.history({source:'lesson-quiz',limit:2000}).length===n,expectedAttempts);
    const wrongRows=await page.evaluate(id=>ArshavinFamily.history({source:'lesson-quiz',limit:2000}).filter(a=>a.questionId.startsWith(id+':')),lesson.lessonId);
    assert.equal(wrongRows.length,entries.length);
    const wrongFeedback=await feedback(form);
    assert.ok(wrongFeedback.length,lesson.lessonId+': native evaluator supplies feedback');
    for(const [name]of entries){
      const record=wrongRows.find(row=>row.questionId===lesson.lessonId+':'+name);
      assert.ok(record,lesson.lessonId+': recorded '+name);
      assert.equal(record.isCorrect,name!==firstName);
      assert.equal(record.profileId,firstId);assert.equal(record.timingScope,'whole-form');
      assert.equal(record.attemptNumber,1);assert.ok(record.prompt.trim().length>0,lesson.lessonId+': readable prompt '+name);
      assert.equal(record.given,wrongLabels[name].slice(0,300),lesson.lessonId+': actual selected label '+name);
      assert.equal(record.correctAnswer,correctLabels[name].slice(0,300),lesson.lessonId+': correct DOM label '+name);
      assert.ok(Number.isInteger(record.durationMs)&&record.durationMs>=0);
      assert.ok(record.timestamp&&record.sessionId);
    }
    assert.equal(new Set(wrongRows.map(row=>row.durationMs)).size,1,'Whole-form time is shared, not falsely per-item');
    for(const [name,value]of entries)await choose(form,name,value);
    await submit.click();
    expectedAttempts+=entries.length;
    await page.waitForFunction(n=>ArshavinFamily.history({source:'lesson-quiz',limit:2000}).length===n,expectedAttempts);
    const allRows=await page.evaluate(id=>ArshavinFamily.history({source:'lesson-quiz',limit:2000}).filter(a=>a.questionId.startsWith(id+':')),lesson.lessonId);
    const correctRows=allRows.filter(row=>row.attemptNumber===2);
    assert.equal(correctRows.length,entries.length);
    assert.ok(correctRows.every(row=>row.isCorrect&&row.given===row.correctAnswer&&row.profileId===firstId&&row.timingScope==='whole-form'));
    const correctFeedback=await feedback(form);
    assert.notEqual(correctFeedback,wrongFeedback,lesson.lessonId+': native feedback changes after correction');
    assert.ok(correctFeedback.trim().length>0,lesson.lessonId+': native evaluator provides readable feedback');
    const afterProgress=await progress(),nativeProgress=[];
    for(const [key,value]of Object.entries(afterProgress)){
      if(beforeProgress[key]===value)continue;
      let data;try{data=JSON.parse(value);}catch{continue;}
      if(data&&typeof data==='object'&&('quizComplete'in data||'quizScore'in data)){
        if('quizComplete'in data)assert.equal(data.quizComplete,true,lesson.lessonId+': original scoped quizComplete '+key);
        if('quizScore'in data)assert.equal(data.quizScore,entries.length,lesson.lessonId+': original scoped quizScore '+key);
        nativeProgress.push({key,quizComplete:data.quizComplete,quizScore:data.quizScore});
      }
    }
    // Completion comes from the original evaluator, independently of the journal answer map.
    // HB-01 predates persisted quiz state, so its original all-correct feedback is the contract.
    if(nativeProgress.length===0)assert.match(correctFeedback,new RegExp(entries.length+'\\s*[/]\\s*'+entries.length+'|ทั้งสองข้อ|Both correct|all correct|ถูกครบ|ถูกทุกข้อ','i'),lesson.lessonId+': original evaluator confirms completion without saved score');
    if(lesson.lessonId==='HB-01'||lesson.lessonId==='AI-01'||lesson.lessonId==='MAKER-03'||lesson.lessonId==='CIT-08'){
      await page.setViewportSize({width:390,height:844});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),lesson.lessonId+': mobile horizontal fit');
      await submit.scrollIntoViewIfNeeded();
      await page.screenshot({path:resolve(output,lesson.lessonId.toLowerCase()+'-quiz-390.png')});
      await page.setViewportSize({width:1024,height:768});
    }
    results.push({lessonId:lesson.lessonId,path:lesson.path,questions:entries.length,wrongFeedback,correctFeedback,nativeProgress,
      attempts:allRows.map(row=>({questionId:row.questionId,isCorrect:row.isCorrect,attemptNumber:row.attemptNumber,prompt:row.prompt,given:row.given,correctAnswer:row.correctAnswer,timingScope:row.timingScope,durationMs:row.durationMs}))});
    console.log('PASS '+lesson.lessonId+': '+entries.length+' items × wrong/correct submissions; native feedback verified; scoped progress '+nativeProgress.length);
  }
  assert.equal(expectedAttempts,310);
  assert.equal(await page.evaluate(()=>ArshavinFamily.history({source:'lesson-quiz',limit:2000}).filter(row=>!row.isCorrect).length),52,'One deliberately wrong first question per lesson');
  assert.equal(await page.evaluate(()=>ArshavinFamily.history({source:'lesson-quiz',limit:2000}).filter(row=>row.isCorrect).length),258);
  const nativeKeys=new Set(results.flatMap(result=>result.nativeProgress.map(row=>row.key)));
  assert.ok(nativeKeys.size>0,'Observed native lesson progress for isolation check');
  const pickNative=values=>Object.fromEntries(Object.entries(values).filter(([key])=>nativeKeys.has(key)));
  const firstProgress=pickNative(await progress());
  await page.goto(base+'/family/index.html');
  await page.locator('#parent-open').click();await page.locator('#parent-pin').fill('248623');await page.locator('#pin-submit').click();
  await page.waitForFunction(()=>!document.querySelector('#pin-dialog').open);
  await page.locator('#nickname').fill('นักสำรวจ QA สอง');await page.locator('#create-profile button[type=submit]').click();
  await page.waitForFunction(id=>ArshavinFamily.activeProfile().id!==id,firstId);
  secondId=await page.evaluate(()=>ArshavinFamily.activeProfile().id);
  assert.equal(await page.evaluate(()=>ArshavinFamily.stats().attempts),0);
  const isolatedLesson=lessons.find(lesson=>lesson.lessonId==='HB-02');
  await page.goto(base+'/'+isolatedLesson.path);
  await page.waitForFunction(()=>ArshavinLearning.active());
  assert.deepEqual(pickNative(await progress()),{},'Second profile inherits no native lesson state');
  const isolatedForm=await quizForm(isolatedLesson);
  for(const [name,value]of Object.entries(isolatedLesson.answers))await choose(isolatedForm,name,value);
  await isolatedForm.locator('button[type="submit"],input[type="submit"]').first().click();
  await page.waitForFunction(()=>ArshavinFamily.stats().attempts===3);
  assert.equal(await page.evaluate(id=>ArshavinFamily.history({profileId:id,source:'lesson-quiz',limit:2000}).length,firstId),310,'First profile evidence unchanged');
  assert.equal(await page.evaluate(()=>ArshavinFamily.history({source:'lesson-quiz'}).every(row=>row.profileId===ArshavinFamily.activeProfile().id)),true);
  const storedFirst=await page.evaluate(id=>{
    const prefix='arshavin.profile.'+id+'.';
    return Object.fromEntries(Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(key=>key&&key.startsWith(prefix)).map(key=>[key.slice(prefix.length),localStorage.getItem(key)]));
  },firstId);
  assert.deepEqual(pickNative(storedFirst),firstProgress,'First profile native progress is preserved');
  assert.deepEqual(errors,[],'No JavaScript runtime errors across actual lesson routes');
  const report={passed:true,engine:'Playwright Chromium; actual native lesson forms',lessons:results.length,uniqueQuizItems:itemCount,profileOneAttempts:310,
    deliberatelyWrong:52,correct:258,profileTwoAttempts:3,profileIsolation:true,nativeProgressLessons:results.filter(row=>row.nativeProgress.length).length,results,errors,
    limitations:['Fixed-choice quizzes only; free-form activities are not recorded.','Whole-form response time is not per-item latency.','Mobile viewport emulation is not physical Android/iPad or screen reader validation.']};
  await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2));
  console.log('PASS all52 lessons /155 fixed-choice items /310 profile1 submissions +3 isolated profile2 attempts. Native feedback and source progress preserved. Evidence qa/family-lessons/report.json');
  await context.close();
}finally{await browser.close();await new Promise(r=>server.close(r));}
