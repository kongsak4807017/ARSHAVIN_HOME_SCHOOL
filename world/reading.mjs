import {MODES,readingChoices,readingOrder,readingCorrect} from "./reading-rules.mjs";
const $=id=>document.getElementById(id);
let readingBlocked=()=>false;
const el=(tag,text,cls)=>{let e=document.createElement(tag);if(text!==undefined&&text!==null)e.textContent=text;if(cls)e.className=cls;return e};
const btn=(text,fn,pressed)=>{let b=el("button",text);b.type="button";if(pressed!==undefined)b.setAttribute("aria-pressed",String(pressed));b.onclick=()=>{if(!readingBlocked())fn()};return b};
const speakable=()=>typeof speechSynthesis!=="undefined"&&typeof SpeechSynthesisUtterance!=="undefined";
export function stopReadingAudio(){if(speakable())speechSynthesis.cancel()}
export function readThai(text,status){
 if(readingBlocked())return false;
 if(!speakable()){if(status)status.textContent="เครื่องนี้ไม่รองรับเสียงอ่าน";return false}
 const voice=speechSynthesis.getVoices().find(v=>v.localService&&/^th(?:[-_]|$)/i.test(v.lang));
 if(!voice){if(status)status.textContent="ยังไม่มีเสียงไทยในเครื่อง · อ่านด้วยตนเองหรือชวนผู้ใหญ่ช่วยได้";return false}
 speechSynthesis.cancel();let u=new SpeechSynthesisUtterance(String(text).replaceAll("│"," "));u.voice=voice;u.lang=voice.lang;u.rate=.78;
 u.onerror=()=>{if(status)status.textContent="เปิดเสียงอ่านไม่ได้ · เล่นต่อได้ตามปกติ"};
 speechSynthesis.speak(u);return true;
}
const modeNames={spell:"ซ่อมคำ",blocks:"ต่อชิ้นคำ",pause:"หยุดอ่านให้ถูกช่วง"};
export function initReading({entries,getMask,onCorrect,getStats,getSize,setSize,nextId,isBlocked=()=>false}){
 readingBlocked=isBlocked;const J=window.ArshavinLearning;
 const byId=new Map(entries.map(e=>[e.id,e])),dialog=$("reading"),root=$("reading-body"),feedback=$("reading-feedback");
 let entry=null,mode="spell",selected=null,blocks=[],revealed=false,modelVisible=true,ticket=null,helpUsed=false;
 function reset(){selected=null;blocks=[];revealed=false;modelVisible=true;if(mode==="blocks")helpUsed=true;feedback.textContent="";feedback.className="";stopReadingAudio()}
 function startEvidence(){helpUsed=mode==="blocks";ticket=entry?J?.begin("world-reading",entry.id+":"+mode)||null:null;}
 function renderProgress(){let s=getStats();$("word-progress").textContent=s.tasks+" / "+(entries.length*3)+" กิจกรรม · "+s.words+" / "+entries.length+" ตรานักอ่าน";$("word-meter").max=entries.length*3;$("word-meter").value=s.tasks;const mask=entry?getMask(entry.id):0;$("read-station-progress").textContent=entry?MODES.filter((_,i)=>mask&(1<<i)).length+" / 3 กิจกรรม":"เลือกคำจากสถานี";for(let i=0;i<MODES.length;i++){let b=$("read-mode-"+MODES[i]);b.setAttribute("aria-pressed",String(mode===MODES[i]));b.textContent=(mask&(1<<i)?"✓ ":"")+modeNames[MODES[i]]}}
 function selectMode(m){if(readingBlocked()||!MODES.includes(m))return;const changed=mode!==m;mode=m;reset();if(changed)startEvidence();render()}
 function render(){
  if(!entry)return;
  renderProgress();root.replaceChildren();
  $("read-tag").textContent=entry.id+" · ช่างคำจอมป่วน";$("read-title").textContent=modeNames[mode];
  const context=el("div",null,"word-story");
  context.append(el("span","🤖 หุ่นจอมป่วน","npc-name"),el("p",mode==="spell"?"โอ๊ย! ป้ายคำของฉันพัง ช่วยหาคำที่เขียนถูกให้ที!":mode==="blocks"?"ฉันทำชิ้นคำหล่น ช่วยต่อกลับให้เป็นคำเดิมหน่อย!":"ฉันอ่านรวดเดียวจนลิ้นพันกัน ช่วยวางจุดพักให้ที!"));
  root.append(context);
  const task=el("div",null,"read-task");root.append(task);
  if(mode==="spell"){
   task.append(el("h3","คำไหนเขียนถูก?"),el("p",entry.meaning,"word-clue"));
   let actions=el("div",null,"word-options");
   for(const i of readingOrder(entry,mode))actions.append(btn(readingChoices(entry,mode)[i],()=>{selected=i;feedback.textContent="";render()},selected===i));
   task.append(actions,btn("🔊 ฟังคำ",()=>readThai(entry.word,feedback)));
  }
  if(mode==="blocks"){
   task.append(el("h3","ต่อชิ้นคำให้เหมือนป้าย"),el("p",modelVisible?entry.word:entry.meaning,modelVisible?"word-model":"word-clue"),btn(modelVisible?"ซ่อนป้าย · ลองจำคำ":"ดูป้ายอีกครั้ง",()=>{modelVisible=!modelVisible;if(modelVisible)helpUsed=true;render()}));
   task.append(el("p","เลือกชิ้นคำตามลำดับ ไม่ต้องใส่ช่องว่าง"));
   let assembled=el("div",blocks.length?blocks.map(i=>entry.chunks[i]).join(""):"…","assembled-word");assembled.setAttribute("aria-live","polite");task.append(assembled);
   let options=el("div",null,"word-options word-tiles");
   for(const i of readingOrder(entry,mode)){const b=btn(entry.chunks[i],()=>{blocks.push(i);feedback.textContent="";render()});b.disabled=blocks.includes(i);options.append(b)}
   task.append(options,btn("↶ ถอยหนึ่งชิ้น",()=>{blocks.pop();feedback.textContent="";render()}),btn("🔊 ฟังคำ",()=>readThai(entry.word,feedback)));
  }
  if(mode==="pause"){
   task.append(el("h3","หยุดพักตรงไหน?"),el("p","เลือกเครื่องหมาย │ ที่แบ่งช่วงความคิด ไม่ใช่แบ่งทุกคำ"));
   let options=el("div",null,"word-options pause-options");
   for(const i of readingOrder(entry,mode)){
    let b=btn("",()=>{selected=i;feedback.textContent="";render()},selected===i);
    let [a,c]=readingChoices(entry,mode)[i].split(" │ ");
    b.append(el("span",a),el("span","│","pause-mark"),el("span",c));options.append(b);
   }
   task.append(options,btn("🔊 ฟังประโยค",()=>readThai(entry.clauses.join(" "),feedback)));
  }
  if(revealed){
   const h=el("div",null,"reading-example");h.append(el("strong",mode==="pause"?"ลองอ่านเป็น 2 ช่วง":"ป้ายคำต้นแบบ"),el("p",mode==="pause"?entry.clauses.join(" │ "):entry.word,"word-model"),el("p",mode==="pause"?"เมื่อเปลี่ยนช่วงความคิด เราอาจเว้นวรรคตามความเหมาะสม ไม่ต้องแยกทุกคำ":entry.funny));if(mode!=="pause")h.append(el("p",entry.spellingTip,"spelling-tip"));task.append(h);
  }
  $("read-next").hidden=!(getMask(entry.id)&(1<<MODES.indexOf(mode)));
 }
 function open(id){
  if(readingBlocked()||dialog.open)return false;entry=byId.get(id)||byId.get(nextId());if(!entry)return false;
  const mask=getMask(entry.id);mode=MODES.find((m,i)=>!(mask&(1<<i)))||"spell";reset();startEvidence();render();dialog.showModal();return true;
 }
 function check(){
  if(readingBlocked()||!entry)return;const answer=mode==="blocks"?blocks:selected;
  if(answer===null||Array.isArray(answer)&&!answer.length){feedback.className="retry";feedback.textContent="ลองเลือกก่อนนะ";return}
  const correct=readingCorrect(entry,mode,answer),given=mode==="blocks"?blocks.map(i=>entry.chunks[i]||"").join(""):readingChoices(entry,mode)[selected];
  J?.record(ticket,{source:"world-reading",questionId:entry.id+":"+mode,prompt:mode==="pause"?"หยุดอ่านให้ถูกช่วง: "+entry.clauses.join(" "):modeNames[mode]+": "+entry.meaning,given,correctAnswer:mode==="pause"?entry.clauses.join(" │ "):entry.word,isCorrect:correct,skill:"reading-"+mode,language:"th",hints:helpUsed?1:0,assisted:helpUsed});
  if(!correct){feedback.className="retry";feedback.textContent="หุ่นยังงงนิดหน่อย! ลองอีกครั้ง หรือดูตัวอย่างได้";return}
  const result=onCorrect(entry.id,mode);revealed=true;helpUsed=true;render();feedback.className="good";
  feedback.textContent=(result.earned?"ครบ 3 กิจกรรม! ได้ตรานักอ่านและไม้ 2 ชิ้น · ":"เยี่ยมเลย! ")+(mode==="pause"?"ลองอ่านทั้งสองช่วงให้ฟังช้า ๆ":entry.word+" — "+entry.meaning);
 }
 function next(){if(readingBlocked())return;let i=MODES.indexOf(mode);if(i<MODES.length-1)selectMode(MODES[i+1]);else{const id=nextId();if(id&&id!==entry.id){entry=byId.get(id);mode=MODES.find((m,i)=>!(getMask(id)&(1<<i)))||"spell";reset();startEvidence();render()}else dialog.close()}}
 $("read-check").onclick=check;$("read-next").onclick=next;$("read-reset").onclick=()=>{if(readingBlocked())return;reset();render()};$("read-example").onclick=()=>{if(readingBlocked())return;revealed=!revealed;if(revealed)helpUsed=true;render()};
 $("read-close").onclick=()=>{if(!readingBlocked())dialog.close()};dialog.addEventListener("cancel",event=>{if(readingBlocked())event.preventDefault()});dialog.addEventListener("close",()=>{stopReadingAudio();entry=null;ticket=null;reset()});
 for(const m of MODES)$("read-mode-"+m).onclick=()=>selectMode(m);
 $("text-size").value=String(getSize());$("text-size").onchange=e=>{if(readingBlocked()){e.target.value=String(getSize());return}setSize(Number(e.target.value))};
 $("word-camp").onclick=()=>open(nextId());renderProgress();
 return {open,refresh:renderProgress,isOpen:()=>dialog.open};
}
