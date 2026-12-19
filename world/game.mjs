import { fresh, transition, evaluate, shuffled } from "./rules.mjs";
import {initReading,readThai,stopReadingAudio} from "./reading.mjs";
import {normalizeReading,markReading,readingStats} from "./reading-rules.mjs";
import {createBiomeRenderer,BIOME_STYLES} from "./biome-renderer.mjs";

// Ownership is frozen by the shared adapter; legacy saves remain unchanged.
const localStorage=window.ArshavinLearnerStorage||{getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value),removeItem:key=>window.localStorage.removeItem(key)};
const J=window.ArshavinLearning;
let nativeActive=true;
function gameBlocked(){return !nativeActive||document.hidden||window.ArshavinGate?.isBlocking()===true;}

const $=id=>document.getElementById(id);
const cv=$("world"), ctx=cv.getContext("2d",{alpha:false});
const W=130,H=38,T=24;
let VW=cv.width/T,VH=cv.height/T;
function viewport(){const w=window.innerWidth,h=window.innerHeight,portrait=h>w;cv.width=w<=560?480:portrait&&w<=1100?624:864;cv.height=w<=560?360:portrait&&w<=1100?480:480;cv.style.aspectRatio=cv.width+"/"+cv.height;VW=cv.width/T;VH=cv.height/T}
viewport();
const zones=[
 {id:"HB",name:"หุบเขาร่างกาย",en:"Body Valley",ground:"#9ebd76",fleck:"#88ad68",path:"#d9c39a",roof:"#ca776e",tree:"#39785c",accent:"#b76361"},
 {id:"AI",name:"นครคริสตัล AI",en:"Crystal City",ground:"#b1b4d0",fleck:"#969fbc",path:"#d8c9cb",roof:"#786ba9",tree:"#6766a0",accent:"#766ba4"},
 {id:"ENV",name:"ป่าต้นน้ำ",en:"Greenwild",ground:"#77b783",fleck:"#67a974",path:"#c9c29b",roof:"#44865e",tree:"#23664e",accent:"#286f56"},
 {id:"MAKER",name:"ภูเขานักประดิษฐ์",en:"Maker Mountain",ground:"#d0b58e",fleck:"#bea17c",path:"#e6cfa4",roof:"#a66e43",tree:"#658064",accent:"#956134"},
 {id:"CIT",name:"อาณาจักรชุมชน",en:"Community Realm",ground:"#a7bd88",fleck:"#90a879",path:"#e4d1ac",roof:"#577f99",tree:"#4b8062",accent:"#54778d"}
];
const data=await fetch("./quests.json").then(r=>{if(!r.ok)throw Error("โหลด quests.json ไม่สำเร็จ");return r.json()}).catch(e=>{ $("nearby").textContent="เปิดเกมไม่สำเร็จ กรุณาเปิดผ่านเว็บไซต์ HTTP(S) แล้วโหลดใหม่";throw e});
const quests=data.quests;
const readingData=await fetch("./reading.json").then(r=>{if(!r.ok)throw Error("reading.json");return r.json()});
const readEntries=readingData.entries,readingMap=new Map(readEntries.map(e=>[e.id,e]));
const stations=quests.map(q=>{let z=zones.findIndex(x=>q.id.startsWith(x.id+"-")),i=Number(q.id.split("-")[1])-1;return {...q,z,x:z*26+5+8*(i%3),y:6+8*Math.floor(i/3)}});
const stationMap=new Map(stations.map(s=>[s.id,s]));
const stationTiles=new Map(stations.map(s=>[s.x+","+s.y,s]));
const STORE="arshavin.world.v1";
const recipes={wood:{wood:1,stone:0,crystal:0},stone:{wood:0,stone:1,crystal:0},shelter:{wood:3,stone:2,crystal:0},beacon:{wood:0,stone:1,crystal:2}};
$("material").add(new Option("เสาคริสตัล · 2 คริสตัล + 1 หิน","beacon"));
const key=(x,y)=>x+","+y;
const inside=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<W&&y>=0&&y<H;
const zoneAt=x=>Math.max(0,Math.min(4,Math.floor(x/26)));
function hash(x,y){return (Math.imul(x+31,73856093)^Math.imul(y+19,19349663))>>>0}
function path(x,y){let lx=x%26;return y===18||([6,14,22,30].includes(y)&&lx>=4&&lx<=22)||([5,13,21].includes(lx)&&y>=5&&y<=31)}
function rawResource(x,y){if(!inside(x,y)||path(x,y)||stationTiles.has(key(x,y))||x<3||y<2||y>=H-2)return null;let h=hash(x,y)%100;return h<8?"wood":h<14?"stone":null}
const scenery=createBiomeRenderer({ctx,width:W,height:H,tile:T,hash,path,rawResource,stationTiles});
const reducedSceneryMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
function defaultWorld(){return {x:4,y:18,facing:[1,0],inventory:{wood:8,stone:5,crystal:0},done:[],depleted:{},built:{},attempts:{},literacy:{},textSize:28}}
const count=n=>Number.isFinite(n)?Math.max(0,Math.min(9999,Math.floor(n))):0;
const validKey=k=>{if(!/^\d+,\d+$/.test(k))return false;const [x,y]=k.split(",").map(Number);return inside(x,y)};
let storage=true,journalStorageOK=true;
function load(){let d=defaultWorld();try{let s=JSON.parse(localStorage.getItem(STORE)||"null");if(!s||typeof s!=="object")return d;
 if(inside(s.x,s.y)){d.x=s.x;d.y=s.y}
 if(Array.isArray(s.facing)&&s.facing.length===2&&Math.abs(s.facing[0])+Math.abs(s.facing[1])===1&&s.facing.every(Number.isInteger))d.facing=s.facing;
 for(const k of Object.keys(d.inventory))if(Number.isFinite(s.inventory?.[k]))d.inventory[k]=count(s.inventory[k]);
 if(Array.isArray(s.done))d.done=[...new Set(s.done.filter(x=>stationMap.has(x)))];
 for(const [k,v] of Object.entries(s.depleted||{}))if(validKey(k)&&v===true&&rawResource(...k.split(",").map(Number)))d.depleted[k]=true;
 for(const [k,v] of Object.entries(s.built||{}))if(validKey(k)&&Object.hasOwn(recipes,v)&&!stationTiles.has(k)&&k!==key(4,18)&&!rawResource(...k.split(",").map(Number)))d.built[k]=v;else if(validKey(k)&&Object.hasOwn(recipes,v)&&d.depleted[k]&&!stationTiles.has(k))d.built[k]=v;
 for(const [k,v] of Object.entries(s.attempts||{}))if(stationMap.has(k))d.attempts[k]=count(v);
 d.literacy=normalizeReading(s.literacy,readEntries.map(e=>e.id));if([24,28,32].includes(s.textSize))d.textSize=s.textSize;
 if(d.built[key(d.x,d.y)]||(rawResource(d.x,d.y)&&!d.depleted[key(d.x,d.y)])){d.x=4;d.y=18}
 return d}catch{storage=false;return d}}
