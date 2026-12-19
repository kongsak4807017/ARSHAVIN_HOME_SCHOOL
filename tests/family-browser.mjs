import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=resolve(root,'qa/family-android');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.woff2':'font/woff2','.ttf':'font/ttf','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://localhost');
    const path=resolve(root,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
    if(!path.startsWith(root.endsWith(sep)?root:root+sep))throw new Error('Bad path');
    res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');res.end(await readFile(path));
  }catch{res.writeHead(404);res.end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true});
const failures=[];
try{
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',acceptDownloads:true});
 const page=await context.newPage();
 page.on('pageerror',error=>failures.push(error.message));
 await page.goto('http://127.0.0.1:'+server.address().port+'/family/index.html');
 await page.waitForFunction(()=>!!window.ArshavinFamily);
 assert.equal(await page.locator('#play-links').isHidden(),true,'new install first requires profile setup');
 await page.locator('#setup-start').click();
 await page.locator('#parent-pin').fill('248623');
 await page.locator('#setup-pin-confirm').fill('248623');
 await page.locator('#pin-submit').click();
 await page.waitForFunction(()=>!document.querySelector('#pin-dialog').open);
 await page.locator('#nickname').fill('นักสำรวจ <หนู>');
 await page.locator('#avatar').selectOption('🦊');
 await page.locator('#create-profile button[type=submit]').click();
 await page.waitForFunction(()=>!!ArshavinFamily.activeProfile());
 assert.ok((await page.locator('#active-profile').innerText()).includes('นักสำรวจ <หนู>'),'nickname rendered as plain text');
 assert.equal(await page.locator('#play-links a').count(),3);
 assert.equal(await page.locator('#play-links').isVisible(),true);
 for(const size of [[360,800],[390,844],[844,390],[768,1024],[1024,600]]){
   await page.setViewportSize({width:size[0],height:size[1]});
   const overflow=await page.evaluate(()=>({document:document.documentElement.scrollWidth,width:innerWidth}));
   assert.ok(overflow.document<=overflow.width+1,'no page overflow '+size+JSON.stringify(overflow));
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('#tab-policy').click();
 await page.locator('#policy-enabled').check();
 await page.locator('#interval').fill('10');
 await page.locator('#base-questions').fill('3');
 await page.locator('#max-extra').fill('6');
 await page.locator('#policy-form button[type=submit]').click();
 assert.equal(await page.evaluate(()=>ArshavinFamily.getPolicy().maxExtraQuestions),6);
 assert.equal(await page.evaluate(()=>ArshavinFamily.getPolicy().enabled),true);
 assert.match(await page.locator('#native-status').innerText(),/เว็บ\/PWA/);
 assert.equal(await page.locator('#native-focus').isDisabled(),true,'Web does not claim native locking');
 await page.evaluate(()=>{
   ArshavinFamily.recordAttempt({id:'test-wrong',questionId:'TH-Q1',prompt:'เลือกคำว่า กล้วย',given:'ก้วย',correctAnswer:'กล้วย',isCorrect:false,skill:'th-clusters',language:'th',source:'wordcraft',sessionId:'test-session',durationMs:5200});
   ArshavinFamily.recordAttempt({id:'test-correct',questionId:'TH-Q1',prompt:'เลือกคำว่า กล้วย',given:'กล้วย',correctAnswer:'กล้วย',isCorrect:true,skill:'th-clusters',language:'th',source:'wordcraft',sessionId:'test-session',hints:1,durationMs:7200});
   ArshavinFamily.recordUsage(30000,{source:'wordcraft',sessionId:'test-session'});
 });
 await page.locator('#tab-report').click();
 assert.equal(await page.locator('.attempt').count(),2);
 assert.ok((await page.locator('#report-summary').innerText()).includes('50%'));
 await page.locator('#report-result').selectOption('incorrect');
 assert.equal(await page.locator('.attempt').count(),1);
 assert.ok((await page.locator('.attempt').innerText()).includes('ก้วย'));
 const downloadPromise=page.waitForEvent('download');await page.locator('#export-csv').click();const download=await downloadPromise;
 assert.match(download.suggestedFilename(),/^ARSHAVIN_learning_\d{4}-\d{2}-\d{2}\.csv$/);
 const csv=await readFile(await download.path(),'utf8');
 assert.ok(csv.includes('TH-Q1'));assert.ok(!csv.includes('248623'));assert.ok(csv.includes('"isCorrect"'));
 await page.screenshot({path:resolve(out,'family-report-390.png'),fullPage:true});
 await page.locator('#tab-profiles').click();
 await page.locator('#nickname').fill('คนที่สอง');await page.locator('#create-profile button[type=submit]').click();
 assert.equal(await page.evaluate(()=>ArshavinFamily.stats().attempts),0,'new profile has no inherited attempts');
 const savedId=await page.evaluate(()=>ArshavinFamily.activeProfile().id);
 await page.locator('#parent-lock').click();
 assert.equal(await page.locator('#parent-panel').isHidden(),true);
 assert.equal(await page.locator('.attempt').count(),0,'report removed after lock');
 assert.equal(await page.evaluate(()=>{try{ArshavinFamily.selectProfile(null);return false;}catch{return true;}}),true);
 await page.reload();
 assert.equal(await page.evaluate(()=>ArshavinFamily.activeProfile().id),savedId);
 assert.equal(await page.evaluate(()=>ArshavinFamily.parentStatus().unlocked),false,'authorization never survives reload');
 for(const size of [[360,800],[844,390],[768,1024]]){
   await page.setViewportSize({width:size[0],height:size[1]});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const cards=await page.locator('.play-card').evaluateAll(nodes=>nodes.map(n=>({width:n.getBoundingClientRect().width,height:n.getBoundingClientRect().height})));
   assert.ok(cards.every(c=>c.width>=200&&c.height>=96),'large game targets');
   await page.screenshot({path:resolve(out,'family-home-'+size.join('x')+'.png'),fullPage:true});
 }
 await page.setViewportSize({width:390,height:844});
 await page.locator('#parent-open').click();
 await page.locator('#parent-pin').fill('248623');await page.locator('#pin-submit').click();
 await page.waitForFunction(()=>!document.querySelector('#pin-dialog').open);
 await page.locator('#tab-profiles').focus();await page.keyboard.press('ArrowRight');
 assert.equal(await page.locator('#tab-policy').getAttribute('aria-selected'),'true','keyboard tabs');
 await page.keyboard.press('End');
 assert.equal(await page.locator('#tab-report').getAttribute('aria-selected'),'true');
 await page.locator('#tab-profiles').click();
 await page.locator('[data-delete="'+savedId+'"]').click();await page.locator('#delete-cancel').click();
 assert.equal(await page.evaluate(()=>ArshavinFamily.profiles().length),2,'cancel deletion is harmless');
 await page.locator('[data-delete="'+savedId+'"]').click();await page.locator('#delete-form button[type=submit]').click();
 assert.equal(await page.evaluate(()=>ArshavinFamily.profiles().length),1,'confirmed deletion removes profile');
 assert.equal(await page.evaluate(()=>ArshavinFamily.stats(null).attempts),2,'other profile history retained');
 assert.deepEqual(failures,[],'No JavaScript runtime errors');
 console.log('PASS family browser: setup, PIN, profiles, isolated records, bounded policy, report filtering, CSV download, reload persistence, keyboard tabs, confirmation deletion, 5 viewport sizes. Screenshots qa/family-android/. Native hardware/pinch not claimed.');
 await context.close();
}finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
