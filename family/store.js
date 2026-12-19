/* Local learning records. Browser PIN is a convenience gate, not an OS security boundary. */
(function (root) {
  'use strict';
  var KEY = 'arshavin.family.v1';
  var PREFIX = 'arshavin.profile.';
  var MAX_ATTEMPTS = 2000, MAX_EVENTS = 300, MAX_SESSIONS = 100, MAX_NATIVE_RECEIPTS = 4000;
  var AVATARS = ['🦉', '🦊', '🐱', '🐼', '🐸', '🐰'];
  var DEFAULT_POLICY = Object.freeze({ enabled:false, intervalMinutes:10, baseQuestions:3, maxExtraQuestions:12, escalation:'bounded-double', maxGateMinutes:10 });
  var PIN_ITERATIONS = 310000;
  var copy = function (value) { return JSON.parse(JSON.stringify(value)); };
  var text = function (value, max) { return String(value == null ? '' : value).normalize('NFC').slice(0, max); };
  var finite = function (n, fallback) { return Number.isFinite(Number(n)) ? Number(n) : fallback; };
  var integer = function (n, min, max, fallback) { return Math.max(min, Math.min(max, Math.round(finite(n, fallback)))); };
  function empty() { return {version:1, profiles:[], activeId:null, pin:null, authFailures:0, lockedUntil:0, attempts:[], events:[], sessions:[], dropped:{}, nativeReceipts:[]}; }
  function createStore(options) {
    options = options || {};
    var storage = options.storage;
    var crypto = options.crypto || root.crypto;
    var now = options.now || Date.now;
    var state = empty(), storedText = null, issue = '', authUntil = 0, authHash = '', authQueue = Promise.resolve();
    var target = options.eventTarget || root;
    function load() {
      if (!storage) { issue = 'unavailable'; return; }
      try {
        var raw = storage.getItem(KEY);
        if (raw === storedText) return;
        var previousPin = state.pin && state.pin.hash;
        var previousActive = state.activeId;
        if (!raw) state = empty();
        else {
          var next = JSON.parse(raw);
          if (!next || next.version !== 1 || !Array.isArray(next.profiles) || !Array.isArray(next.attempts) || !Array.isArray(next.events) || !Array.isArray(next.sessions)) throw new Error('Unsupported data');
          if (next.profiles.length > 6 || next.attempts.length > MAX_ATTEMPTS || next.events.length > MAX_EVENTS || next.sessions.length > MAX_SESSIONS) throw new Error('Unexpected size');
          if(next.nativeReceipts!==undefined && (!Array.isArray(next.nativeReceipts)||next.nativeReceipts.length>MAX_NATIVE_RECEIPTS||next.nativeReceipts.some(function(r){return !r||typeof r.id!=='string'||typeof r.profileId!=='string'||!/^[A-Za-z0-9_.:-]{1,128}$/.test(r.id)||!/^[A-Za-z0-9_.:-]{1,128}$/.test(r.profileId);}))) throw new Error('Unexpected receipt ledger');
          state = next;
          state.dropped = state.dropped || {};
          state.nativeReceipts = state.nativeReceipts || [];
          state.authFailures = integer(state.authFailures,0,1000,0);
          state.lockedUntil = Math.max(0, finite(state.lockedUntil,0));
          if (!state.profiles.some(function(p){return p.id === state.activeId;})) state.activeId = null;
        }
        storedText = raw;
        if (previousPin !== (state.pin && state.pin.hash) || previousActive !== state.activeId) { authUntil=0; authHash=''; }
        issue = '';
      } catch (_) { issue = 'unreadable'; }
    }
    load();
    function announce(reason) {
      if (target && typeof target.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
        target.dispatchEvent(new root.CustomEvent('arshavin:family-change',{detail:{reason:reason,profileId:state.activeId}}));
      }
    }
    function commit(next, required, reason) {
      if (issue === 'unreadable') {
        if (required) throw new Error('ข้อมูลเดิมอ่านไม่ได้ กรุณาสำรองข้อมูลเครื่องก่อนแก้ไข ไม่มีการเขียนทับข้อมูลเดิม');
        return false;
      }
      var raw = JSON.stringify(next);
      try {
        if (!storage) throw new Error('No storage');
        storage.setItem(KEY,raw);
        storedText=raw; state=next; issue='';
        if(reason) announce(reason);
        return true;
      } catch (_) {
        issue='unavailable';
        if (required) throw new Error('บันทึกในเครื่องไม่ได้ กรุณาอนุญาตพื้นที่จัดเก็บหรือเพิ่มพื้นที่ว่าง');
        state=next;
        if(reason) announce(reason);
        return false;
      }
    }
    function active() { load(); return state.profiles.find(function(p){return p.id===state.activeId;}) || null; }
    function requireAdmin() {
      load();
      if (!state.pin || authUntil <= now() || authHash !== state.pin.hash) throw new Error('กรุณาปลดล็อกด้วย PIN ผู้ปกครองก่อน');
    }
    function validPin(pin) {
      if (typeof pin !== 'string' || !/^[0-9]{6,12}$/.test(pin)) throw new Error('ใช้ PIN ตัวเลข 6–12 หลัก');
    }
    function randomHex(length) {
      if (!crypto || !crypto.getRandomValues) throw new Error('อุปกรณ์นี้ยังไม่รองรับการตั้ง PIN อย่างปลอดภัย กรุณาเปิดผ่าน HTTPS หรือแอป');
      var bytes = new Uint8Array(length); crypto.getRandomValues(bytes);
      return Array.from(bytes).map(function(b){return b.toString(16).padStart(2,'0');}).join('');
    }
    async function hashPin(pin,salt,iterations) {
      if (!crypto || !crypto.subtle) throw new Error('ต้องเปิดผ่าน HTTPS หรือแอปเพื่อใช้ PIN ผู้ปกครอง');
      var key = await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
      var saltBytes=Uint8Array.from(salt.match(/.{2}/g),function(h){return parseInt(h,16);});
      var bits = await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:saltBytes,iterations:iterations},key,256);
      return Array.from(new Uint8Array(bits)).map(function(b){return b.toString(16).padStart(2,'0');}).join('');
    }
    function equal(a,b) { var diff=a.length^b.length; for(var i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0; }
    function profileIds(profileId, allByDefault) {
      var id=profileId === undefined ? (allByDefault ? null : state.activeId) : profileId;
      return id == null ? state.profiles.map(function(p){return p.id;}) : [id];
    }
    function scopedKey(key) { var p=active();return p ? PREFIX+p.id+'.'+String(key) : String(key); }
    function policyFor(p) { return Object.assign({},DEFAULT_POLICY,p && p.policy || {}); }
    function rows(profileId, allByDefault) {
      load(); var ids=profileIds(profileId,allByDefault);
      return state.attempts.filter(function(a){return ids.includes(a.profileId);});
    }
    function csvCell(v) {
      var s=String(v == null ? '' : v).replace(/\u0000/g,'');
      // Excel/Sheets formula protection also covers leading whitespace/control characters.
      if (/^[\s\u0000-\u001f]*[=+\-@]/.test(s)) s="'"+s;
      return '"'+s.replace(/"/g,'""')+'"';
    }
    var api = {
      version:1,
      avatars:AVATARS.slice(),
      defaultPolicy:copy(DEFAULT_POLICY),
      retention:{attempts:MAX_ATTEMPTS,events:MAX_EVENTS,sessions:MAX_SESSIONS},
      status:function(){load();return {persistent:!issue,issue:issue,profileCount:state.profiles.length,retention:copy(api.retention)};},
      profiles:function(){load();return copy(state.profiles);},
      activeProfile:function(){var p=active();return p ? copy(p) : null;},
      scopedKey:scopedKey,
      parentStatus:function(){load();return {configured:!!state.pin,unlocked:!!state.pin && authUntil>now() && authHash===state.pin.hash,expiresAt:authUntil,lockedUntil:state.lockedUntil,failedAttempts:state.authFailures};},
      lockParent:function(){authUntil=0;authHash='';announce('parent-locked');},
      setPin:async function(pin) {
        validPin(pin); load(); var configuring=!state.pin;
        if(!configuring) requireAdmin();
        var salt=randomHex(16);
        var hash=await hashPin(pin,salt,PIN_ITERATIONS);
        load();
        if(configuring && state.pin) throw new Error('มีการตั้ง PIN จากหน้าต่างอื่นแล้ว กรุณาเปิดหน้าใหม่');
        if(!configuring) requireAdmin();
        var next=copy(state);next.pin={salt:salt,hash:hash,iterations:PIN_ITERATIONS,algorithm:'PBKDF2-SHA256'};next.authFailures=0;next.lockedUntil=0;
        commit(next,true,'pin-changed');authUntil=now()+5*60*1000;authHash=hash;
        announce('parent-unlocked');return true;
      },
      authenticate:function(pin) {
        var operation=authQueue.then(async function(){
          load();
          if(!state.pin) return {ok:false,reason:'not-configured',lockedUntil:0};
          if(state.lockedUntil>now()) return {ok:false,reason:'cooldown',lockedUntil:state.lockedUntil};
          validPin(pin);
          var pinState=copy(state.pin);
          var digest=await hashPin(pin,pinState.salt,pinState.iterations);
          load();
          if(!state.pin || state.pin.hash!==pinState.hash) return {ok:false,reason:'changed',lockedUntil:0};
          var next=copy(state);
          if(equal(digest,pinState.hash)){
            next.authFailures=0;next.lockedUntil=0;commit(next,true);
            authUntil=now()+5*60*1000;authHash=pinState.hash;announce('parent-unlocked');
            return {ok:true,expiresAt:authUntil,lockedUntil:0};
          }
          next.authFailures=Math.min(1000,next.authFailures+1);
          if(next.authFailures>=5) next.lockedUntil=now()+Math.min(300000,30000*Math.pow(2,Math.floor((next.authFailures-5)/5)));
          authUntil=0;authHash='';commit(next,true,'pin-incorrect');
          return {ok:false,reason:'incorrect',lockedUntil:next.lockedUntil};
        });
        authQueue=operation.catch(function(){});
        return operation;
      },
      createProfile:function(input) {
        requireAdmin();input=input||{};
        if(state.profiles.length>=6)throw new Error('สร้างได้สูงสุด 6 โปรไฟล์ในเครื่องนี้');
        var nickname=text(input.nickname,24).trim();
        if(!nickname)throw new Error('ใส่ชื่อเล่นสำหรับโปรไฟล์');
        var id='p_'+randomHex(8),next=copy(state);
        var profile={id:id,nickname:nickname,avatar:AVATARS.includes(input.avatar)?input.avatar:AVATARS[0],createdAt:new Date(now()).toISOString(),policy:copy(DEFAULT_POLICY)};
        next.profiles.push(profile);next.activeId=id;commit(next,true,'profile-changed');return copy(profile);
      },
      selectProfile:function(id) {
        requireAdmin();
        if(id!==null && !state.profiles.some(function(p){return p.id===id;}))throw new Error('ไม่พบโปรไฟล์นี้');
        var next=copy(state);next.activeId=id;commit(next,true,'profile-changed');return api.activeProfile();
      },
      updateProfile:function(id,input){
        requireAdmin();var next=copy(state),p=next.profiles.find(function(v){return v.id===id;});
        if(!p)throw new Error('ไม่พบโปรไฟล์นี้');
        var nickname=text(input.nickname,24).trim();if(!nickname)throw new Error('ใส่ชื่อเล่น');
        p.nickname=nickname;if(AVATARS.includes(input.avatar))p.avatar=input.avatar;
        commit(next,true,'profile-updated');return copy(p);
      },
      deleteProfile:function(id) {
        requireAdmin();
        if(!state.profiles.some(function(p){return p.id===id;}))throw new Error('ไม่พบโปรไฟล์นี้');
        var prefix=PREFIX+id+'.',keys=[];
        try { for(var i=0;i<storage.length;i++){var key=storage.key(i);if(key && key.startsWith(prefix))keys.push(key);}keys.forEach(function(key){storage.removeItem(key);}); }
        catch(_){throw new Error('ลบข้อมูลเกมได้ไม่ครบ กรุณาตรวจพื้นที่จัดเก็บแล้วลองอีกครั้ง');}
        var next=copy(state);next.profiles=next.profiles.filter(function(p){return p.id!==id;});
        if(next.activeId===id)next.activeId=null;
        next.attempts=next.attempts.filter(function(a){return a.profileId!==id;});
        next.events=next.events.filter(function(a){return a.profileId!==id;});
        next.sessions=next.sessions.filter(function(a){return a.profileId!==id;});
        next.nativeReceipts=next.nativeReceipts.filter(function(r){return r.profileId!==id;});
        delete next.dropped[id];commit(next,true,'profile-deleted');return true;
      },
      getPolicy:function(){return policyFor(active());},
      setPolicy:function(policy) {
        requireAdmin();var next=copy(state),p=next.profiles.find(function(v){return v.id===next.activeId;});
        if(!p)throw new Error('เลือกโปรไฟล์ก่อนตั้งเวลา');
        policy=policy||{};
        var clean={enabled:policy.enabled===true,intervalMinutes:integer(policy.intervalMinutes,1,120,10),baseQuestions:integer(policy.baseQuestions,1,5,3),maxExtraQuestions:integer(policy.maxExtraQuestions,0,12,12),escalation:'bounded-double',maxGateMinutes:integer(policy.maxGateMinutes,1,15,10)};
        p.policy=clean;commit(next,true,'policy-changed');return copy(clean);
      },
      recordAttempt:function(input) {
        load();input=input||{};var profileId=input.profileId||state.activeId;
        if(!state.profiles.some(function(p){return p.id===profileId;}))return {saved:false,reason:'no-profile'};
        if(typeof input.isCorrect!=='boolean' || !input.questionId)return {saved:false,reason:'invalid-attempt'};
        var id=text(input.id||'a_'+randomHex(12),128);
        if(state.attempts.some(function(a){return a.id===id;}))return {saved:!issue,duplicate:true,id:id,reason:issue?'storage-unavailable':''};
        var sessionId=text(input.sessionId,100),questionId=text(input.questionId,160),source=text(input.source||'lesson',48);
        var prior=state.attempts.filter(function(a){return a.profileId===profileId && a.sessionId===sessionId && a.questionId===questionId && a.source===source;}).length;
        var attempt={id:id,profileId:profileId,questionId:questionId,prompt:text(input.prompt,400),given:text(input.given,300),correctAnswer:text(input.correctAnswer,300),isCorrect:input.isCorrect,skill:text(input.skill||'general',80),language:['th','en','mixed'].includes(input.language)?input.language:'mixed',durationMs:integer(input.durationMs,0,3600000,0),timingScope:input.timingScope==='whole-form'?'whole-form':'answer',hints:integer(input.hints,0,999,0),assisted:input.assisted===true || Number(input.hints)>0,source:source,sessionId:sessionId,attemptNumber:integer(input.attemptNumber,1,10000,prior+1),timestamp:new Date(now()).toISOString()};
        var next=copy(state);next.attempts.push(attempt);
        while(next.attempts.length>MAX_ATTEMPTS){var old=next.attempts.shift();next.dropped[old.profileId]=(next.dropped[old.profileId]||0)+1;}
        var saved=commit(next,false,'attempt');
        return {saved:saved,id:id,reason:saved?'':'storage-unavailable'};
      },
      importNativeReceipt:function(input) {
        load();input=input||{};
        var validId=function(v){return typeof v==='string' && /^[A-Za-z0-9_.:-]{1,128}$/.test(v);};
        var nativeTiming=input.timingScope==null?'answer':input.timingScope;
        if(!['answer','native-observed-active-attempt'].includes(nativeTiming))return {saved:false,reason:'invalid-receipt'};
        if(!validId(input.id)||!validId(input.profileId)||!validId(input.questionId)||!validId(input.roundId)||!validId(input.sessionId)||typeof input.isCorrect!=='boolean'||typeof input.prompt!=='string'||typeof input.given!=='string'||typeof input.correctAnswer!=='string'||!Number.isFinite(Date.parse(input.createdAt))) return {saved:false,reason:'invalid-receipt'};
        if(!state.profiles.some(function(p){return p.id===input.profileId;}))return {saved:false,id:input.id,reason:'no-profile'};
        var previous=state.nativeReceipts.find(function(r){return r.id===input.id;});
        var retained=state.attempts.find(function(a){return a.id===input.id;});
        if(previous){
          if(previous.profileId!==input.profileId)return {saved:false,id:input.id,reason:'receipt-conflict'};
          if(!retained)return {saved:false,id:input.id,duplicate:true,reason:'retained-history-evicted'};
          if(retained.profileId!==input.profileId||retained.source!=='device-learning'||retained.questionId!==input.questionId||retained.given!==text(input.given,300)||retained.correctAnswer!==text(input.correctAnswer,300)||retained.isCorrect!==input.isCorrect||retained.roundId!==input.roundId) return {saved:false,id:input.id,reason:'receipt-conflict'};
          var durable=!issue || commit(copy(state),false);
          return {saved:durable,id:input.id,duplicate:true,reason:durable?'':'storage-unavailable'};
        }
        if(retained)return {saved:false,id:input.id,reason:'receipt-conflict'};
        var attempt={id:input.id,profileId:input.profileId,questionId:text(input.questionId,160),prompt:text(input.prompt,400),given:text(input.given,300),correctAnswer:text(input.correctAnswer,300),isCorrect:input.isCorrect,skill:text(input.skill||'general',80),language:['th','en','mixed'].includes(input.language)?input.language:'mixed',durationMs:integer(input.durationMs,0,3600000,0),timingScope:nativeTiming,hints:integer(input.hints,0,999,0),assisted:input.assisted===true||Number(input.hints)>0,source:'device-learning',sessionId:text(input.sessionId,100),roundId:input.roundId,attemptNumber:integer(input.attemptNumber,1,10000,1),timestamp:new Date(input.createdAt).toISOString()};
        var next=copy(state);next.attempts.push(attempt);next.nativeReceipts.push({id:input.id,profileId:input.profileId});
        next.nativeReceipts=next.nativeReceipts.slice(-MAX_NATIVE_RECEIPTS);
        while(next.attempts.length>MAX_ATTEMPTS){var old=next.attempts.shift();next.dropped[old.profileId]=(next.dropped[old.profileId]||0)+1;}
        var saved=commit(next,false,'native-attempt');
        return {saved:saved,id:input.id,reason:saved?'':'storage-unavailable'};
      },
      nativeReceiptStatus:function(id){
        load();
        var receipt=state.nativeReceipts.find(function(r){return r.id===id;});
        var exists=receipt && state.profiles.some(function(p){return p.id===receipt.profileId;}) && state.attempts.some(function(a){return a.id===id && a.profileId===receipt.profileId && a.source==='device-learning';});
        return {saved:!issue&&!!exists,duplicate:!!receipt,retained:!!exists};
      },
      recordEvent:function(input) {
        load();input=input||{};var profileId=input.profileId||state.activeId;
        if(!state.profiles.some(function(p){return p.id===profileId;}))return {saved:false,reason:'no-profile'};
        var id=text(input.id||'e_'+randomHex(12),128);if(state.events.some(function(e){return e.id===id;}))return {saved:!issue,duplicate:true,id:id,reason:issue?'storage-unavailable':''};
        var inputMeta=input.meta && typeof input.meta==='object'?input.meta:input,meta={};
        ['roundId','reason','key'].forEach(function(key){if(typeof inputMeta[key]==='string')meta[key]=text(inputMeta[key],key==='key'?160:80);});
        ['completed','total','errors','extra','elapsedMs'].forEach(function(key){if(Number.isFinite(Number(inputMeta[key])) && inputMeta[key]!=null)meta[key]=integer(inputMeta[key],0,key==='elapsedMs'?86400000:key==='extra'?12:key==='errors'?1000:17,0);});
        ['preview','assisted'].forEach(function(key){if(typeof inputMeta[key]==='boolean')meta[key]=inputMeta[key];});
        var next=copy(state);next.events.push({id:id,profileId:profileId,type:text(input.type||input.kind||'activity',64),source:text(input.source||'app',48),detail:text(input.detail,400),value:finite(input.value,0),meta:meta,timestamp:new Date(now()).toISOString()});
        next.events=next.events.slice(-MAX_EVENTS);return {saved:commit(next,false,'event'),id:id};
      },
      recordUsage:function(ms,input) {
        load();input=input||{};var profileId=input.profileId||state.activeId;
        if(!state.profiles.some(function(p){return p.id===profileId;}))return false;
        ms=integer(ms,0,60000,0);if(!ms)return false;
        var next=copy(state),date=new Date(now()).toISOString().slice(0,10),sessionId=text(input.sessionId||date,100),source=text(input.source||'app',48);
        var session=next.sessions.find(function(s){return s.profileId===profileId && s.sessionId===sessionId && s.source===source;});
        if(!session){session={profileId:profileId,sessionId:sessionId,source:source,startedAt:new Date(now()).toISOString(),lastAt:new Date(now()).toISOString(),activeMs:0};next.sessions.push(session);}
        session.activeMs+=ms;session.lastAt=new Date(now()).toISOString();next.sessions=next.sessions.slice(-MAX_SESSIONS);
        return commit(next,false,'usage');
      },
      history:function(filter) {
        filter=filter||{};var list=rows(filter.profileId,false);
        if(filter.source)list=list.filter(function(a){return a.source===filter.source;});
        if(filter.result==='correct')list=list.filter(function(a){return a.isCorrect;});
        if(filter.result==='incorrect')list=list.filter(function(a){return !a.isCorrect;});
        return copy(list.slice().reverse().slice(0,integer(filter.limit,1,MAX_ATTEMPTS,MAX_ATTEMPTS)));
      },
      events:function(profileId){load();var ids=profileIds(profileId,false);return copy(state.events.filter(function(e){return ids.includes(e.profileId);}).slice().reverse());},
      stats:function(profileId) {
        var list=rows(profileId,false),ids=profileIds(profileId,false),bySkill=Object.create(null),questions=Object.create(null);
        list.forEach(function(a){
          if(!bySkill[a.skill])bySkill[a.skill]={skill:a.skill,attempts:0,correct:0,assisted:0};
          var s=bySkill[a.skill];s.attempts++;s.correct+=Number(a.isCorrect);s.assisted+=Number(a.assisted);
          var key=a.source+'|'+a.questionId;
          if(!questions[key])questions[key]={questionId:a.questionId,source:a.source,prompt:a.prompt,skill:a.skill,attempts:0,correct:0,incorrect:0,lastCorrect:false,lastAt:''};
          var q=questions[key];q.attempts++;q.correct+=Number(a.isCorrect);q.incorrect+=Number(!a.isCorrect);q.lastCorrect=a.isCorrect;q.lastAt=a.timestamp;
        });
        var correct=list.filter(function(a){return a.isCorrect;}).length,assisted=list.filter(function(a){return a.assisted;}).length;
        return {scope:'retained-history',attempts:list.length,correct:correct,incorrect:list.length-correct,accuracy:list.length?Math.round(correct*1000/list.length)/10:null,firstTryCorrect:list.filter(function(a){return a.isCorrect && a.attemptNumber===1 && !a.assisted;}).length,assisted:assisted,independent:list.length-assisted,uniqueQuestions:Object.keys(questions).length,totalActiveMs:state.sessions.filter(function(s){return ids.includes(s.profileId);}).reduce(function(n,s){return n+s.activeMs;},0),retainedDropped:ids.reduce(function(n,id){return n+(state.dropped[id]||0);},0),bySkill:Object.values(bySkill),questions:Object.values(questions).sort(function(a,b){return b.incorrect-a.incorrect || b.lastAt.localeCompare(a.lastAt);})};
      },
      exportData:function(profileId) {
        requireAdmin();var ids=profileIds(profileId,true);
        return {schema:'arshavin.family.export.v1',exportedAt:new Date(now()).toISOString(),scope:'retained-history',retention:copy(api.retention),profiles:copy(state.profiles.filter(function(p){return ids.includes(p.id);})),attempts:copy(state.attempts.filter(function(a){return ids.includes(a.profileId);})),events:copy(state.events.filter(function(a){return ids.includes(a.profileId);})),sessions:copy(state.sessions.filter(function(a){return ids.includes(a.profileId);})),droppedAttempts:copy(Object.fromEntries(ids.map(function(id){return [id,state.dropped[id]||0];})))};
      },
      exportCSV:function(profileId) {
        var data=api.exportData(profileId),names={};data.profiles.forEach(function(p){names[p.id]=p.nickname;});
        var header=['timestamp','profileId','nickname','source','questionId','skill','language','prompt','given','correctAnswer','isCorrect','attemptNumber','assisted','hints','durationMs','timingScope','sessionId','roundId'];
        return [header.map(csvCell).join(',')].concat(data.attempts.map(function(a){return header.map(function(key){return csvCell(key==='nickname'?names[a.profileId]:a[key]);}).join(',');})).join('\r\n');
      }
    };
    if(target && typeof target.addEventListener==='function')target.addEventListener('storage',function(event){if(event.key===KEY){load();announce('external-change');}});
    return api;
  }
  root.ArshavinFamilyFactory=createStore;
  try { root.ArshavinFamily=createStore({storage:root.localStorage}); }
  catch(_) { root.ArshavinFamily=createStore({storage:null}); }
})(typeof window !== 'undefined' ? window : globalThis);
