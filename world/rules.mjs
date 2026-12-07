// Pure deterministic rules shared by player UI, QA and optional offline agent.
function fresh(q){return {mode:q.mode,picks:[],assign:Array(q.items?.length||0).fill(-1),value:null,moves:0}}

function within(n,len){return Number.isInteger(n)&&n>=0&&n<len}

function transition(q,s,a){
 if(!a||typeof a!=="object")return s;
 if(a.type==="reset")return fresh(q);
 let t={...s,picks:[...s.picks],assign:[...s.assign]};
 if(q.mode==="order"&&a.type==="choose"&&within(a.index,q.steps.length)&&!t.picks.includes(a.index))t.picks.push(a.index);
 else if(q.mode==="order"&&a.type==="undo"&&t.picks.length)t.picks.pop();
 else if(q.mode==="sort"&&a.type==="assign"&&within(a.index,q.items.length)&&within(a.bin,q.bins.length))t.assign[a.index]=a.bin;
 else if(q.mode==="plan"&&a.type==="choose"&&within(a.index,q.actions.length)){t.picks=t.picks.includes(a.index)?t.picks.filter(i=>i!==a.index):[...t.picks,a.index]}
 else if(q.mode==="tune"&&a.type==="choose"&&within(a.index,q.values.length))t.value=a.index;
 else return s;
 t.moves++;return t;
}

function evaluate(q,s){
 if(q.mode==="order"){let matches=0;while(matches<s.picks.length&&s.picks[matches]===matches)matches++;return {done:matches===q.steps.length&&s.picks.length===q.steps.length,match:matches,total:q.steps.length,filled:s.picks.length}}
 if(q.mode==="sort"){let match=q.items.filter((item,i)=>s.assign[i]===item.bin).length;return {done:match===q.items.length,match,total:q.items.length,filled:s.assign.filter(x=>x>=0).length}}
 if(q.mode==="plan"){let cost=0,values=q.target.map(()=>0);for(const i of s.picks){const a=q.actions[i];if(!a)continue;cost+=a.cost;a.delta.forEach((n,j)=>values[j]+=n)}return {done:cost<=q.budget&&values.every((v,i)=>v>=q.target[i]),cost,remaining:q.budget-cost,values,target:q.target}}
 if(q.mode==="tune"){let v=s.value===null?null:q.values[s.value]?.value;return {done:v!==null&&v!==undefined&&v>=q.range[0]&&v<=q.range[1],value:v,range:q.range}}
 return {done:false};
}

function shuffled(n,seed){let out=Array.from({length:n},(_,i)=>i);let z=Array.from(String(seed)).reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0,2166136261);for(let i=n-1;i>0;i--){z=(Math.imul(z,1664525)+1013904223)>>>0;let j=z%(i+1);[out[i],out[j]]=[out[j],out[i]]}if(n>1&&out.every((v,i)=>v===i))[out[0],out[1]]=[out[1],out[0]];return out}

function solve(q){let s=fresh(q);if(q.mode==="order")for(let i=0;i<q.steps.length;i++)s=transition(q,s,{type:"choose",index:i});if(q.mode==="sort")q.items.forEach((x,i)=>{s=transition(q,s,{type:"assign",index:i,bin:x.bin})});if(q.mode==="tune"){const i=q.values.findIndex(x=>x.value>=q.range[0]&&x.value<=q.range[1]);s=transition(q,s,{type:"choose",index:i})}if(q.mode==="plan"){for(let mask=0;mask<2**q.actions.length;mask++){let t=fresh(q);q.actions.forEach((_,i)=>{if(mask>>i&1)t=transition(q,t,{type:"choose",index:i})});if(evaluate(q,t).done){s=t;break}}}return s}
export { fresh, transition, evaluate, shuffled, solve };
