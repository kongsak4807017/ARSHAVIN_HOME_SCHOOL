import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {resolve,extname,sep} from "node:path";
import {fileURLToPath} from "node:url";
import {chromium,webkit} from "playwright";
const root=fileURLToPath(new URL("../",import.meta.url));
const mime={".html":"text/html;charset=utf-8",".css":"text/css",".mjs":"text/javascript",".js":"text/javascript",".json":"application/json",".webmanifest":"application/manifest+json",".svg":"image/svg+xml",".ttf":"font/ttf"};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,"http://localhost");const p=resolve(root,"."+decodeURIComponent(url.pathname)+(url.pathname.endsWith("/")?"index.html":""));if(!p.startsWith(root.endsWith(sep)?root:root+sep))throw Error("invalid path");res.setHeader("Content-Type",mime[extname(p)]||"application/octet-stream");res.end(await readFile(p))}catch{res.statusCode=404;res.end("Not found")}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const url="http://127.0.0.1:"+server.address().port+"/world/index.html";
async function run(engine,name){
 const browser=await engine.launch({headless:true});
 try{
  const context=await browser.newContext({viewport:{width:768,height:1024},hasTouch:true,deviceScaleFactor:2});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(url);await page.waitForFunction(()=>!!window.ArshavinGame);
  const state=()=>page.evaluate(()=>window.ArshavinGame.observe());
  const act=a=>page.evaluate(a=>window.ArshavinGame.act(a),a);
  assert.equal(await page.locator("#text-size").inputValue(),"28");
  async function layout(w,h){
   await page.setViewportSize({width:w,height:h});await page.waitForTimeout(100);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+" page overflow "+w+"x"+h);
   const sizes=await page.locator(".quickbar button, .dpad button, #interact").evaluateAll(bs=>bs.map(b=>({w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height})));
   assert.ok(sizes.every(b=>b.w>=44&&b.h>=44),name+" undersized touch targets");
   const c=await page.locator("#world").evaluate(el=>({w:el.clientWidth,h:el.clientHeight,ratio:el.width/el.height}));assert.ok(Math.abs(c.w/c.h-c.ratio)<.04,name+" distorted canvas");
  }
  await layout(768,1024);
  await page.locator('[data-walk="1,0"]').tap();assert.equal((await state()).position.x,5,name+" touch arrow");
  await act({type:"camp"});
  // Hold a real pointer down, then release; no movement after release.
  const box=await page.locator('[data-walk="1,0"]').boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.waitForTimeout(630);await page.mouse.up();
  const held=await state();assert.ok(held.position.x>=7,name+" hold moves");await page.waitForTimeout(300);assert.equal((await state()).position.x,held.position.x,name+" hold release");
  await act({type:"camp"});
  await page.locator("#world").scrollIntoViewIfNeeded();
  const canvas=await page.locator("#world").boundingBox(),info=await page.locator("#world").evaluate(el=>({width:el.width,height:el.height}));
  // Initial camera x=0, y=8 for 20 rows in portrait. Tap the same clear path, four tiles to the right.
  const topY=Math.max(0,18-Math.floor(info.height/24/2));
  await page.touchscreen.tap(canvas.x+(8+.5)*24/info.width*canvas.width,canvas.y+(18-topY+.5)*24/info.height*canvas.height);
  await page.waitForFunction(()=>window.ArshavinGame.observe().position.x===8,{},{timeout:5000});
  await page.locator("#next-quest").tap();await page.waitForFunction(()=>document.querySelector("#quest").open);assert.equal((await state()).quest.id,"HB-01");
  await page.locator("#quest-word").tap();await page.waitForFunction(()=>document.querySelector("#reading").open);await page.locator("#read-close").tap();
  await page.getByRole("button",{name:"20:30",exact:true}).tap();await page.locator("#submit-mission").tap();assert.ok((await state()).completed.includes("HB-01"));
  await page.locator("#close-quest").tap();await page.waitForFunction(()=>!document.querySelector("#quest").open);
  await layout(1024,768);
  await page.locator("#quick-settings").tap();await page.locator("#text-size").selectOption("32");
  await page.locator("#quick-reading").tap();await page.waitForFunction(()=>document.querySelector("#reading").open);
  for(const dims of [[1024,768],[768,1024],[800,1280]]){
   await layout(...dims);
   assert.equal(await page.locator("#reading").evaluate(el=>getComputedStyle(el).fontSize),"32px");
   assert.ok(await page.locator("#reading").evaluate(el=>el.scrollWidth<=el.clientWidth+1),name+" reading overflow "+dims);
  }
  await page.locator("#read-close").tap();
  await page.waitForFunction(()=>document.querySelector("#offline-status").textContent.includes("พร้อมเล่นออฟไลน์แล้ว"),{},{timeout:20000});
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith("/world/sw.js"),{},{timeout:20000});
  await context.setOffline(true);await page.reload();await page.waitForFunction(()=>!!window.ArshavinGame,{},{timeout:20000});
  assert.ok((await state()).completed.includes("HB-01"));assert.equal((await state()).textSize,32);
  await page.locator("#quick-reading").tap();assert.ok(await page.locator("#reading").evaluate(el=>el.open));
  assert.deepEqual(errors,[]);
  console.log(name+": PASS real touch taps, hold/release, map tap travel, resume, nested dialogs, 768x1024 / 1024x768 / 800x1280, 32px reading, offline reload and save");
 }finally{await browser.close()}
}
try{await run(chromium,"Chromium tablet");await run(webkit,"WebKit tablet")}finally{await new Promise(r=>server.close(r))}
