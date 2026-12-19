import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'qa/wordcraft-mobile');
await mkdir(output, { recursive: true });
const mime = { '.html':'text/html;charset=utf-8', '.mjs':'text/javascript', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.mp3':'audio/mpeg', '.svg':'image/svg+xml', '.png':'image/png', '.ttf':'font/ttf', '.webmanifest':'application/manifest+json' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = resolve(root, '.' + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''));
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) throw Error('Invalid path');
    res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream');
    res.end(await readFile(path));
  } catch { res.statusCode = 404; res.end('Not found'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ headless:true, args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const results = [], errors = [];
// Short landscape sizes model WebView space after the native parent toolbar and system insets.
const sizes = [[360,800],[390,844],[844,390],[844,318],[844,294],[915,412],[1024,600]];
try {
  const context = await browser.newContext({viewport:{width:390,height:844},hasTouch:true, serviceWorkers:'block', reducedMotion:'reduce'});
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.stack || error.message));
  await page.addInitScript(() => {
    localStorage.setItem('arshavin.wordcraft.save.v1', JSON.stringify({version:1,stars:30,round:1,settings:{muted:true,music:false,largeText:false,reducedMotion:true,quality:'low',language:'th'}}));
  });
  await page.goto(base + '/wordcraft/index.html');
  await page.waitForFunction(() => !!window.WordcraftGame && !!window.WordcraftMobileUI);
  await page.locator('#start-btn').click();

  async function inView(selector, label) {
    const item = page.locator(selector);
    await item.waitFor({state:'visible'});
    const geometry = await item.evaluate(el => {
      const r = el.getBoundingClientRect();
      const x = Math.max(0, Math.min(innerWidth - 1, r.left + r.width / 2));
      const y = Math.max(0, Math.min(innerHeight - 1, r.top + r.height / 2));
      const target = document.elementFromPoint(x, y);
      return { x:r.x, y:r.y, width:r.width, height:r.height, viewport:[innerWidth,innerHeight],
        visible:r.top >= -.5 && r.left >= -.5 && r.right <= innerWidth + .5 && r.bottom <= innerHeight + .5,
        uncovered:el.contains(target) || target === el };
    });
    assert.ok(geometry.visible, label + ': fully inside viewport ' + JSON.stringify(geometry));
    assert.ok(geometry.uncovered, label + ': not covered');
    assert.ok(geometry.height >= 43, label + ': usable touch height');
    results.push({label,selector,geometry});
  }
  async function openWord() {
    await page.locator('#book-btn').click();
    await page.locator('[data-book-tab="words"]').click();
    await page.locator('[data-practice="th-001"]').click();
    const word = await page.evaluate(() => WORDCRAFT_CONTENT.words.find(w => w.id === 'th-001'));
    await page.getByRole('button',{name:word.word,exact:true}).click();
    await page.waitForFunction(() => WordcraftGame.diagnostics().phase === 'spell');
    await page.waitForFunction(() => document.querySelector('#challenge-primary-actions #submit-word'));
    return word;
  }
  for (const size of sizes) {
    await page.setViewportSize({width:size[0],height:size[1]});
    await inView('#attack-btn', size.join('x') + ' attack');
    const word = await openWord();
    await inView('#submit-word', size.join('x') + ' check before selecting');
    await inView('#undo-tile', size.join('x') + ' undo');
    assert.ok(await page.locator('.challenge-card').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    assert.equal(await page.locator('.challenge-card').evaluate(el => el.scrollTop), 0, 'Only question content may scroll');
    assert.ok(await page.locator('#challenge').evaluate(el => ['auto','manipulation'].includes(getComputedStyle(el).touchAction) || getComputedStyle(el).touchAction.includes('pinch-zoom')), 'Dialog permits native pinch');
    await page.screenshot({path:resolve(output,'spell-' + size.join('x') + '.png')});
    for (const tile of word.tiles) {
      await page.getByRole('button',{name:'ชิ้นคำ ' + tile,exact:true}).and(page.locator('.letter-tile:not([disabled])')).first().click();
    }
    await inView('#submit-word', size.join('x') + ' check after selecting');
    await page.locator('#undo-tile').focus();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id),'submit-word');
    assert.ok(await page.locator('#submit-word').evaluate(el => getComputedStyle(el).outlineStyle !== 'none'), 'Keyboard focus visible');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => WordcraftGame.diagnostics().phase === 'success' && !WordcraftGame.diagnostics().adventure.cinematic);
    await page.waitForFunction(() => document.querySelector('#challenge-primary-actions #success-next'));
    await inView('#success-next', size.join('x') + ' continue');
    await page.locator('#success-next').click();
  }
  // Large text remains usable: the middle can scroll, primary actions cannot disappear.
  await page.setViewportSize({width:360,height:800});
  await openWord();
  await page.locator('#challenge .display-size-button').click();
  await page.locator('#challenge .display-size-button').click();
  assert.equal(await page.evaluate(() => WordcraftMobileUI.getScale()),1.5);
  await inView('#submit-word','150% check');
  await inView('#challenge-close','150% close');
  await page.screenshot({path:resolve(output,'spell-150-percent.png')});
  await page.locator('#challenge .display-size-button').click();
  await page.locator('#challenge-close').click();

  // Knowledge and sentence actions must also fit below the native Android toolbar.
  for (const landscapeHeight of [390,318,294]) {
  await page.setViewportSize({width:844,height:landscapeHeight});
  await page.locator('#book-btn').click();
  await page.locator('[data-book-tab="monsters"]').click();
  await page.locator('#monster-lessons').click();
  await page.locator('[data-knowledge-id]').first().click();
  await page.waitForFunction(() => document.querySelector('.knowledge-card.mobile-card>.mobile-scroll-region'));
  await inView('#knowledge-close','844x'+landscapeHeight+' knowledge close');
  await inView('#knowledge-hint','844x'+landscapeHeight+' knowledge hint');
  const correct = await page.evaluate(() => {
    const id = WordcraftGame.diagnostics().adventure.lesson.id;
    return WordcraftCombatContent.questions.find(q => q.id === id).correctIndex;
  });
  await page.locator('[data-answer="' + correct + '"]').click();
  await page.waitForFunction(() => !WordcraftGame.diagnostics().adventure.cinematic && WordcraftGame.diagnostics().adventure.lesson?.done);
  await inView('#knowledge-next','844x'+landscapeHeight+' knowledge continue');
  await page.screenshot({path:resolve(output,'knowledge-landscape-'+landscapeHeight+'.png')});
  await page.locator('#knowledge-next').click();

  await page.locator('#book-btn').click();
  await page.locator('[data-book-tab="sentences"]').click();
  const sentenceId = await page.locator('[data-sentence]').first().getAttribute('data-sentence');
  const sentence = await page.evaluate(id => WORDCRAFT_CONTENT.sentences.find(s => s.id === id), sentenceId);
  await page.locator('[data-sentence]').first().click();
  await page.waitForFunction(() => document.querySelector('#panel-primary-actions #sentence-check'));
  await inView('#sentence-check','844x'+landscapeHeight+' sentence check');
  await inView('#sentence-back','844x'+landscapeHeight+' sentence back');
  for (const part of sentence.parts) await page.getByRole('button',{name:part,exact:true}).and(page.locator('.sentence-tiles .letter-tile:not([disabled])')).first().click();
  await page.locator('#sentence-check').click();
  await page.waitForFunction(() => !WordcraftGame.diagnostics().adventure.cinematic && WordcraftGame.diagnostics().sentence?.done);
  await inView('#sentence-back','844x'+landscapeHeight+' sentence success navigation');
  await page.screenshot({path:resolve(output,'sentence-landscape-'+landscapeHeight+'.png')});
  await page.locator('#panel-close').click();
  }
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,'report.json'),JSON.stringify({passed:true,engine:'Playwright Chromium',sizes,results,errors,
    limitations:['Touch-capable emulation; physical Android/iPad pinch and hardware audio not tested.','At enlarged text, question content may scroll while primary actions remain visible.']},null,2));
  console.log('PASS Wordcraft mobile: '+results.length+' action geometry/coverage checks, real spelling/sentence/knowledge submissions, 150% text, pinch CSS, keyboard focus, zero runtime errors.');
  await context.close();
} finally {
  await browser.close();
  await new Promise(r => server.close(r));
}
