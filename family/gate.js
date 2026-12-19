/* Foreground in-app timer, finite review quests and parent escape. */
(function (root) {
  'use strict';
  const F = root.ArshavinFamily, R = root.ArshavinGateRules;
  if (!F || !R) return;
  const profile = F.activeProfile();
  if (!profile) { root.ArshavinGate = Object.freeze({ isBlocking:()=>false }); return; }
  const bank = (root.WordcraftCombatContent?.questions || []).filter(q =>
    q && typeof q.id==='string' && typeof q.prompt==='string' && Array.isArray(q.choices) &&
    q.choices.length >= 2 && Number.isInteger(q.correctIndex) && q.correctIndex>=0 && q.correctIndex<q.choices.length
  );
  const storage = root.ArshavinLearnerStorage || root.localStorage;
  const KEY='arshavin.learning-timer.v1';
  const source=root.location.pathname.includes('/wordcraft/')?'wordcraft':root.location.pathname.includes('/world/')?'world':'lesson';
  const sessionId=root.ArshavinLearning?.sessionId || 'timer-'+Date.now();
  let state;
  try { state=R.normalize(JSON.parse(storage.getItem(KEY)||'null'),bank); } catch (_) { state=R.fresh(); }
  let dialog=null, body=null, lastFocus=null, awaitingNext=false, conflicted=false, parentOpen=false;
  let last=performance.now(), nativeActive=true, usageBatch=0, persistTicks=0, helpNotified=false, questionTicket=null;
  let clockOwner=!document.hidden&&document.hasFocus();
  let managedDeviceMode=root.__ARSHAVIN_DEVICE_LEARNING_ENABLED__===true;
  const docBase = new URL('./', document.currentScript?.src || new URL('../family/gate.js',root.location.href));
  function log(type, detail={}) {
    try { F.recordEvent({type,source,sessionId,meta:detail,...detail,profileId:profile.id}); } catch (_) {}
  }
  function save() { if(!clockOwner)return;try { storage.setItem(KEY,JSON.stringify(state)); } catch (_) { storageWarning(); } }
  let warningShown=false;
  function storageWarning() {
    if (warningShown) return; warningShown=true;
    log('timer-storage-unavailable');
    if (dialog?.open) setStatus('บันทึกในเครื่องไม่ได้ รอบนี้ยังฝึกต่อได้ ผู้ปกครองช่วยออกได้เสมอ');
  }
  function flushUsage() {
    if (!usageBatch) return;
    try { F.recordUsage(Math.round(usageBatch),{source,sessionId,profileId:profile.id}); usageBatch=0; } catch (_) {}
  }
  function announceGate() { root.dispatchEvent(new CustomEvent('arshavin-gate',{detail:{blocked:isBlocking()}})); }
  function isBlocking() { return conflicted || (!managedDeviceMode && !!state.round); }
  function cue(kind,text) {
    root.dispatchEvent(new CustomEvent('arshavin-gate-audio',{detail:{kind,text}}));
    if (kind!=='read' || root.WordcraftGame || !root.speechSynthesis) return;
    const voice=root.speechSynthesis.getVoices().find(v=>v.localService&&/^th(?:[-_]|$)/i.test(v.lang));
    if (!voice) { setStatus('ยังไม่มีเสียงไทยในเครื่อง อ่านข้อความหรือชวนผู้ใหญ่ช่วยได้'); return; }
    const utterance=new SpeechSynthesisUtterance(text); utterance.voice=voice; utterance.lang=voice.lang; utterance.rate=.8;
    root.speechSynthesis.cancel(); root.speechSynthesis.speak(utterance);
  }
  function element(tag,text,className) {
    const el=document.createElement(tag);
    if(text!=null)el.textContent=text;
    if(className)el.className=className;
    return el;
  }
  function button(text,fn,className) {
    const b=element('button',text,className); b.type='button'; b.addEventListener('click',fn); return b;
  }
  function ensureDialog() {
    if(dialog)return;
    dialog=element('dialog',null,'family-gate');dialog.id='family-learning-gate';
    dialog.setAttribute('aria-labelledby','family-gate-title');
    const header=element('header'),heading=element('div');
    heading.append(element('small','ARSHAVIN · LEARNING QUEST'));
    const title=element('h2','ภารกิจเปิดประตูผจญภัย');title.id='family-gate-title';heading.append(title);
    header.append(heading,button('ผู้ปกครอง / พัก',showParent,'gate-parent'));
    body=element('div',null,'gate-body');body.id='family-gate-body';
    const footer=element('footer');footer.id='family-gate-footer';
    dialog.append(header,body,footer);document.body.append(dialog);
    dialog.addEventListener('cancel',e=>{e.preventDefault();showParent();});
    // In-app gameplay hotkeys cannot fire behind the native modal.
    dialog.addEventListener('keydown',e=>e.stopPropagation());
    dialog.addEventListener('close',()=>{if(isBlocking())queueMicrotask(()=>{if(!dialog.open)dialog.showModal();});});
  }
  function footer(){return document.getElementById('family-gate-footer');}
  function setStatus(text,correct) {
    let node=document.getElementById('family-gate-status');
    if(!node){node=element('p',null,'gate-status');node.id='family-gate-status';node.setAttribute('role','status');node.setAttribute('aria-live','polite');body?.append(node);}
    node.textContent=text;
    if(typeof correct==='boolean')node.dataset.correct=String(correct);else delete node.dataset.correct;
  }
  function show() {
    if(managedDeviceMode&&!conflicted)return;
    ensureDialog();if(!dialog.open){lastFocus=document.activeElement;dialog.showModal();}
    parentOpen=false;render();announceGate();
    dialog.querySelector('.gate-options button,.gate-next,.gate-parent')?.focus({preventScroll:true});
  }
  function render() {
    if(conflicted)return showConflict();
    if(parentOpen)return;
    const round=state.round;
    if(!round)return;
    ensureDialog();body.replaceChildren();footer().replaceChildren();
    body.dataset.question='true';awaitingNext=false;
    const next=R.current(state,bank);
    const progress=element('div',null,'gate-progress');
    const meter=element('progress');meter.max=round.queue.length;meter.value=round.cursor;
    meter.setAttribute('aria-label','ข้อที่ทำสำเร็จ');
    progress.append(element('strong','ผ่าน '+round.cursor+' / '+round.queue.length+' ข้อ'),meter);
    body.append(progress);
    if(!next){showComplete();return;}
    const {question,item}=next;
    const scene=element('div',null,'gate-scene');scene.setAttribute('aria-hidden','true');
    scene.append(element('span','🦉','gate-hero'),element('span','✦'),element('span','🚪'));body.append(scene);
    const prompt=element('h3',question.prompt,'gate-prompt');prompt.id='family-gate-question';body.append(prompt);
    const options=element('div',null,'gate-options');options.setAttribute('role','group');options.setAttribute('aria-labelledby',prompt.id);
    question.choices.forEach((choice,index)=>{
      const guided=item.hinted||item.wrong>=2||round.guided;
      const label=(guided&&index===question.correctIndex?'✓ ':'')+choice;
      const b=button(label,()=>answer(index),guided&&index===question.correctIndex?'gate-guided':'');
      b.dataset.gateChoice=String(index);options.append(b);
    });
    body.append(options);
    if(item.hinted||item.wrong>=2||round.guided){
      body.append(element('p','เรียนรู้ด้วยกัน: '+(question.hint||question.explanation||'อ่านตัวเลือกที่ทำเครื่องหมาย แล้วลองเลือกด้วยตัวเอง'),'gate-hint'));
    }
    const note=round.preview?'รอบทดลอง · ออกจากรอบได้':'ครบเวลาที่ตั้งไว้ใน ARSHAVIN · ตอบทีละข้อได้ ไม่ต้องรีบ';
    setStatus(note+(round.added?' · เพิ่มฝึกแล้ว '+round.added+'/'+round.extraLimit+' ข้อ':''));
    footer().append(
      button('🔊 ช่วยอ่าน',()=>cue('read',question.prompt+' '+question.choices.join(' หรือ ')),'gate-help'),
      button('💡 ดูคำใบ้',()=>{R.hint(state);save();render();},'gate-help')
    );
    if(round.preview)footer().append(button('จบรอบทดลอง',()=>end('preview-ended'),'gate-help'));
    questionTicket={started:performance.now(),elapsedMs:0};
    body.scrollTop=0;
  }
  function answer(index) {
    if(awaitingNext||parentOpen||conflicted)return;
    if(F.activeProfile()?.id !== profile.id){conflicted=true;showConflict();return;}
    const before=R.current(state,bank);
    if(!before)return;
    const r=R.submit(state,bank,index);
    if(!r)return;
    try {
      const receipt=F.recordAttempt({
        source:'timed-review',questionId:r.question.id,prompt:r.question.prompt,
        given:r.given,correctAnswer:r.question.choices[r.question.correctIndex],
        isCorrect:r.isCorrect,skill:r.question.subject||r.question.lessonId||'grade4',
        language:'th-en',assisted:r.assisted,hints:r.assisted?1:0,
        durationMs:Math.round(questionTicket?.elapsedMs||0),attemptNumber:r.attemptNumber,
        sessionId,roundId:state.round.id,profileId:profile.id
      });
      if(receipt?.saved===false)storageWarning();
    }catch(_){storageWarning();}
    save();cue(r.isCorrect?'correct':'retry');
    if(!r.isCorrect){
      render();
      setStatus('ลองดูเหตุผลและคำใบ้ แล้วตอบใหม่ได้'+(r.added?' · เพิ่มภารกิจฝึก '+r.added+' ข้อ':' · ถึงเพดานแล้ว ไม่มีข้อเพิ่ม'),false);
      return;
    }
    awaitingNext=true;
    body.querySelectorAll('[data-gate-choice]').forEach(b=>b.disabled=true);
    const scene=body.querySelector('.gate-scene');if(scene)scene.dataset.win='true';
    setStatus('ถูกต้อง! '+(r.question.explanation||'เก็บความสำเร็จข้อนี้แล้ว'),true);
    footer().replaceChildren(button(r.done?'เปิดประตู · เล่นต่อ':'ข้อถัดไป →',()=>r.done?end('completed'):render(),'gate-next'));
    footer().querySelector('button').focus({preventScroll:true});
  }
  function showComplete() {
    body.dataset.question='false';
    body.append(element('div','🦉 ✦ 🚪','gate-scene'),element('h3','ทำครบแล้ว เปิดประตูได้เลย!','gate-prompt'));
    setStatus('ทุกข้อที่ทำสำเร็จถูกเก็บไว้แล้ว ทั้งการฝึกเองและการใช้ตัวช่วย');
    footer().replaceChildren(button('เปิดประตู · เล่นต่อ',()=>end('completed'),'gate-next'));
  }
  function end(reason) {
    const summary=R.finish(state,reason);
    if(!summary)return;
    log('learning-round-ended',summary);save();parentOpen=false;cue('stop');announceGate();
    dialog?.close();lastFocus?.focus?.({preventScroll:true});last=performance.now();helpNotified=false;
  }
  function showParent() {
    ensureDialog();parentOpen=true;body.dataset.question='false';body.replaceChildren();footer().replaceChildren();
    const form=element('form',null,'gate-parent-form'),label=element('label','รหัสผู้ปกครอง / Parent PIN');
    const input=element('input');input.type='password';input.inputMode='numeric';input.pattern='[0-9]{6,12}';input.maxLength=12;input.minLength=6;input.required=true;input.autocomplete='off';input.setAttribute('aria-label','รหัสผู้ปกครอง');label.append(input);
    form.append(element('p','ผู้ปกครองพักรอบนี้ได้ ความสำเร็จที่ผ่านแล้วและประวัติคำตอบยังอยู่ครบ'),label);
    const submit=element('button','ยืนยันและพักรอบนี้');submit.type='submit';form.append(submit);body.append(form);
    setStatus('PIN นี้ป้องกันเมนูในแอป การเลิกตรึงหน้าจอ Android ใช้การยืนยันของ Android อีกชั้น');
    footer().append(button('กลับไปทำภารกิจ',()=>{parentOpen=false;render();},'gate-next'));
    form.addEventListener('submit',async e=>{
      e.preventDefault();submit.disabled=true;
      try {
        const result=await F.authenticate(input.value);input.value='';
        if(!result.ok){setStatus(result.lockedUntil?'ลองรหัสหลายครั้งแล้ว กรุณารอสักครู่ก่อนลองใหม่':'รหัสยังไม่ถูกต้อง กรุณาลองอีกครั้ง');return;}
        end('parent-override');
      }catch(_){setStatus('ยืนยันไม่ได้ กรุณากลับไปดูการตั้งค่าผู้ปกครอง');}
      finally{submit.disabled=false;}
    });
    input.focus({preventScroll:true});
  }
  function showConflict() {
    ensureDialog();parentOpen=false;body.dataset.question='false';body.replaceChildren();footer().replaceChildren();
    body.append(element('h3','เปลี่ยนผู้เรียนจากอีกหน้าต่างแล้ว'),element('p','หยุดการบันทึกหน้านี้เพื่อไม่ให้เซฟปะปนกัน กลับไปเลือกผู้เรียนแล้วเปิดเกมใหม่ได้'));
    footer().append(button('กลับหน้าโปรไฟล์',()=>root.location.assign(new URL('index.html',docBase).href),'gate-next'));
    if(!dialog.open)dialog.showModal();announceGate();
  }
  function begin(preview=false) {
    if(managedDeviceMode)return false;
    if(!bank.length){log('learning-round-unavailable',{reason:'question-bank-unavailable'});return false;}
    if(!R.begin(state,bank,F.getPolicy(),'r-'+Date.now().toString(36),preview))return false;
    log('learning-round-started',{roundId:state.round.id,preview});save();show();return true;
  }
  function tick() {
    const now=performance.now(),gap=now-last,delta=gap>5000?0:Math.max(0,gap);last=now;
    if((F.activeProfile()?.id||null)!==profile.id){if(!conflicted){flushUsage();conflicted=true;showConflict();}return;}
    if(document.hidden||!nativeActive||!document.hasFocus()||conflicted)return;
    if(!clockOwner){foreground(true);return;}
    usageBatch+=delta;
    // The native device budget owns review scheduling while managed mode is on.
    // Keep ordinary lesson usage evidence, but retain this separate in-app round unchanged.
    if(managedDeviceMode){if(usageBatch>=30000)flushUsage();return;}
    if(questionTicket&&state.round&&!parentOpen)questionTicket.elapsedMs+=delta;
    const policy=F.getPolicy();
    if(state.round && !state.round.preview && !policy.enabled){
      // Only the parent-authorized dashboard can disable this policy.
      end('policy-disabled');return;
    }
    if(!parentOpen && R.tick(state,delta,policy))begin(false);
    if(state.round?.guided&&!helpNotified&&!parentOpen){helpNotified=true;render();setStatus('ฝึกมาสักพักแล้ว เปิดคำใบ้ให้ครบ ชวนผู้ใหญ่ช่วยได้เสมอ');}
    persistTicks++;
    if(persistTicks>=5){persistTicks=0;save();}
    if(usageBatch>=30000)flushUsage();
  }
  function foreground(present=!document.hidden&&document.hasFocus()&&nativeActive) {
    if(clockOwner&&!present){flushUsage();save();}
    if(!clockOwner&&present&&!conflicted){
      try{state=R.normalize(JSON.parse(storage.getItem(KEY)||'null'),bank);}catch(_){}
      if(state.round)show();
      else if(dialog?.open){parentOpen=false;dialog.close();announceGate();}
    }
    clockOwner=present;last=performance.now();
  }
  root.addEventListener('focus',()=>foreground());
  root.addEventListener('blur',()=>foreground(false));
  root.addEventListener('arshavin-profile-conflict',()=>{conflicted=true;showConflict();});
  root.addEventListener('arshavin-native-lifecycle',e=>{nativeActive=e.detail?.active!==false;foreground();});
  root.addEventListener('arshavin-device-learning-state',e=>{
    const next=e.detail?.enabled===true;
    if(next===managedDeviceMode)return;
    managedDeviceMode=next;last=performance.now();
    if(managedDeviceMode){
      flushUsage();save();parentOpen=false;cue('stop');
      if(dialog?.open&&!conflicted)dialog.close();
    }else if(state.round&&!conflicted)show();
    announceGate();
  });
  document.addEventListener('visibilitychange',()=>foreground());
  root.addEventListener('pagehide',()=>{flushUsage();save();cue('stop');});
  root.ArshavinGate=Object.freeze({
    isBlocking,
    startPractice:()=>begin(true),
    snapshot:()=>JSON.parse(JSON.stringify(state)),
    scope:'foreground-arshavin-app-only'
  });
  setInterval(tick,1000);
  if(state.round)show();
  else if(new URLSearchParams(root.location.search).get('learningRound')==='preview')begin(true);
})(window);
