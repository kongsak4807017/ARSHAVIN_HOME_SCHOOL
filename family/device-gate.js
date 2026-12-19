/* The game is a view of a native-owned round. Browser state can never unlock Android. */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const ui = {
    app:$('gate-app'), content:$('gate-content'), panel:$('gate-question-panel'), title:$('gate-title'),
    subject:$('gate-subject'), prompt:$('gate-prompt'), instruction:$('gate-instruction'), choices:$('gate-choices'),
    feedback:$('gate-feedback'), hintBox:$('gate-hint-box'), hintText:$('gate-hint-text'), progressBox:$('gate-progress-box'),
    progress:$('gate-progress'), progressText:$('gate-progress-text'), count:$('gate-count'), extra:$('gate-extra'),
    primary:$('gate-primary'), hint:$('gate-hint'), read:$('gate-read'), parent:$('gate-parent'),
    retry:$('gate-retry'), recovery:$('gate-recovery'), sound:$('gate-sound'), size:$('gate-size'),
    scene:$('gate-scene'), announcement:$('gate-announcement'), worldNote:$('gate-world-note'), readingStatus:$('gate-reading-status')
  };
  const bridge = root.ArshavinNativeClient;
  let state = null, selected = -1, pending = false, lastCorrect = null, feedback = null;
  let lastHint = '', failed = false, active = true, muted = true, scaleIndex = 0, actionSerial = 0;
  let audio = null, voiceNodes = [];
  let recordedAudio = null, reading = false, readingSerial = 0, cancelSegment = null, lastExplanation = '';
  const scales = [1, 1.25, 1.5, 2];
  const subjects = {
    'human-body':'ร่างกายมนุษย์', 'ai-science':'วิทยาศาสตร์ AI', environment:'สิ่งแวดล้อม',
    'maker-engineering':'ประดิษฐ์และวิศวกรรม', citizenship:'พลเมืองไทย'
  };
  function string(value, max = 8000) { return typeof value === 'string' ? value.slice(0, max) : ''; }
  function count(value) { return Number.isSafeInteger(value) && value >= 0 ? value : 0; }
  function nativeAvailable() {
    return root.location.origin === 'https://appassets.androidplatform.net' &&
      bridge && typeof bridge.available === 'function' && bridge.available();
  }
  function unpack(response) {
    const value = response && response.state ? response.state : response;
    if (!value || typeof value !== 'object' || !['learning','complete','disabled','error','available','monitoring'].includes(value.phase)) {
      throw new Error('Android ส่งสถานะที่อ่านไม่ได้ กรุณาลองเชื่อมต่ออีกครั้ง');
    }
    if (value.phase === 'learning' || value.phase === 'complete') {
      if (value.managed !== true || value.enabled !== true || !string(value.roundId, 256)) {
        throw new Error('ยังยืนยันสิทธิ์และรอบภารกิจจาก Android ไม่ได้');
      }
      if (value.phase === 'learning') {
        const q = value.question;
        if (!q || !string(q.token, 256) || !string(q.prompt) || !Array.isArray(q.choices) ||
            q.choices.length < 2 || q.choices.length > 8 || !q.choices.every(x => typeof x === 'string' && x.length > 0)) {
          throw new Error('โจทย์จาก Android ยังไม่พร้อม กรุณาเรียกสถานะใหม่');
        }
      }
    }
    return value;
  }
  function announce(text) { ui.announcement.textContent = text; }
  function textFeedback(text, kind = '') {
    ui.feedback.textContent = text || '';
    ui.feedback.dataset.kind = kind;
  }
  function moveFocus() {
    ui.content.scrollTop = 0;
    ui.prompt.focus({preventScroll:true});
  }
  function readButtonLabel() { ui.read.textContent = reading ? 'หยุดอ่าน' : lastCorrect || state?.phase === 'complete' ? 'อ่านเหตุผล' : 'ช่วยอ่าน'; }
  function clearReadingHighlight() { document.querySelectorAll('.is-reading').forEach(el => {el.classList.remove('is-reading');el.removeAttribute('aria-current');}); }
  function stopReading() {
    readingSerial++; reading = false;
    if (cancelSegment) { const cancel = cancelSegment; cancelSegment = null; cancel(); }
    if (recordedAudio) { try { recordedAudio.pause(); recordedAudio.currentTime = 0; } catch (_) {} }
    try { root.speechSynthesis?.cancel(); } catch (_) {}
    clearReadingHighlight(); ui.readingStatus.hidden = true; readButtonLabel();
  }
  function stopAudio() {
    stopReading();
    for (const node of voiceNodes) { try { node.stop(); } catch (_) {} }
    voiceNodes = [];
    try { root.speechSynthesis?.cancel(); } catch (_) {}
  }
  async function unlockAudio() {
    if (!active || muted) return;
    try {
      const Context = root.AudioContext || root.webkitAudioContext;
      if (!Context) return;
      audio ||= new Context();
      if (audio.state === 'suspended') await audio.resume();
    } catch (_) { audio = null; }
  }
  function cue(kind) {
    if (muted || !active || !audio || audio.state !== 'running') return;
    const pattern = kind === 'complete' ? [523.25,659.25,783.99,1046.5] :
      kind === 'correct' ? [523.25,659.25,783.99] : kind === 'retry' ? [392,440] : [523.25];
    const start = audio.currentTime + .015;
    pattern.forEach((frequency, index) => {
      const oscillator = audio.createOscillator(), gain = audio.createGain();
      oscillator.type = 'triangle'; oscillator.frequency.value = frequency;
      const at = start + index * .09;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(.11, at + .01);
      gain.gain.exponentialRampToValueAtTime(.0001, at + .13);
      oscillator.connect(gain); gain.connect(audio.destination);
      oscillator.start(at); oscillator.stop(at + .15);
      voiceNodes.push(oscillator);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); voiceNodes = voiceNodes.filter(x => x !== oscillator); };
    });
  }
  async function call(type, payload = {}, long = false) {
    if (!nativeAvailable()) throw new Error('กิจกรรมปลดการใช้งานเครื่องต้องเปิดจากแอป Android ที่ตั้งโหมดจัดการแล้ว');
    let timer;
    try {
      return await Promise.race([
        bridge.request(type, payload),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('ยังไม่ได้รับคำยืนยันจาก Android กรุณาเรียกสถานะใหม่')), long ? 180000 : 12000); })
      ]);
    } finally { clearTimeout(timer); }
  }
  function primaryText(text, disabled) { ui.primary.textContent = text; ui.primary.disabled = !!disabled; }
  function setBusy(value) {
    pending = value;
    ui.panel.setAttribute('aria-busy', String(value));
    ui.app.dataset.busy = String(value);
    render();
  }
  function questionButton(choice, index, q, disabled) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'answer-option'; button.dataset.choice = String(index);
    button.setAttribute('aria-pressed', String(index === selected)); button.disabled = disabled;
    const key = document.createElement('span'); key.className = 'answer-key'; key.setAttribute('aria-hidden','true'); key.textContent = String(index + 1);
    const label = document.createElement('span'); label.textContent = choice;
    if (q.guidedIndex === index) {
      button.dataset.guided = 'true';
      const guide = document.createElement('span'); guide.className = 'guided-label'; guide.textContent = 'ตัวช่วยแนะนำข้อนี้ · ลองอ่านเหตุผล';
      label.append(guide);
    }
    button.append(key, label);
    button.addEventListener('click', async () => {
      if (pending || failed || !active || lastCorrect || state?.phase !== 'learning') return;
      stopReading(); selected = index;
      await unlockAudio(); cue('select');
      // Keep the focused answer node stable for keyboard and touch users.
      for (const item of ui.choices.children) item.setAttribute('aria-pressed', String(Number(item.dataset.choice) === selected));
      primaryText('ยืนยันคำตอบ', false);
      announce('เลือกคำตอบข้อ ' + (index + 1) + ' แล้ว กดยืนยันคำตอบ');
    });
    return button;
  }
  function render() {
    ui.panel.setAttribute('aria-busy', String(pending));
    readButtonLabel();
    ui.recovery.hidden = !failed;
    ui.parent.disabled = !nativeAvailable();
    ui.hint.disabled = true; ui.read.disabled = true; ui.choices.replaceChildren();
    ui.hintBox.hidden = true; ui.subject.hidden = true;
    if (!state || failed) {
      ui.app.dataset.mode = failed ? 'error' : 'loading';
      ui.progressBox.hidden = !state?.roundId;
      ui.title.textContent = 'ภารกิจเปิดประตู';
      ui.prompt.textContent = failed ? 'เรียกความคืบหน้าอีกครั้ง' : 'กำลังเตรียมภารกิจ…';
      ui.instruction.textContent = failed ? 'ความคืบหน้าเก็บอยู่ใน Android ลองเชื่อมต่อใหม่ได้' : 'กำลังอ่านความคืบหน้าจาก Android';
      textFeedback(feedback?.text || '', failed ? 'error' : '');
      primaryText(pending ? 'กำลังเชื่อมต่อ…' : 'รอการยืนยันจาก Android', true);
      return;
    }
    if (state.managed !== true || state.enabled !== true || ['disabled','available','monitoring','error'].includes(state.phase)) {
      ui.app.dataset.mode = state.phase === 'error' ? 'error' : 'unavailable';
      ui.title.textContent = 'ภารกิจเปิดประตู';
      ui.progressBox.hidden = true;
      ui.prompt.textContent = state.phase === 'error' ? 'ขอให้ผู้ปกครองช่วยตรวจสอบ' :
        state.phase === 'monitoring' || state.phase === 'available' ? 'ยังไม่มีภารกิจที่ต้องทำ' : 'ใช้ผ่านโหมดจัดการ Android';
      ui.instruction.textContent = 'หน้านี้แสดงกิจกรรมเมื่อ Android เรียกขึ้นมาตามเวลาที่ผู้ปกครองตั้งไว้';
      textFeedback(string(state.message) || string(state.error) || 'ให้ผู้ปกครองตรวจการตั้งค่าจากแถบด้านบนของแอป', state.phase === 'error' ? 'error' : '');
      ui.recovery.hidden = state.phase !== 'error';
      primaryText('ให้ผู้ปกครองตรวจการตั้งค่า', true);
      return;
    }
    ui.progressBox.hidden = false;
    ui.progress.max = Math.max(1, count(state.total)); ui.progress.value = Math.min(count(state.completed), ui.progress.max);
    ui.progressText.textContent = 'ผ่าน ' + count(state.completed) + ' ข้อ';
    ui.count.textContent = 'จาก ' + count(state.total) + ' ข้อ';
    ui.progress.setAttribute('aria-valuetext', 'ทำถูกแล้ว ' + count(state.completed) + ' จาก ' + count(state.total) + ' ข้อ');
    ui.extra.textContent = count(state.added) ? 'เพิ่มฝึก ' + count(state.added) + ' / ' + count(state.maxExtra) + ' ข้อ' : 'ค่อย ๆ อ่าน ตอบทีละข้อได้';
    ui.worldNote.textContent = 'เมื่อผ่านครบ Android จะให้ใช้เครื่องต่อได้อีก ' + count(state.intervalMinutes) + ' นาที';
    if (state.phase === 'complete') {
      ui.app.dataset.mode = 'complete'; ui.scene.dataset.outcome = 'complete'; ui.title.textContent = 'ประตูพร้อมเปิดแล้ว!';
      ui.prompt.textContent = 'ทำสำเร็จครบทุกข้อแล้ว';
      ui.instruction.textContent = 'กดเปิดประตูเพื่อให้ Android ตรวจรอบนี้และกลับไปใช้เครื่องต่อ';
      textFeedback(feedback?.text || 'เก่งมากที่ค่อย ๆ เรียนรู้จนผ่านครบ!', 'correct');
      ui.read.disabled = pending || !active || !lastExplanation;
      primaryText(pending ? 'กำลังยืนยันกับ Android…' : 'เปิดประตู · ใช้เครื่องต่อ', pending || !active);
      return;
    }
    const q = lastCorrect?.question || state.question;
    ui.app.dataset.mode = lastCorrect ? 'correct' : 'learning';
    ui.title.textContent = 'ภารกิจเปิดประตู';
    ui.subject.textContent = subjects[q.subject] || string(q.subject,100) || 'ความรู้รอบตัว · Grade 4'; ui.subject.hidden = false;
    ui.prompt.textContent = string(q.prompt);
    ui.instruction.textContent = lastCorrect ? 'ถูกต้องแล้ว! อ่านเหตุผล แล้วไปข้อถัดไป' : 'เลือกคำตอบ 1 ข้อ แล้วกดยืนยัน';
    q.choices.forEach((choice, index) => ui.choices.append(questionButton(choice, index, q, pending || !!lastCorrect || !active)));
    const hint = lastHint || string(q.hint);
    ui.hintBox.hidden = !hint;
    if (hint) ui.hintText.textContent = hint;
    textFeedback(feedback?.text || '', feedback?.kind || '');
    ui.hint.disabled = pending || !!lastCorrect || !active;
    ui.read.disabled = pending || !active;
    primaryText(pending ? 'กำลังตรวจคำตอบ…' : lastCorrect ? 'ข้อถัดไป →' : selected < 0 ? 'เลือกคำตอบก่อน' : 'ยืนยันคำตอบ',
      pending || !active || (!lastCorrect && selected < 0));
  }
  function showFailure(error) {
    failed = true; selected = -1; lastCorrect = null;
    feedback = {text:string(error?.message) || 'ติดต่อ Android ไม่สำเร็จ กรุณาเรียกสถานะใหม่',kind:'error'};
    render(); announce(feedback.text);
  }
  async function refresh({focus = false} = {}) {
    if (pending) return;
    stopReading();
    if (!nativeAvailable()) {
      state = {phase:'disabled',managed:false,enabled:false,message:'นี่เป็นหน้าเว็บกิจกรรม การเปิดบนเบราว์เซอร์ทั่วไปไม่สามารถล็อกหรือปลดล็อกเครื่องได้ กรุณาเปิดจากแอป Android ที่ผู้ปกครองตั้งค่าแล้ว'};
      failed = false; feedback = null; render(); return;
    }
    const serial = ++actionSerial; setBusy(true);
    try {
      const response = await call('deviceGateState');
      if (serial !== actionSerial) return;
      state = unpack(response); selected = -1; lastCorrect = null; lastHint = ''; lastExplanation = ''; feedback = null; failed = false;
    } catch (error) { if (serial === actionSerial) showFailure(error); }
    finally { if (serial === actionSerial) { setBusy(false); if (focus) moveFocus(); } }
  }
  async function submit() {
    if (pending || failed || !active || state?.phase !== 'learning' || selected < 0 || lastCorrect) return;
    stopReading();
    const before = state, choiceIndex = selected, serial = ++actionSerial;
    const question = before.question;
    setBusy(true); await unlockAudio();
    try {
      const response = await call('deviceGateAnswer', {roundId:before.roundId,questionToken:question.token,choiceIndex});
      if (serial !== actionSerial) return;
      state = unpack(response);
      const outcome = response.outcome;
      if (!outcome || typeof outcome.correct !== 'boolean') throw new Error('ยังไม่มีผลตรวจคำตอบจาก Android กรุณาเรียกสถานะใหม่');
      failed = false; lastHint = ''; selected = -1; lastExplanation = string(outcome.explanation);
      if (outcome.correct) {
        lastCorrect = {question,choiceIndex}; selected = choiceIndex;
        feedback = {text:'ถูกต้อง! ' + string(outcome.explanation),kind:'correct'};
        ui.scene.dataset.outcome = state.phase === 'complete' ? 'complete' : 'correct';
        cue(state.phase === 'complete' ? 'complete' : 'correct');
      } else {
        lastCorrect = null;
        const extra = count(outcome.added);
        feedback = {text:'ลองอีกครั้งได้ ' + string(outcome.explanation) + (extra ? ' · เพิ่มภารกิจฝึก ' + extra + ' ข้อ' : ' · อ่านคำใบ้แล้วค่อยเลือกใหม่'),kind:'retry'};
        ui.scene.dataset.outcome = 'retry'; cue('retry');
      }
    } catch (error) { if (serial === actionSerial) showFailure(error); }
    finally {
      if (serial === actionSerial) {
        setBusy(false);
        if (!failed && (lastCorrect || state?.phase === 'complete')) ui.primary.focus({preventScroll:true});
        else if (!failed) moveFocus();
      }
    }
  }
  async function hint() {
    if (pending || failed || !active || lastCorrect || state?.phase !== 'learning') return;
    stopReading();
    const before = state, serial = ++actionSerial; setBusy(true);
    try {
      const response = await call('deviceGateHint', {roundId:before.roundId,questionToken:before.question.token});
      if (serial !== actionSerial) return;
      state = unpack(response); lastHint = string(response.hint) || string(state.question?.hint);
      feedback = {text:'อ่านคำใบ้ แล้วลองเลือกด้วยตัวเองได้',kind:''}; failed = false;
    } catch (error) { if (serial === actionSerial) showFailure(error); }
    finally { if (serial === actionSerial) {setBusy(false); ui.hint.focus({preventScroll:true});} }
  }
  async function finish() {
    if (pending || failed || !active || state?.phase !== 'complete') return;
    stopReading();
    const serial = ++actionSerial; setBusy(true);
    try {
      const result = await call('deviceGateFinish', {roundId:state.roundId});
      if (serial !== actionSerial) return;
      // Only the native activity can leave lock task. No web-only completion flag exists.
      feedback = {text:'Android รับคำขอแล้ว หากหน้ายังไม่ปิด ให้เรียกสถานะใหม่หรือกดผู้ปกครอง',kind:''};
      if (result?.state || result?.phase) state = unpack(result);
      else state = {phase:'available',managed:true,enabled:true,message:feedback.text};
      lastCorrect = null;
    } catch (error) { if (serial === actionSerial) showFailure(error); }
    finally { if (serial === actionSerial) setBusy(false); }
  }
  ui.primary.addEventListener('click', () => {
    if (pending || failed || !active) return;
    if (state?.phase === 'complete') { finish(); return; }
    if (lastCorrect) { stopReading(); lastCorrect = null; selected = -1; feedback = null; lastHint = ''; lastExplanation = ''; ui.scene.dataset.outcome = ''; render(); moveFocus(); }
    else submit();
  });
  ui.hint.addEventListener('click', hint);
  ui.retry.addEventListener('click', () => refresh({focus:true}));
  ui.parent.addEventListener('click', async () => {
    stopAudio();
    if (!nativeAvailable()) return;
    ui.parent.disabled = true;
    try { await call('deviceGateParent', {}, true); }
    catch (error) { announce(string(error?.message) || 'ใช้ปุ่มผู้ปกครองที่แถบ Android ด้านบนได้'); }
    finally { ui.parent.disabled = false; if (!pending) refresh(); }
  });
  ui.sound.addEventListener('click', async () => {
    muted = !muted;
    ui.sound.setAttribute('aria-pressed',String(!muted));
    ui.sound.setAttribute('aria-label',muted?'เปิดเสียงเกม':'ปิดเสียงเกม');
    if (muted) stopAudio(); else { await unlockAudio(); cue('correct'); }
    announce(muted ? 'ปิดเสียงเกมแล้ว' : 'เปิดเสียงเกมแล้ว');
  });
  ui.size.addEventListener('click', () => {
    scaleIndex = (scaleIndex + 1) % scales.length;
    const percent = Math.round(scales[scaleIndex] * 100);
    document.documentElement.style.setProperty('--text-scale',String(scales[scaleIndex]));
    ui.size.setAttribute('aria-label','ขนาดข้อความ ' + percent + ' เปอร์เซ็นต์ กดเพื่อเปลี่ยนขนาด');
    announce('ขนาดข้อความ ' + percent + ' เปอร์เซ็นต์');
  });
  function recordingFor(text) {
    if (root.WORDCRAFT_SPEECH_META?.schemaVersion !== 2) return null;
    const key = 'th|' + string(text).trim().normalize('NFC');
    const file = root.WORDCRAFT_SPEECH?.[key];
    if (typeof file !== 'string' || !/^speech-natural\/th\/[A-Za-z0-9_-]+\.mp3$/.test(file)) return null;
    const result = new URL(file, new URL('../wordcraft/', root.location.href));
    return result.origin === root.location.origin ? result.href : null;
  }
  function playRecording(source, serial) {
    return new Promise(resolve => {
      if (!active || serial !== readingSerial) {resolve(false);return;}
      try {
        recordedAudio ||= new root.Audio();
        const media = recordedAudio;
        media.preload = 'auto'; media.playsInline = true; media.volume = .95; media.playbackRate = .9;
        media.setAttribute?.('playsinline', '');
        let settled = false;
        const timer = setTimeout(() => settle(false), 45000);
        function settle(ok) {
          if (settled) return; settled = true; clearTimeout(timer);
          media.onended = null; media.onerror = null;
          if (cancelSegment === cancel) cancelSegment = null;
          if (!ok) try { media.pause(); } catch (_) {}
          resolve(ok);
        }
        const cancel = () => settle(false); cancelSegment = cancel;
        media.onended = () => settle(true); media.onerror = () => settle(false);
        try {
          media.src = source;
          // This first play() is invoked directly during the Help read button's gesture.
          Promise.resolve(media.play()).catch(() => settle(false));
        } catch (_) { settle(false); }
      } catch (_) { resolve(false); }
    });
  }
  function playLocalVoice(text, serial) {
    return new Promise(resolve => {
      if (!active || serial !== readingSerial || typeof root.SpeechSynthesisUtterance !== 'function') {resolve(false);return;}
      let voice;
      try { voice = root.speechSynthesis?.getVoices().find(v => v.localService && /^th(?:[-_]|$)/i.test(v.lang)); } catch (_) {}
      if (!voice) {resolve(false);return;}
      const utterance = new root.SpeechSynthesisUtterance(text);
      utterance.voice = voice; utterance.lang = voice.lang; utterance.rate = .85;
      let settled = false;
      const timer = setTimeout(() => settle(false), 45000);
      function settle(ok) {
        if (settled) return; settled = true; clearTimeout(timer);
        utterance.onend = null; utterance.onerror = null;
        if (cancelSegment === cancel) cancelSegment = null;
        resolve(ok);
      }
      const cancel = () => settle(false); cancelSegment = cancel;
      utterance.onend = () => settle(true); utterance.onerror = () => settle(false);
      try { root.speechSynthesis.speak(utterance); } catch (_) { settle(false); }
    });
  }
  async function readSegments() {
    if (reading) {stopReading();return;}
    if (!active || pending || failed) return;
    const q = lastCorrect?.question || state?.question, segments = [];
    if ((lastCorrect || state?.phase === 'complete') && lastExplanation) {
      segments.push({text:lastExplanation,target:ui.feedback,label:'กำลังอ่านเหตุผล'});
    } else if (q) {
      segments.push({text:q.prompt,target:ui.prompt,label:'กำลังอ่านคำถาม'});
      q.choices.forEach((text,index) => segments.push({text,target:ui.choices.querySelector('[data-choice="' + index + '"]'),label:'กำลังอ่านตัวเลือกข้อ ' + (index+1)}));
      if (lastHint || q.hint) segments.push({text:lastHint || q.hint,target:ui.hintBox,label:'กำลังอ่านคำใบ้'});
      if (lastExplanation) segments.push({text:lastExplanation,target:ui.feedback,label:'กำลังอ่านเหตุผล'});
    }
    if (!segments.length) return;
    stopAudio(); reading = true; const serial = ++readingSerial; readButtonLabel();
    ui.readingStatus.hidden = false;
    for (const segment of segments) {
      if (!active || serial !== readingSerial) return;
      clearReadingHighlight();
      segment.target?.classList.add('is-reading'); segment.target?.setAttribute('aria-current','true');
      if (segment.target) segment.target.scrollIntoView({block:'nearest',behavior:'auto'});
      ui.readingStatus.textContent = segment.label + ' · แตะ “หยุดอ่าน” เพื่อหยุด';
      const recording = recordingFor(segment.text);
      let ok = recording ? await playRecording(recording, serial) : false;
      if (!active || serial !== readingSerial) return;
      if (!ok) {
        ui.readingStatus.textContent = segment.label + ' · ลองเสียงภาษาไทยในเครื่อง';
        ok = await playLocalVoice(segment.text, serial);
      }
      if (!active || serial !== readingSerial) return;
      if (!ok) {
        reading = false; clearReadingHighlight(); readButtonLabel();
        ui.readingStatus.textContent = 'เล่นเสียงส่วนนี้ไม่ได้ แตะช่วยอ่านเพื่อลองใหม่ หรืออ่านจากข้อความและให้ผู้ปกครองช่วย';
        return;
      }
    }
    if (serial === readingSerial) {
      reading = false; clearReadingHighlight(); readButtonLabel();
      ui.readingStatus.textContent = 'อ่านครบแล้ว ลองเลือกคำตอบได้';
    }
  }
  ui.read.addEventListener('click', readSegments);
  root.addEventListener('arshavin-native-lifecycle', event => {
    active = event.detail?.active !== false;
    if (!active) stopAudio();
    render();
    if (active && !pending) refresh();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAudio();
    else if (active && !pending) refresh();
  });
  root.addEventListener('pagehide', stopAudio);
  refresh();
})(window);
