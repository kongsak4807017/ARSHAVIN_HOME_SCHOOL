#!/usr/bin/env node
// Deterministic native JSON projection of the checked-in lesson question bank.
// Default output is JSON on stdout; --check verifies the checked-in projection.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function buildDeviceGateBank(root=ROOT) {
  const source = await readFile(path.join(root,'wordcraft/combat-content.js'),'utf8');
  const sandbox={}; vm.createContext(sandbox); vm.runInContext(source,sandbox,{timeout:2000});
  const content=sandbox.WordcraftCombatContent;
  if(!content || content.questions.length!==104 || content.lessons.length!==52) throw new Error('Expected 104 questions across 52 lessons');
  const lessons=new Set(content.lessons.map(q=>q.id)), ids=new Set(), coverage=new Map();
  const questions=content.questions.map(q=>{
    if(typeof q.id!=='string'||!q.id||ids.has(q.id)||!lessons.has(q.lessonId)) throw new Error('Invalid question identity');
    ids.add(q.id); coverage.set(q.lessonId,(coverage.get(q.lessonId)||0)+1);
    for(const key of ['subject','prompt','hint','explanation']) if(typeof q[key]!=='string'||!q[key].trim()) throw new Error('Missing '+key+' in '+q.id);
    if(!Array.isArray(q.choices)||q.choices.length<2||q.choices.length>6||q.choices.some(v=>typeof v!=='string'||!v.trim())||!Number.isInteger(q.correctIndex)||q.correctIndex<0||q.correctIndex>=q.choices.length) throw new Error('Invalid choices in '+q.id);
    return {id:q.id,lessonId:q.lessonId,subject:q.subject,prompt:q.prompt,choices:Array.from(q.choices),correctIndex:q.correctIndex,hint:q.hint,explanation:q.explanation};
  }).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  if(coverage.size!==52||[...coverage.values()].some(n=>n!==2)) throw new Error('Every lesson must contribute two questions');
  return {schemaVersion:1,source:'wordcraft/combat-content.js',sourceSha256:createHash('sha256').update(source.replace(/\r\n/g,'\n')).digest('hex'),questions};
}
export const serializeDeviceGateBank=bank=>JSON.stringify(bank,null,2)+'\n';
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const bank=await buildDeviceGateBank();
  if(process.argv.includes('--check')){
    const actual=await readFile(path.join(ROOT,'family/device-gate-questions.json'),'utf8');
    if(actual.replace(/\r\n/g,'\n')!==serializeDeviceGateBank(bank)) throw new Error('Native question bank differs from the canonical 104-question source');
    console.log('PASS native learning bank: 104 questions / 52 lessons, exact deterministic projection');
  }else if(process.argv.includes('--part')){
    const part=Number(process.argv[process.argv.indexOf('--part')+1]);
    if(!Number.isInteger(part)||part<0||part>3)throw new Error('Part must be 0–3');
    console.log(JSON.stringify({...bank,questions:bank.questions.slice(part*26,(part+1)*26)}));
  }else console.log(JSON.stringify(bank,null,2));
}
