import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import vm from 'node:vm';
import {buildDeviceGateBank,serializeDeviceGateBank} from '../tools/build-device-gate-bank.mjs';
const storeSource=await readFile(new URL('../family/store.js',import.meta.url),'utf8');
const nativeSource=await readFile(new URL('../family/native.js',import.meta.url),'utf8');
const KEY='arshavin.family.v1',ORIGIN='https://appassets.androidplatform.net';
class MemoryStorage{
  map=new Map();fail=false;
  get length(){return this.map.size;}
  key(i){return [...this.map.keys()][i]??null;}
  getItem(k){return this.map.get(k)??null;}
  setItem(k,v){if(this.fail)throw new Error('Quota');this.map.set(k,String(v));}
  removeItem(k){this.map.delete(k);}
}
function environment(storage=new MemoryStorage(),origin=ORIGIN){
  const context={crypto:webcrypto,TextEncoder,Uint8Array,Date,JSON,setTimeout,clearTimeout,location:{origin},localStorage:storage};
  context.window=context;vm.createContext(context);vm.runInContext(storeSource,context);vm.runInContext(nativeSource,context);
  return {context,store:context.ArshavinFamily,storage,client:context.ArshavinNativeClient};
}
async function family(){
  const env=environment();await env.store.setPin('248623');
  env.profile=env.store.createProfile({nickname:'เจ้าของเวลา',avatar:'🦉'});return env;
}
function receipt(profile,id='native-1'){
  return {id,profileId:profile.id,questionId:'HB-01-t3',prompt:'เมื่อใดควรพัก?',given:'เมื่อเหนื่อย',correctAnswer:'เมื่อเหนื่อย',isCorrect:true,skill:'human-body',language:'mixed',assisted:false,hints:0,attemptNumber:1,durationMs:4123,timingScope:'native-observed-active-attempt',sessionId:'native-round-1',roundId:'round-1',createdAt:'2026-12-19T20:15:10Z'};
}
function installJournal(env,initial,options={}){
  let pending=structuredClone(initial);const calls=[];
  env.context.ArshavinNative={
    postMessage(raw){
      const req=JSON.parse(raw);calls.push(req);
      queueMicrotask(()=>{
        let data,error;
        if(req.type==='deviceLearningJournal')data={receipts:pending.slice(0,req.payload.limit),dropped:options.dropped||0};
        else if(req.type==='acknowledgeDeviceLearningJournal'){
          if(options.ackError)error='ACK failed';
          else {pending=pending.filter(r=>!req.payload.ids.includes(r.id));data={acknowledged:req.payload.ids.length};}
        }else if(req.type==='getCapabilities')data={bridgeVersion:2};
        else data={accepted:req.type};
        env.context.ArshavinNative.onmessage({data:JSON.stringify({id:req.id,ok:!error,data,error})});
      });
    }
  };
  return {calls,get pending(){return pending;}};
}
test('native JSON bank exactly projects all 104 checked-in questions / 52 lessons',async()=>{
  const bank=await buildDeviceGateBank();
  const disk=await readFile(new URL('../family/device-gate-questions.json',import.meta.url),'utf8');
  assert.equal(disk.replace(/\r\n/g,'\n'),serializeDeviceGateBank(bank));
  assert.equal(bank.questions.length,104);assert.equal(new Set(bank.questions.map(q=>q.lessonId)).size,52);
  assert.ok(bank.questions.every(q=>q.choices[q.correctIndex]&&q.hint&&q.explanation));
});
test('receipt imports preserve actual native time, round, profile and no duplicate after reload',async()=>{
  const env=await family(),r=receipt(env.profile);
  assert.equal(env.store.importNativeReceipt(r).saved,true);
  assert.equal(env.store.history()[0].timestamp,'2026-12-19T20:15:10.000Z');
  assert.equal(env.store.history()[0].source,'device-learning');
  assert.equal(env.store.history()[0].roundId,'round-1');
  assert.equal(env.store.history()[0].timingScope,'native-observed-active-attempt');
  assert.equal(env.store.exportData().attempts[0].timingScope,'native-observed-active-attempt');
  assert.match(env.store.exportCSV(),/"native-observed-active-attempt"/);
  const loaded=environment(env.storage);
  assert.equal(loaded.store.importNativeReceipt(r).duplicate,true);
  assert.equal(loaded.store.stats().attempts,1);
  assert.equal(loaded.store.nativeReceiptStatus(r.id).saved,true);
});
test('native receipt refuses missing profile, invalid record and conflicting IDs',async()=>{
  const env=await family(),r=receipt(env.profile);
  assert.equal(env.store.importNativeReceipt({...r,profileId:'deleted-profile'}).reason,'no-profile');
  assert.equal(env.store.importNativeReceipt({...r,createdAt:'not-a-date'}).reason,'invalid-receipt');
  assert.equal(env.store.importNativeReceipt({...r,id:'<unsafe>'}).reason,'invalid-receipt');
  assert.equal(env.store.importNativeReceipt({...r,timingScope:'unverified-wall-clock'}).reason,'invalid-receipt');
  assert.equal(env.store.importNativeReceipt({...r,timingScope:'whole-form'}).reason,'invalid-receipt');
  env.store.importNativeReceipt(r);
  assert.equal(env.store.importNativeReceipt({...r,isCorrect:false}).reason,'receipt-conflict');
  assert.equal(env.store.stats().attempts,1);
});
test('storage quota does not ACK and a later durable retry succeeds without duplication',async()=>{
  const env=await family(),r=receipt(env.profile),bridge=installJournal(env,[r]);
  env.storage.fail=true;
  const first=await env.client.syncLearningJournal(env.store);
  assert.equal(first.blocked.length,1);assert.equal(bridge.pending.length,1);
  assert.equal(bridge.calls.some(c=>c.type==='acknowledgeDeviceLearningJournal'),false);
  env.storage.fail=false;
  const next=await env.client.syncLearningJournal(env.store);
  assert.equal(next.duplicates,1);assert.equal(bridge.pending.length,0);
  assert.equal(environment(env.storage).store.stats().attempts,1);
});
test('native ACK failure leaves source journal; reload retries after durable dedupe',async()=>{
  const env=await family(),r=receipt(env.profile),firstBridge=installJournal(env,[r],{ackError:true});
  await assert.rejects(env.client.syncLearningJournal(env.store),/ACK failed/);
  assert.equal(env.store.stats().attempts,1);assert.equal(firstBridge.pending.length,1);
  const next=environment(env.storage),secondBridge=installJournal(next,firstBridge.pending);
  const result=await next.client.syncLearningJournal(next.store);
  assert.equal(result.duplicates,1);assert.equal(result.imported,0);assert.equal(secondBridge.pending.length,0);
  assert.equal(next.store.stats().attempts,1);
});
test('unknown profiles remain unacknowledged while valid receipts import under frozen owner',async()=>{
  const env=await family(),second=env.store.createProfile({nickname:'คนที่สอง'});
  const r=receipt(env.profile),orphan={...r,id:'orphan',profileId:'missing-profile'};
  const bridge=installJournal(env,[orphan,r],{dropped:7});
  const result=await env.client.syncLearningJournal(env.store);
  assert.equal(result.imported,1);assert.equal(result.blocked[0].reason,'no-profile');assert.equal(result.dropped,7);
  assert.equal(bridge.pending[0].id,'orphan');assert.equal(bridge.pending.length,1);
  assert.equal(env.store.stats(env.profile.id).attempts,1);assert.equal(env.store.stats(second.id).attempts,0);
});
test('receipt ledger prevents re-adding evicted rows and refuses ACK when history no longer retained',async()=>{
  const env=await family(),r=receipt(env.profile);
  env.store.importNativeReceipt(r);
  const data=JSON.parse(env.storage.getItem(KEY));
  data.attempts=[];env.storage.setItem(KEY,JSON.stringify(data));
  const result=env.store.importNativeReceipt(r);
  assert.equal(result.saved,false);assert.equal(result.reason,'retained-history-evicted');
  assert.equal(env.store.nativeReceiptStatus(r.id).saved,false);
  const bridge=installJournal(env,[r]);await env.client.syncLearningJournal(env.store);
  assert.equal(bridge.pending.length,1);assert.equal(env.store.stats().attempts,0);
});
test('corrupt local history leaves native source intact',async()=>{
  const env=await family(),r=receipt(env.profile);
  env.storage.setItem(KEY,'{broken');
  const bridge=installJournal(env,[r]);const result=await env.client.syncLearningJournal(env.store);
  assert.equal(result.blocked.length,1);assert.equal(bridge.pending.length,1);
  assert.equal(env.storage.getItem(KEY),'{broken');
});
test('malformed receipt ledger is treated as unreadable without crashing or overwriting',async()=>{
  const env=await family(),r=receipt(env.profile),data=JSON.parse(env.storage.getItem(KEY));
  data.nativeReceipts=[null];const broken=JSON.stringify(data);env.storage.setItem(KEY,broken);
  const bridge=installJournal(env,[r]);const result=await env.client.syncLearningJournal(env.store);
  assert.equal(result.blocked.length,1);assert.equal(bridge.pending.length,1);
  assert.equal(env.storage.getItem(KEY),broken);
});
test('deleting a profile leaves its unmatched pending native receipt unacknowledged',async()=>{
  const env=await family(),r=receipt(env.profile);
  env.store.importNativeReceipt(r);env.store.deleteProfile(env.profile.id);
  const bridge=installJournal(env,[r]);const result=await env.client.syncLearningJournal(env.store);
  assert.equal(result.blocked[0].reason,'no-profile');assert.equal(bridge.pending.length,1);
});
test('native batch import handles multiple pages with ACK only after durable records',async()=>{
  const env=await family(),items=Array.from({length:205},(_,i)=>receipt(env.profile,'record-'+i));
  const bridge=installJournal(env,items);
  const result=await env.client.syncLearningJournal(env.store);
  assert.equal(result.imported,205);assert.equal(bridge.pending.length,0);
  assert.equal(env.store.stats().attempts,205);
  assert.equal(bridge.calls.filter(c=>c.type==='acknowledgeDeviceLearningJournal').length,2);
});
test('ordinary website cannot use managed bridge even when a forged JS object is present',async()=>{
  const env=environment(new MemoryStorage(),'https://example.test');
  const bridge=installJournal(env,[]);
  assert.equal(env.client.available(),false);
  await assert.rejects(env.client.request('configureDeviceLearning',{enabled:true}),/Android/);
  const result=await env.client.syncLearningJournal(env.store);
  assert.equal(result.supported,false);assert.equal(bridge.calls.length,0);
});
test('bridge allows only listed managed commands and correlates replies',async()=>{
  const env=await family();installJournal(env,[]);
  for(const type of ['deviceGateState','deviceGateAnswer','deviceGateHint','deviceGateFinish','deviceGateParent','deviceLearningStatus','configureDeviceLearning'])
    assert.equal((await env.client.request(type)).accepted,type);
  await assert.rejects(env.client.request('clearDeviceOwner'),/Unsupported/);
});