let world=load(),active=null,mission=null,hint=false,hintUsed=false,missionTicket=null,selectedZone=zoneAt(world.x),camX=0,camY=0,message="",sortIndex=0,readingUI=null;
function readingOpen(){return !!readingUI?.isOpen()}
function applyTextSize(n){if([24,28,32].includes(n)){world.textSize=n;document.documentElement.style.setProperty("--read-size",n+"px")}}
applyTextSize(world.textSize);
const done=id=>world.done.includes(id);
function save(){try{localStorage.setItem(STORE,JSON.stringify(world));storage=true}catch{storage=false} $("save-status").textContent=!journalStorageOK?"ประวัติคำตอบบางรายการบันทึกไม่สำเร็จ กรุณาตรวจพื้นที่จัดเก็บ":storage?"บันทึกในอุปกรณ์แล้ว · ไม่ส่งข้อมูลผู้เรียน":"เบราว์เซอร์ไม่อนุญาตให้บันทึก เล่นได้แต่ความคืบหน้าอาจหาย"}
function resource(x,y){return world.depleted[key(x,y)]?null:rawResource(x,y)}
function free(x,y){return inside(x,y)&&!world.built[key(x,y)]&&!resource(x,y)}
function nearStation(){let best=null,dist=3;for(const s of stations){let d=Math.abs(s.x-world.x)+Math.abs(s.y-world.y);if(d<dist){best=s;dist=d}}return best}
function front(){return [world.x+world.facing[0],world.y+world.facing[1]]}
function fill(c,x,y,w,h){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
function draw(frameTime=performance.now()){
 camX=Math.min(W-VW,Math.max(0,world.x-Math.floor(VW/2)));camY=Math.min(H-VH,Math.max(0,world.y-Math.floor(VH/2)));
 scenery.ground(camX,camY,cv.width,cv.height);
 // Draw tall block props from back to front; the floor cache never contains
 // harvestables or player-built blocks, so progress is reflected immediately.
 for(let sy=-1;sy<VH+2;sy++)for(let sx=-1;sx<VW+1;sx++){
  const x=camX+sx,y=camY+sy;if(!inside(x,y))continue;
  const z=zoneAt(x),px=sx*T,py=sy*T,r=resource(x,y),b=world.built[key(x,y)];
  if(r)scenery.resource(r,px,py,z,hash(x,y));
  if(b)scenery.building(b,px,py,z);
  const s=stationTiles.get(key(x,y));if(s)scenery.station(px,py,z,done(s.id));
 }
 scenery.ambient(camX,camY,frameTime,cv.width,cv.height,!reducedSceneryMotion.matches);
 const px=(world.x-camX)*T,py=(world.y-camY)*T;
 // A light footprint and dark outline keep the explorer readable in every biome.
 fill("#f7f4d58a",px+1,py+19,22,6);fill("#26473a70",px+4,py+21,18,4);
 fill("#283f45",px+5,py+17,6,6);fill("#283f45",px+13,py+17,6,6);
 fill("#285f81",px+6,py+10,12,9);fill("#e4b889",px+3,py+11,3,6);fill("#e4b889",px+18,py+11,3,6);
 fill("#b27942",px+5,py+2,14,4);fill("#dfb57e",px+6,py+6,12,6);fill("#3e3c32",px+(world.facing[0]<0?7:14),py+7,2,2);
 fill("#e8cb75",px+4,py+1,16,3);fill("#8f683e",px+2,py+4,20,2);
 const [fx,fy]=front();if(inside(fx,fy)){let x=(fx-camX)*T,y=(fy-camY)*T;ctx.strokeStyle="#263e42";ctx.lineWidth=4;ctx.strokeRect(x+2,y+2,T-4,T-4);ctx.strokeStyle="#fff4c5";ctx.lineWidth=2;ctx.strokeRect(x+2,y+2,T-4,T-4)}
 // Station labels are the final world layer, above tree canopies and weather.
 for(const s of stations){const x=(s.x-camX)*T,y=(s.y-camY)*T;if(x>=-T&&y>=-2*T&&x<cv.width+T&&y<cv.height+T)scenery.stationLabel(s.id,x,y,done(s.id),{x:px,y:py})}
 // Compact five-biome minimap; quest IDs and input use the original tile grid.
 const mx=12,my=12,mw=220;fill("#173b3ae6",mx-4,my-4,mw+8,22);zones.forEach((z,i)=>{fill(BIOME_STYLES[i].ground[0],mx+i*mw/5,my,mw/5-1,12);fill(BIOME_STYLES[i].light,mx+i*mw/5,my,mw/5-1,2)});
 for(const s of stations)if(done(s.id))fill("#ffe08a",mx+s.x/W*mw,my+3,3,7);fill("#243b3a",mx+world.x/W*mw-2,my-2,5,16);fill("#fff5cc",mx+world.x/W*mw-1,my-1,3,14);
 scenery.badge(zoneAt(world.x),cv.width);
 cv.dataset.biome=BIOME_STYLES[zoneAt(world.x)].id;
}
function refresh(){const z=zones[zoneAt(world.x)];$("region").textContent=z.name+" · "+z.en;$("inventory").textContent="ไม้ "+world.inventory.wood+" · หิน "+world.inventory.stone+" · คริสตัล "+world.inventory.crystal;$("completion").textContent=world.done.length+" / "+quests.length;$("progress").value=world.done.length;let s=nearStation(),r=resource(...front());let text=message|| (s?"ใกล้ "+s.title+" · "+s.id+(done(s.id)?" ✓ เล่นซ้ำได้":" · กด E เพื่อเริ่มภารกิจ"):r?"ด้านหน้ามี"+(r==="wood"?"ต้นไม้":"ก้อนหิน")+" · กด E เก็บวัตถุดิบ":"เดินสำรวจหรือตามทางไปยังสถานีต่าง ๆ");if($("nearby").textContent!==text)$("nearby").textContent=text;draw()}
function after(msg=""){message=msg;save();refresh()}
function walk(dx,dy){if(gameBlocked()||active||readingOpen()||!Number.isInteger(dx)||!Number.isInteger(dy)||Math.abs(dx)+Math.abs(dy)!==1)return;world.facing=[dx,dy];let x=world.x+dx,y=world.y+dy;if(free(x,y)){world.x=x;world.y=y;let z=zoneAt(x);if(z!==selectedZone){selectedZone=z;renderJournal()}after()}else after("ทางข้างหน้ามีสิ่งกีดขวาง ลองเก็บหรือรื้อถ้าทำได้")}
function interact(){if(gameBlocked()||active||readingOpen())return;stopMotion();const s=nearStation();if(s){openQuest(s.id);return}let [x,y]=front(),r=resource(x,y);if(r){world.depleted[key(x,y)]=true;world.inventory[r]=count(world.inventory[r]+2);after("ได้รับ "+(r==="wood"?"ไม้":"หิน")+" 2 ชิ้น")}else after("ยังไม่มีสิ่งให้สำรวจด้านหน้า เดินเข้าใกล้สถานีหรือต้นไม้")}
function build(type=$("material").value){stopMotion();if(gameBlocked()||active||readingOpen()||!Object.hasOwn(recipes,type))return;let [x,y]=front(),k=key(x,y),r=recipes[type];if(!free(x,y)||stationTiles.has(k)||k===key(4,18)){after("ช่องนี้สร้างไม่ได้ ลองหาพื้นที่ว่าง");return}if(Object.keys(r).some(i=>world.inventory[i]<r[i])){after("วัตถุดิบไม่พอ ลองเก็บเพิ่มหรือฟื้นฟูสถานี");return}Object.keys(r).forEach(i=>world.inventory[i]-=r[i]);world.built[k]=type;after("สร้างสำเร็จ!")}
function remove(){if(gameBlocked()||active||readingOpen())return;stopMotion();let k=key(...front()),type=world.built[k];if(!type){after("ไม่มีสิ่งที่เราสร้างอยู่ด้านหน้า");return}delete world.built[k];Object.keys(recipes[type]).forEach(i=>world.inventory[i]=count(world.inventory[i]+recipes[type][i]));after("รื้อแล้ว ได้วัตถุดิบคืน")}
function travel(id){if(gameBlocked()||active||readingOpen())return;stopMotion();let s=stationMap.get(id);if(!s)return;let p=[[s.x,s.y+1],[s.x-1,s.y],[s.x+1,s.y],[s.x,s.y-1]].find(([x,y])=>free(x,y))||[s.x,s.y];world.x=p[0];world.y=p[1];world.facing=[0,-1];selectedZone=s.z;renderJournal();after();openQuest(id)}
function camp(){if(gameBlocked()||active||readingOpen())return;stopMotion();world.x=4;world.y=18;world.facing=[1,0];selectedZone=0;renderJournal();after("กลับค่ายเริ่มต้นแล้ว")}
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined&&text!==null)e.textContent=String(text);if(cls)e.className=cls;return e}
function btn(text,fn,{pressed,disabled=false,focus}={}){const b=el("button",text);b.type="button";b.disabled=disabled;if(pressed!==undefined)b.setAttribute("aria-pressed",String(pressed));if(focus)b.dataset.focus=focus;b.addEventListener("click",()=>{if(!gameBlocked())fn()});return b}
function renderJournal(){let nav=$("biomes"),list=$("journal-list");nav.replaceChildren();zones.forEach((z,i)=>nav.append(btn(z.id+" · "+stations.filter(s=>s.z===i&&done(s.id)).length,()=>{selectedZone=i;renderJournal()},{pressed:i===selectedZone})));list.replaceChildren();for(let s of stations.filter(s=>s.z===selectedZone)){let b=btn("",()=>travel(s.id));b.className="quest-row";b.append(el("span",done(s.id)?"✓":"◇","mark"));let content=el("span",s.title);content.append(el("small",s.id+" · "+s.en));b.append(content);list.append(b)}}
function openQuest(id){if(gameBlocked()||active||readingOpen())return;stopMotion();active=stationMap.get(id);if(!active)return;mission=fresh(active);hint=false;hintUsed=false;missionTicket=J?.begin("world-mission",active.id+":"+active.mode)||null;sortIndex=0;$("audio-status").textContent="";$("quest-title").textContent=active.title;$("quest-tag").textContent=active.id+" · "+active.en;$("lesson-link").href=active.source;$("quest-feedback").textContent="";$("quest-feedback").className="";renderQuest();$("quest").showModal()}
function closeQuest(){if(gameBlocked())return;if($("quest").open)$("quest").close()}
$("quest").addEventListener("close",()=>{active=null;mission=null;missionTicket=null;hint=false;hintUsed=false;message="";stopReadingAudio();refresh();cv.focus({preventScroll:true})});
function apply(a){if(gameBlocked()||!active||readingOpen())return;mission=transition(active,mission,a);if(a.type==="reset")sortIndex=0;$("quest-feedback").textContent="";$("quest-feedback").className="";renderQuest()}
function appendChoices(root,children){const c=el("div",null,"choices");children.forEach(x=>c.append(x));root.append(c);return c}
function renderQuest(){if(!active)return;let q=active,s=mission,r=evaluate(q,s),root=$("quest-content"),focus=document.activeElement?.dataset?.focus;root.replaceChildren();
 let readingEntry=readingMap.get(q.id);if(readingEntry)root.append(el("p",readingEntry.brief,"mission brief"));root.append(el("p",q.mission,"mission mission-detail"));let visual=el("div",null,"simulation");root.append(visual);
 if(q.mode==="order"){visual.append(el("strong","เส้นทางที่ประกอบแล้ว · "+s.picks.length+"/"+q.steps.length));let track=el("div",null,"path-track");s.picks.forEach(i=>track.append(el("span",q.steps[i],"path-step")));if(!s.picks.length)track.append(el("span","ยังไม่มีชิ้นส่วน เลือกชิ้นแรกด้านล่าง"));visual.append(track,el("p","นำชิ้นส่วนมาต่อกันให้ทำงานครบเส้นทาง"));appendChoices(root,shuffled(q.steps.length,q.id).map(i=>btn(q.steps[i],()=>apply({type:"choose",index:i}),{disabled:s.picks.includes(i),focus:"order-"+i})));root.append(btn("↶ ถอยหนึ่งชิ้น",()=>apply({type:"undo"}),{disabled:!s.picks.length,focus:"undo"}))}
 if(q.mode==="sort"){
  visual.append(el("strong","จัดของแล้ว "+r.filled+" / "+r.total));let blocks=el("div",null,"sim-visual");
  for(let i=0;i<r.total;i++)blocks.append(el("span",null,"sim-block"+(i<r.filled?"":" fail")));visual.append(blocks,el("p","เลือกคลังให้ของทีละชิ้น"));
  const order=shuffled(q.items.length,q.id);sortIndex=Math.max(0,Math.min(order.length-1,sortIndex));let i=order[sortIndex];
  const nav=el("div",null,"sort-nav");nav.append(btn("← ก่อนหน้า",()=>{sortIndex--;renderQuest()},{disabled:sortIndex===0,focus:"sort-prev"}),el("strong",(sortIndex+1)+" / "+order.length),btn("ถัดไป →",()=>{sortIndex++;renderQuest()},{disabled:sortIndex===order.length-1,focus:"sort-next"}));root.append(nav);
  let row=el("div",null,"sort-card");row.append(el("b",q.items[i].label));appendChoices(row,q.bins.map((name,b)=>btn(name,()=>apply({type:"assign",index:i,bin:b}),{pressed:s.assign[i]===b,focus:"sort-"+i+"-"+b})));row.append(btn("🔊 ฟังคำ",()=>readThai(q.items[i].label,$("audio-status"))));root.append(row);
  root.append(el("p","ไปดูชิ้นถัดไปได้ หรือย้อนกลับมาแก้ได้","notice"));
 }
 if(q.mode==="plan"){visual.append(el("strong","งบเหลือ "+r.remaining+" / "+q.budget+" เหรียญ"));q.metrics.forEach((name,i)=>{let line=el("div",null,"metric"),meter=el("meter");meter.min=0;meter.max=Math.max(1,q.target[i],r.values[i]);meter.value=Math.max(0,r.values[i]);meter.low=q.target[i];meter.optimum=meter.max;line.append(el("span",name),meter,el("b",r.values[i]+" / "+q.target[i]));visual.append(line)});visual.append(el("p","แต้มคือแบบจำลองเพื่อเทียบผลของตัวเลือก ไม่ใช่ค่าจริง","notice"));for(const i of shuffled(q.actions.length,q.id)){let a=q.actions[i];root.append(btn((s.picks.includes(i)?"✓ ":"＋ ")+a.label+" · "+a.cost+" เหรียญ",()=>apply({type:"choose",index:i}),{pressed:s.picks.includes(i),focus:"plan-"+i}));let effects=el("p",q.metrics.map((m,j)=>a.delta[j]?m+" "+(a.delta[j]>0?"+":"")+a.delta[j]:"").filter(Boolean).join(" · ")||"ไม่เพิ่มแต้มตามเป้าหมาย","notice");effects.style.margin="3px 0 10px";root.append(effects)}}
 if(q.mode==="tune"){visual.append(el("strong",q.metric+": "+(r.value??"—")+" · เป้าหมาย "+q.range.join("–")));let track=el("div",null,"sim-track"),max=Math.max(q.range[1],...q.values.map(v=>v.value),1);let target=el("div",null,"sim-target");target.style.left=q.range[0]/max*100+"%";target.style.width=(q.range[1]-q.range[0])/max*100+"%";track.append(target);if(r.value!==null&&r.value!==undefined){let marker=el("div",null,"sim-marker");marker.style.left=r.value/max*100+"%";track.append(marker)}visual.append(track,el("p","ปรับค่าและสังเกตตำแหน่งเทียบกับเขตเป้าหมาย"));root.append(el("b",q.control));appendChoices(root,q.values.map((v,i)=>btn(v.label,()=>apply({type:"choose",index:i}),{pressed:s.value===i,focus:"tune-"+i})))}
 if(hint)root.append(el("p",q.idea,"hint"));
 if(focus){let b=[...root.querySelectorAll("[data-focus]")].find(e=>e.dataset.focus===focus&&!e.disabled);if(b)b.focus({preventScroll:true})}
}
function missionAnswer(q,s,r){
 if(q.mode==="order")return {present:s.picks.length>0,given:s.picks.map(i=>q.steps[i]).join(" → "),expected:q.steps.join(" → ")};
 if(q.mode==="sort")return {present:s.assign.some(i=>i>=0),given:q.items.map((item,i)=>item.label+" → "+(q.bins[s.assign[i]]||"ยังไม่ได้เลือก")).join("; "),expected:q.items.map(item=>item.label+" → "+q.bins[item.bin]).join("; ")};
 if(q.mode==="plan")return {present:s.picks.length>0,given:s.picks.map(i=>q.actions[i].label).join("; ")+" | ใช้งบ "+r.cost+"; "+q.metrics.map((name,i)=>name+" "+r.values[i]).join("; "),expected:"งบไม่เกิน "+q.budget+"; "+q.metrics.map((name,i)=>name+" อย่างน้อย "+q.target[i]).join("; ")};
 if(q.mode==="tune")return {present:s.value!==null,given:(q.values[s.value]?.label||"ยังไม่ได้เลือก")+" · "+q.metric+" "+(r.value??"—"),expected:q.values.filter(v=>v.value>=q.range[0]&&v.value<=q.range[1]).map(v=>v.label).join(" / ")+" · "+q.metric+" "+q.range.join("–")};
 return {present:false,given:"",expected:""};
}
function submit(){if(gameBlocked()||!active||readingOpen())return;let r=evaluate(active,mission),feedback=$("quest-feedback");world.attempts[active.id]=count((world.attempts[active.id]||0)+1);
 const answer=missionAnswer(active,mission,r);
 if(answer.present)J?.record(missionTicket,{questionId:active.id+":"+active.mode,source:"world-mission",prompt:active.title+" · "+active.mission,given:answer.given,correctAnswer:answer.expected,isCorrect:r.done,skill:active.id,language:"mixed",hints:hintUsed?1:0,assisted:hintUsed});

 if(r.done){hintUsed=true;const first=!done(active.id);if(first){J?.event("world-station-restored",{source:"world-mission",meta:{key:active.id}});world.done.push(active.id);world.inventory.wood=count(world.inventory.wood+3);world.inventory.stone=count(world.inventory.stone+2);world.inventory.crystal=count(world.inventory.crystal+1)}feedback.className="good";feedback.textContent=(first?"สำเร็จ! ฟื้นฟูสถานี ได้ไม้ 3 หิน 2 คริสตัล 1 · ":"สำเร็จอีกครั้ง! · ")+active.idea+(world.done.length===quests.length?" ✦ ฟื้นฟูครบทั้งห้าอาณาจักรแล้ว!":"");renderJournal();after()}
 else{feedback.className="retry";let detail=active.mode==="order"?"ส่วนต้นที่เชื่อมถูก "+r.match+"/"+r.total+" ลองจัดลำดับใหม่":active.mode==="sort"?"ถูก "+r.match+"/"+r.total+" ลองตรวจคลังของแต่ละชิ้น":active.mode==="plan"?(r.remaining<0?"งบเกิน! ลดรายการก่อน":"ยังไม่ครบเป้าหมาย ดูแถบผลลัพธ์แล้วปรับแผน"):"ยังไม่เข้าเขตเป้าหมาย ลองปรับค่าอื่น";feedback.textContent=detail+" · ลองใหม่ได้เสมอ";save()}
}
$("read-mission").onclick=()=>{if(!gameBlocked()&&active)readThai((readingMap.get(active.id)?.brief||"")+" "+active.mission,$("audio-status"))};
$("quest-word").onclick=()=>{if(!gameBlocked()&&active)readingUI.open(active.id)};
$("hint").onclick=()=>{if(gameBlocked())return;hint=!hint;if(hint)hintUsed=true;renderQuest()};$("reset-mission").onclick=()=>apply({type:"reset"});$("submit-mission").onclick=submit;$("close-quest").onclick=closeQuest;
$("interact").onclick=interact;$("build").onclick=()=>build();$("remove").onclick=remove;$("camp").onclick=camp;
// Tablet control: tap/hold arrow, or tap a reachable map tile to walk there.
// Timers are always cancelled on modal, visibility loss, new input or pointer release.
let motionTimer=null,holdPointer=null,route=[];
function stopMotion(){if(motionTimer!==null){clearTimeout(motionTimer);motionTimer=null}holdPointer=null;route=[]}
function blockedMotion(){return gameBlocked()||!!active||readingOpen()}
document.querySelectorAll("[data-walk]").forEach(b=>{
 const [dx,dy]=b.dataset.walk.split(",").map(Number);
 b.addEventListener("pointerdown",e=>{
   if(e.button!==0||blockedMotion())return;
   e.preventDefault();stopMotion();holdPointer=e.pointerId;
   try{b.setPointerCapture(e.pointerId)}catch{}
   walk(dx,dy);
   function repeat(){if(holdPointer!==e.pointerId||blockedMotion()){stopMotion();return}walk(dx,dy);motionTimer=setTimeout(repeat,125)}
   motionTimer=setTimeout(repeat,280);
 });
 for(const type of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(type,e=>{if(holdPointer===e.pointerId)stopMotion()});
 b.addEventListener("click",e=>{if(e.detail===0){stopMotion();walk(dx,dy)}});
});
window.addEventListener("blur",stopMotion);document.addEventListener("visibilitychange",()=>{if(document.hidden)stopMotion()});
function routeTo(tx,ty){
 const from=key(world.x,world.y),goal=key(tx,ty);if(from===goal)return [];
 let queue=[[world.x,world.y]],parents=new Map([[from,null]]);
 for(let i=0;i<queue.length&&i<W*H;i++){
   const [x,y]=queue[i];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const nx=x+dx,ny=y+dy,k=key(nx,ny);
    if(parents.has(k)||!free(nx,ny))continue;
    parents.set(k,{prev:key(x,y),dx,dy});queue.push([nx,ny]);
    if(k===goal){let steps=[],at=k;while(at!==from){let p=parents.get(at);steps.push([p.dx,p.dy]);at=p.prev}return steps.reverse()}
   }
 }return null;
}
function tapWorld(x,y){
 stopMotion();if(blockedMotion())return;
 if(x===world.x&&y===world.y){interact();return}
 const station=stationTiles.get(key(x,y));
 if(station&&Math.abs(x-world.x)+Math.abs(y-world.y)<=2){openQuest(station.id);return}
 const adjacent=!!station||!free(x,y);
 const targets=adjacent?[[x-1,y],[x+1,y],[x,y-1],[x,y+1]].filter(p=>free(...p)):[[x,y]];
 let best=null,dest=null;for(const p of targets){const steps=routeTo(...p);if(steps&&(!best||steps.length<best.length)){best=steps;dest=p}}
 if(!best||best.length>90){after("ไปทางนั้นยังไม่ได้ ลองเดินอ้อม");return}
 route=best;
 function finish(){motionTimer=null;if(adjacent){world.facing=[x-dest[0],y-dest[1]];after()}if(station)openQuest(station.id)}
 function step(){
   if(blockedMotion()){stopMotion();return}
   if(!route.length){finish();return}
   const [dx,dy]=route.shift(),px=world.x,py=world.y;walk(dx,dy);
   if(px===world.x&&py===world.y){stopMotion();return}
   if(!route.length)finish();else motionTimer=setTimeout(step,120);
 }
 step();
}
window.addEventListener("keydown",e=>{if(gameBlocked()||active||readingOpen()||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|SELECT|BUTTON|TEXTAREA|A)$/.test(e.target?.tagName||""))return;let k=e.key.toLowerCase(),dirs={arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]};if(dirs[k]){e.preventDefault();stopMotion();walk(...dirs[k])}else if(k==="e"){e.preventDefault();if(!e.repeat)interact()}else if(k==="b"){e.preventDefault();if(!e.repeat)build()}});
cv.addEventListener("pointerdown",e=>{
 if(blockedMotion()||e.button!==0)return;
 const r=cv.getBoundingClientRect(),x=camX+Math.floor((e.clientX-r.left)/r.width*cv.width/T),y=camY+Math.floor((e.clientY-r.top)/r.height*cv.height/T);
 if(inside(x,y))tapWorld(x,y);
});
function observe(){return JSON.parse(JSON.stringify({position:{x:world.x,y:world.y},inventory:world.inventory,completed:world.done,buildings:world.built,attempts:world.attempts,literacy:world.literacy,textSize:world.textSize,quest:active?{id:active.id,state:mission,result:evaluate(active,mission)}:null}))}
// Offline harness: exactly the same transitions as UI. No network, accounts, or personal data.
window.ArshavinGame=Object.freeze({observe,act(a){if(gameBlocked()||!a||typeof a!=="object")return observe();switch(a.type){case "walk":walk(a.dx,a.dy);break;case "interact":interact();break;case "build":build(a.material);break;case "remove":remove();break;case "travel":travel(a.id);break;case "camp":camp();break;case "quest":apply(a.action);break;case "submit":submit();break;case "close":closeQuest();break}return observe()}});
readingUI=initReading({entries:readEntries,isBlocked:gameBlocked,getMask:id=>world.literacy[id]||0,getStats:()=>readingStats(world.literacy),getSize:()=>world.textSize,setSize:n=>{applyTextSize(n);save()},nextId:()=>readEntries.find(e=>(world.literacy[e.id]||0)!==7)?.id||readEntries[0].id,onCorrect:(id,mode)=>{
 if(gameBlocked()||!readingMap.has(id))return {earned:false,changed:false};let result=markReading(world.literacy,id,mode);world.literacy=result.progress;if(result.changed)J?.event("world-reading-completed",{source:"world-reading",meta:{key:id+":"+mode}});if(result.earned)world.inventory.wood=count(world.inventory.wood+2);after(result.earned?"ได้ตรานักอ่านและไม้ 2 ชิ้น!":"");return result;
}});
$("next-quest").onclick=()=>{const q=quests.find(q=>!world.done.includes(q.id))||quests[0];if(q)travel(q.id)};
$("quick-reading").onclick=()=>{stopMotion();$("word-camp").click()};
$("word-camp").addEventListener("click",stopMotion);
$("quick-journal").onclick=()=>{stopMotion();$("journal").scrollIntoView({block:"start",behavior:"instant"})};
$("quick-settings").onclick=()=>{stopMotion();$("reading-camp").scrollIntoView({block:"start",behavior:"instant"});$("text-size").focus({preventScroll:true})};
window.addEventListener("resize",()=>{stopMotion();viewport();draw()});
renderJournal();refresh();save();
// Water glints and a few biome particles are drawn at 8 fps. There is no
// animation while reading, in a hidden tab, or with reduced motion enabled.
let lastSceneryFrame=0,sceneryAnimation=null;
function queueScenery(){if(sceneryAnimation===null&&!gameBlocked()&&!active&&!readingOpen()&&!reducedSceneryMotion.matches)sceneryAnimation=requestAnimationFrame(animateScenery)}
function animateScenery(time){
 sceneryAnimation=null;
 if(gameBlocked()||active||readingOpen()||reducedSceneryMotion.matches)return;
 if(time-lastSceneryFrame>=125){lastSceneryFrame=time;draw(time)}
 queueScenery();
}
queueScenery();
document.querySelectorAll("dialog").forEach(dialog=>dialog.addEventListener("close",queueScenery));
document.addEventListener("visibilitychange",queueScenery);
reducedSceneryMotion.addEventListener("change",()=>{draw();queueScenery()});
window.addEventListener("arshavin-gate",()=>{stopMotion();stopReadingAudio();if(!gameBlocked())queueScenery()});
window.addEventListener("arshavin-native-lifecycle",event=>{nativeActive=event.detail?.active!==false;stopMotion();stopReadingAudio();if(nativeActive)queueScenery()});
window.addEventListener("arshavin-journal-error",()=>{journalStorageOK=false;$("save-status").textContent="ประวัติคำตอบบางรายการบันทึกไม่สำเร็จ กรุณาตรวจพื้นที่จัดเก็บ"});
let installPrompt=null;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;$("install-world").hidden=false});
$("install-world").onclick=async()=>{if(!installPrompt)return;const p=installPrompt;installPrompt=null;$("install-world").hidden=true;try{await p.prompt()}catch{}};
window.addEventListener("appinstalled",()=>{$("install-world").hidden=true;installPrompt=null});
async function prepareOffline(){
 if(!("serviceWorker" in navigator)||!window.isSecureContext){$("offline-status").textContent="เล่นออนไลน์ได้ · เครื่องนี้ยังไม่รองรับการบันทึกเกมออฟไลน์";return}
 try{
  const reg=await navigator.serviceWorker.register("./sw.js",{scope:"./"});
  const report=async()=>{let cache=await caches.open("arshavin-world-v5-family");let files=await Promise.all(["index.html","game.mjs","biome-renderer.mjs","quests.json","reading.json","world.css"].map(p=>cache.match(new URL(p,location.href).href)));if(files.every(Boolean))$("offline-status").textContent="พร้อมเล่นออฟไลน์แล้ว · เปิดเกมนี้ได้แม้ไม่มีอินเทอร์เน็ต"};
  await report();
  const worker=reg.installing||reg.waiting;if(worker)worker.addEventListener("statechange",()=>{if(worker.state==="activated")report().catch(()=>{})});
  navigator.serviceWorker.addEventListener("controllerchange",()=>report().catch(()=>{}));
 }catch{$("offline-status").textContent="ยังเตรียมออฟไลน์ไม่สำเร็จ · เล่นออนไลน์ต่อได้"}
}
prepareOffline();
