import { shuffled } from "./rules.mjs";
export const MODES=["spell","blocks","pause"];
export function readingChoices(entry,mode){
 if(mode==="spell")return [entry.word,...entry.wrong];
 if(mode==="blocks")return entry.chunks;
 // The task explicitly asks where to pause before the second thought. Offer
 // whole written chunks from either side, not invalid combining-mark splits.
 const [a,b]=entry.clauses;
 return [a+" │ "+b,a+b+" │","│ "+a+b];
}
export function readingCorrect(entry,mode,response){
 if(mode==="blocks")return Array.isArray(response)&&response.length===entry.chunks.length&&new Set(response).size===response.length&&response.every(i=>Number.isInteger(i)&&i>=0&&i<entry.chunks.length)&&response.map(i=>entry.chunks[i]).join("")===entry.word;
 return (mode==="spell"||mode==="pause")&&response===0;
}
export function readingOrder(entry,mode){
 return shuffled(readingChoices(entry,mode).length,entry.id+":"+mode);
}
export function normalizeReading(raw,validIds){
 const allowed=new Set(validIds),out={};
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return out;
 for(const [id,mask] of Object.entries(raw))if(allowed.has(id)&&Number.isInteger(mask)&&mask>0&&mask<=7)out[id]=mask;
 return out;
}
export function markReading(progress,id,mode){
 const index=MODES.indexOf(mode);if(index<0)return {progress,earned:false,changed:false};
 const prev=progress[id]||0,next=prev|(1<<index);
 return {progress:next===prev?progress:{...progress,[id]:next},earned:prev!==7&&next===7,changed:next!==prev};
}
export function readingStats(progress){
 return Object.values(progress).reduce((a,m)=>({tasks:a.tasks+MODES.filter((_,i)=>m&(1<<i)).length,words:a.words+(m===7?1:0)}),{tasks:0,words:0});
}
