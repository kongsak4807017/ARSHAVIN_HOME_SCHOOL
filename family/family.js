/* Profile hub and parent report. No network requests or analytics SDKs. */
(function () {
  'use strict';
  var F=window.ArshavinFamily, $=function(id){return document.getElementById(id);};
  if(!F)return;
  var toastTimer=0,pinSetup=false,pinAfter=null,pinBusy=false,deleteTarget=null,reportLimit=50,selectedTab='profiles',lastUnlocked=false,nativeCapabilities=null;
  var esc=function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
  function notify(message,error){$('toast').textContent=message;$('toast').hidden=false;$('toast').classList.toggle('error',!!error);clearTimeout(toastTimer);toastTimer=setTimeout(function(){$('toast').hidden=true;},6500);}
  function time(value){try{return new Intl.DateTimeFormat('th-TH',{dateStyle:'short',timeStyle:'short'}).format(new Date(value));}catch(_){return value;}}
  function minutes(ms){return Math.round((ms||0)/6000)/10;}
  function native(){return window.ArshavinNativeClient;}
  function fillHome(){
    var p=F.activeProfile(),parent=F.parentStatus(),status=F.status(),hasProfile=!!p,legacy=parent.configured&&!hasProfile;
    $('active-profile').hidden=!(hasProfile||legacy);
    $('empty-profile').hidden=hasProfile||legacy;
    $('play-links').hidden=!(hasProfile||legacy);
    if(p){
      var stats=F.stats(p.id);
      $('active-profile').innerHTML='<span class="avatar" aria-hidden="true">'+esc(p.avatar)+'</span><span><strong>'+esc(p.nickname)+'</strong><small>ฝึกแล้ว '+stats.uniqueQuestions+' โจทย์ · '+stats.attempts+' คำตอบที่บันทึกไว้</small></span>';
    }else if(legacy)$('active-profile').innerHTML='<span class="avatar" aria-hidden="true">🏕</span><span><strong>ข้อมูลเกมเดิม</strong><small>ยังไม่บันทึกประวัติรายข้อในโปรไฟล์</small></span>';
    $('storage-status').classList.toggle('warning',!status.persistent);
    $('storage-status').textContent=status.persistent?'ความคืบหน้าอยู่ในเครื่องนี้ · เปลี่ยนผู้เล่นได้ในเมนูผู้ปกครอง':status.issue==='unreadable'?'ข้อมูลเดิมอ่านไม่ได้ ระบบไม่ได้เขียนทับข้อมูล กรุณาสำรองเครื่องและให้ผู้ดูแลตรวจสอบ':'พื้นที่จัดเก็บใช้งานไม่ได้ ข้อมูลในรอบนี้อาจหายเมื่อปิดหน้า กรุณาตรวจการตั้งค่าหรือพื้นที่ว่าง';
  }
  function profiles(){
    var list=F.profiles(),active=F.activeProfile();
    $('profile-list').innerHTML=list.length?list.map(function(p){
      return '<article class="profile-card '+(active&&active.id===p.id?'selected':'')+'"><span class="avatar" aria-hidden="true">'+esc(p.avatar)+'</span><h4>'+esc(p.nickname)+'</h4><span class="tag">'+(active&&active.id===p.id?'กำลังเล่นโปรไฟล์นี้':'ข้อมูลเกมและรายงานแยกเฉพาะคน')+'</span><button class="button secondary" data-select="'+esc(p.id)+'" '+(active&&active.id===p.id?'disabled':'')+'>เลือกผู้เล่นคนนี้</button><button class="delete-profile" data-delete="'+esc(p.id)+'" aria-label="ลบโปรไฟล์ '+esc(p.nickname)+'">ลบโปรไฟล์</button></article>';
    }).join(''):'<p class="subtle">ยังไม่มีผู้เล่น สร้างชื่อเล่นด้านล่างได้เลย</p>';
    $('create-profile').querySelector('button[type=submit]').disabled=list.length>=6;
    document.querySelectorAll('[data-select]').forEach(function(button){button.addEventListener('click',function(){runParent(function(){F.selectProfile(button.dataset.select);renderParent();fillHome();notify('เลือกโปรไฟล์แล้ว พร้อมออกผจญภัย');});});});
    document.querySelectorAll('[data-delete]').forEach(function(button){button.addEventListener('click',function(){runParent(function(){deleteTarget=button.dataset.delete;var p=list.find(function(p){return p.id===deleteTarget;});$('delete-description').textContent='ต้องการลบ '+p.nickname+' และข้อมูลเฉพาะโปรไฟล์นี้ใช่ไหม?';$('delete-dialog').showModal();$('delete-cancel').focus();});});});
  }
  function policy(){
    var p=F.activeProfile(),v=F.getPolicy();$('policy-name').textContent=p?p.nickname:'ยังไม่ได้เลือกโปรไฟล์';
    $('policy-enabled').checked=v.enabled;$('interval').value=v.intervalMinutes;$('base-questions').value=v.baseQuestions;$('max-extra').value=v.maxExtraQuestions;$('gate-minutes').value=v.maxGateMinutes;
    $('policy-form').querySelectorAll('input,button').forEach(function(el){el.disabled=!p;});
    $('preview-round').hidden=!p;
  }
  function selectedReportId(){return $('report-profile').value==='all'?null:$('report-profile').value||F.activeProfile()?.id||null;}
  function reportProfiles(){
    var prev=$('report-profile').value,active=F.activeProfile(),list=F.profiles();
    $('report-profile').innerHTML='<option value="all">ทุกโปรไฟล์ในเครื่อง</option>'+list.map(function(p){return '<option value="'+esc(p.id)+'">'+esc(p.avatar+' '+p.nickname)+'</option>';}).join('');
    $('report-profile').value=list.some(function(p){return p.id===prev;})||prev==='all'?prev:active?active.id:'all';
  }
  function report(){
    if(!F.parentStatus().unlocked)return;
    var id=selectedReportId(),s=F.stats(id),result=$('report-result').value,all=F.history({profileId:id,result:result==='all'?undefined:result}),list=all.slice(0,reportLimit);
    var stats=[['คำตอบที่เก็บไว้',s.attempts],['ตอบถูก',s.correct],['ตอบผิด / ฝึกต่อ',s.incorrect],['สัดส่วนตอบถูก',s.accuracy==null?'—':s.accuracy+'%'],['ถูกครั้งแรก ไม่มีตัวช่วย',s.firstTryCorrect],['ใช้ตัวช่วย',s.assisted],['โจทย์ไม่ซ้ำ',s.uniqueQuestions],['เวลาที่แอปอยู่ด้านหน้า',minutes(s.totalActiveMs)+' นาที']];
    $('report-summary').innerHTML=stats.map(function(item){return '<div class="stat"><strong>'+esc(item[1])+'</strong><span>'+esc(item[0])+'</span></div>';}).join('');
    $('report-scope').textContent='ตัวเลขคำนวณจากประวัติที่ยังเก็บอยู่เท่านั้น เก็บล่าสุดสูงสุด '+F.retention.attempts+' คำตอบร่วมทุกโปรไฟล์ และ '+F.retention.sessions+' ช่วงใช้งาน คำตอบเก่าที่ออกจากเพดานของผู้เล่นที่เลือก: '+s.retainedDropped+' รายการ ไม่มีการสร้างประวัติย้อนหลังจากเซฟเก่า';
    $('skill-list').innerHTML=s.bySkill.length?s.bySkill.map(function(v){return '<div class="skill-chip"><strong>'+esc(v.skill)+'</strong><br>ถูก '+v.correct+' / '+v.attempts+' ครั้ง · มีตัวช่วย '+v.assisted+'</div>';}).join(''):'<p class="subtle">ยังไม่มีหัวข้อที่บันทึกไว้ ลองเริ่มเกมแล้วตอบคำถาม</p>';
    var names=Object.fromEntries(F.profiles().map(function(p){return[p.id,p.nickname];}));
    $('attempt-list').innerHTML=list.length?list.map(function(a){
      return '<article class="attempt '+(a.isCorrect?'correct':'incorrect')+'"><header><strong>'+(a.isCorrect?'✓ ตอบถูก':'↻ ตอบผิด · ลองฝึกอีกครั้ง')+'</strong><time datetime="'+esc(a.timestamp)+'">'+esc(time(a.timestamp))+'</time></header><p><strong>'+esc(a.prompt||a.questionId)+'</strong></p><dl><dt>คำตอบที่ให้</dt><dd>'+esc(a.given||'—')+'</dd><dt>คำตอบอ้างอิง</dt><dd>'+esc(a.correctAnswer||'—')+'</dd></dl><p class="metadata">'+esc(names[a.profileId]||'โปรไฟล์')+' · '+esc(a.source)+' · '+esc(a.skill)+' · '+esc(a.language.toUpperCase())+'<br>ครั้งที่ '+a.attemptNumber+' · '+(a.assisted?'มีตัวช่วย':'ไม่มีตัวช่วย')+' · คำใบ้ '+a.hints+' · '+(a.timingScope==='whole-form'?'เวลารวมทั้งแบบฝึก ':'เวลาตอบข้อนี้ ')+(Math.round(a.durationMs/100)/10)+' วินาที<br><span lang="en">Question ID: '+esc(a.questionId)+'</span></p></article>';
    }).join(''):'<p class="callout">ยังไม่มีคำตอบตามตัวกรองนี้ เมื่อเล่นและตอบคำถามแล้ว รายละเอียดจะปรากฏที่นี่</p>';
    $('more-attempts').hidden=all.length<=reportLimit;
    var events=F.events(id).slice(0,30);
    $('event-list').innerHTML=events.length?events.map(function(e){var labels={'learning-round-started':'เริ่มรอบฝึก','learning-round-ended':'จบรอบฝึก','lesson-progress-saved':'บันทึกความคืบหน้าบทเรียน'},reasons={'completed':'ตอบครบแล้ว','parent-override':'ผู้ปกครองพักรอบนี้','preview-ended':'จบรอบทดลอง','policy-disabled':'ผู้ปกครองปิดรอบฝึก'},meta=e.meta||{},detail=e.detail||reasons[meta.reason]||e.source;if(meta.total!=null)detail+=' · ทำสำเร็จ '+(meta.completed||0)+' / '+meta.total+' ข้อ';if(meta.errors!=null)detail+=' · ตอบผิด '+meta.errors+' ครั้ง';if(meta.extra!=null)detail+=' · ข้อทบทวนเพิ่ม '+meta.extra;if(meta.key)detail+=' · '+meta.key;return '<p><strong>'+esc(labels[e.type]||e.type)+'</strong> · '+esc(time(e.timestamp))+'<br>'+esc(detail)+'</p>';}).join(''):'<p class="subtle">ยังไม่มีเหตุการณ์ที่บันทึกไว้</p>';
  }
  function switchTab(name,focus){
    selectedTab=name;
    document.querySelectorAll('[data-tab]').forEach(function(button){var selected=button.dataset.tab===name;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;});
    ['profiles','policy','report'].forEach(function(key){$('panel-'+key).hidden=key!==name;});
    if(name==='report'){reportProfiles();report();}
    if(focus)$('tab-'+name).focus();
  }
  function renderParent(){if(!F.parentStatus().unlocked)return;profiles();policy();reportProfiles();if(selectedTab==='report')report();}
  function showParent(){
    if(!F.parentStatus().unlocked)return;
    $('parent-panel').hidden=false;lastUnlocked=true;renderParent();
    $('parent-panel').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
    $('tab-'+selectedTab).focus({preventScroll:true});
  }
  function hideParent(){
    $('parent-panel').hidden=true;lastUnlocked=false;$('attempt-list').replaceChildren();$('event-list').replaceChildren();$('report-summary').replaceChildren();
    $('parent-pin').value='';$('new-pin').value='';$('new-pin-confirm').value='';
  }
  function openPin(after){
    pinSetup=!F.parentStatus().configured;pinAfter=after||showParent;
    $('pin-title').textContent=pinSetup?'ตั้ง PIN ผู้ปกครอง':'PIN ผู้ปกครอง';
    $('pin-description').textContent=pinSetup?'ตั้งรหัสเฉพาะผู้ปกครองก่อนสร้างโปรไฟล์ ไม่มี PIN เริ่มต้นจากระบบ':'กรอกรหัสเพื่อเปิดเมนูผู้ปกครอง เมนูจะล็อกอีกครั้งเมื่อครบ 5 นาทีหรือสลับออกจากหน้า';
    $('setup-confirm').hidden=!pinSetup;$('setup-pin-confirm').required=pinSetup;
    $('parent-pin').value='';$('setup-pin-confirm').value='';$('pin-error').textContent='';
    $('pin-submit').textContent=pinSetup?'ตั้ง PIN และเริ่มต้น':'เปิดเมนูผู้ปกครอง';
    $('pin-submit').disabled=false;if(!$('pin-dialog').open)$('pin-dialog').showModal();$('parent-pin').focus();
  }
  function runParent(action){
    if(F.parentStatus().unlocked){try{return action();}catch(error){notify(error.message,true);return;}}
    openPin(function(){showParent();return action();});
  }
  $('parent-open').addEventListener('click',function(){if(F.parentStatus().unlocked)showParent();else openPin();});
  $('setup-start').addEventListener('click',function(){openPin();});
  $('pin-cancel').addEventListener('click',function(){pinAfter=null;$('pin-dialog').close();$('parent-pin').value='';$('setup-pin-confirm').value='';});
  $('pin-dialog').addEventListener('cancel',function(){pinAfter=null;$('parent-pin').value='';$('setup-pin-confirm').value='';});
  $('pin-form').addEventListener('submit',async function(event){
    event.preventDefault();if(pinBusy)return;pinBusy=true;$('pin-submit').disabled=true;$('pin-error').textContent='';
    try{
      var value=$('parent-pin').value;
      if(pinSetup){
        if(value!==$('setup-pin-confirm').value)throw new Error('PIN ทั้งสองช่องไม่ตรงกัน');
        await F.setPin(value);
      }else{
        var result=await F.authenticate(value);
        if(!result.ok)throw new Error(result.lockedUntil>Date.now()?'ลอง PIN หลายครั้งแล้ว กรุณารอ '+Math.ceil((result.lockedUntil-Date.now())/1000)+' วินาที แล้วลองใหม่':'PIN ไม่ถูกต้อง ลองอีกครั้งได้');
      }
      var after=pinAfter;pinAfter=null;$('pin-dialog').close();fillHome();if(after)await after();
      if(pinSetup){switchTab('profiles');$('nickname').focus();}
    }catch(error){$('pin-error').textContent=error.message;}
    finally{pinBusy=false;$('pin-submit').disabled=false;$('parent-pin').value='';$('setup-pin-confirm').value='';}
  });
  $('parent-lock').addEventListener('click',function(){F.lockParent();hideParent();$('parent-open').focus();notify('ล็อกเมนูผู้ปกครองแล้ว');});
  document.querySelectorAll('[data-tab]').forEach(function(button){
    button.addEventListener('click',function(){switchTab(button.dataset.tab);});
    button.addEventListener('keydown',function(event){var keys=['profiles','policy','report'],i=keys.indexOf(button.dataset.tab);if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();switchTab(keys[(i+(event.key==='ArrowRight'?1:2))%3],true);}else if(event.key==='Home'||event.key==='End'){event.preventDefault();switchTab(keys[event.key==='Home'?0:2],true);}});
  });
  $('create-profile').addEventListener('submit',function(event){event.preventDefault();runParent(function(){F.createProfile({nickname:$('nickname').value,avatar:$('avatar').value});$('nickname').value='';renderParent();fillHome();notify('สร้างโปรไฟล์แล้ว ความคืบหน้าของผู้เล่นนี้จะแยกจากคนอื่น');});});
  $('select-legacy').addEventListener('click',function(){runParent(function(){F.selectProfile(null);renderParent();fillHome();notify('เลือกข้อมูลเกมเดิมแล้ว ไม่มีการย้ายหรือลบข้อมูลเก่า');});});
  $('delete-cancel').addEventListener('click',function(){deleteTarget=null;$('delete-dialog').close();});
  $('delete-form').addEventListener('submit',function(event){event.preventDefault();var id=deleteTarget;$('delete-dialog').close();deleteTarget=null;if(id)runParent(function(){F.deleteProfile(id);renderParent();fillHome();notify('ลบโปรไฟล์และข้อมูลเฉพาะโปรไฟล์นี้แล้ว');});});
  $('change-pin').addEventListener('submit',async function(event){
    event.preventDefault();if(!F.parentStatus().unlocked){openPin();return;}
    var button=event.currentTarget.querySelector('button');button.disabled=true;
    try{if($('new-pin').value!==$('new-pin-confirm').value)throw new Error('PIN ทั้งสองช่องไม่ตรงกัน');await F.setPin($('new-pin').value);notify('เปลี่ยน PIN ผู้ปกครองแล้ว');}
    catch(error){notify(error.message,true);}
    finally{button.disabled=false;$('new-pin').value='';$('new-pin-confirm').value='';}
  });
  $('policy-form').addEventListener('submit',function(event){event.preventDefault();runParent(function(){F.setPolicy({enabled:$('policy-enabled').checked,intervalMinutes:Number($('interval').value),baseQuestions:Number($('base-questions').value),maxExtraQuestions:Number($('max-extra').value),maxGateMinutes:Number($('gate-minutes').value)});policy();notify('บันทึกเวลาฝึกสำหรับโปรไฟล์นี้แล้ว');});});
  $('report-profile').addEventListener('change',function(){reportLimit=50;report();});
  $('report-result').addEventListener('change',function(){reportLimit=50;report();});
  $('more-attempts').addEventListener('click',function(){reportLimit+=50;report();});
  async function exportFile(kind){
    try{
      if(!F.parentStatus().unlocked){openPin(function(){showParent();return exportFile(kind);});return;}
      var id=selectedReportId(),filename='ARSHAVIN_learning_'+new Date().toISOString().slice(0,10)+'.'+kind;
      var mime=kind==='json'?'application/json':'text/csv';
      var content=kind==='json'?JSON.stringify(F.exportData(id),null,2):'\ufeff'+F.exportCSV(id);
      if(native() && native().available()){
        await native().request('exportFile',{filename:filename,mimeType:mime,content:content});
        notify('บันทึกไฟล์รายงานตามตำแหน่งที่เลือกแล้ว');
      }else{
        var blob=new Blob([content],{type:mime+';charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');
        link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();setTimeout(function(){URL.revokeObjectURL(url);},30000);
        notify('ส่งไฟล์รายงานให้เบราว์เซอร์ดาวน์โหลดแล้ว');
      }
    }catch(error){notify(error.message||'ส่งออกไฟล์ไม่สำเร็จ',true);}
  }
  $('export-json').addEventListener('click',function(){exportFile('json');});
  $('export-csv').addEventListener('click',function(){exportFile('csv');});
  async function refreshNative(){
    var client=native();
    if(!client || !client.available()){
      $('native-status').textContent='กำลังใช้เว็บ/PWA: ตั้งรอบฝึกภายในเกมได้ แต่หน้านี้ล็อกการใช้แอปอื่นหรือทั้งเครื่องไม่ได้';
      $('platform-label').textContent='เว็บ/PWA · ข้อมูลเก็บในเครื่อง';return;
    }
    try{
      nativeCapabilities=await client.request('getCapabilities');
      var mode=nativeCapabilities.focusMode==='managed'?'ล็อกสำหรับเครื่องที่จัดการแล้ว':nativeCapabilities.focusMode==='pinned'?'กำลังตรึงหน้าจอ':'ยังไม่เปิดโหมดจดจ่อ';
      $('native-status').textContent='Android · '+mode+' · ใช้ PIN ของแอปยืนยันแยกจาก PIN หน้าเว็บ การจับเวลารวมแอปอื่นยังไม่เปิดใช้';
      $('native-focus').disabled=!nativeCapabilities.focusSupported;$('native-release').disabled=!nativeCapabilities.focusSupported || nativeCapabilities.focusMode==='none';
      $('platform-label').textContent='Android · ข้อมูลเก็บในเครื่อง';
    }catch(error){$('native-status').textContent='ตรวจโหมด Android ไม่สำเร็จ: '+error.message;}
  }
  async function focusAction(type){
    if(!F.parentStatus().unlocked){openPin(function(){showParent();return focusAction(type);});return;}
    try{await native().request(type);await refreshNative();notify(type==='requestFocus'?'ตรวจและตั้งโหมดจดจ่อกับ Android แล้ว':'ออกจากโหมดจดจ่อแล้ว');}
    catch(error){notify(error.message||'Android ไม่สามารถเปลี่ยนโหมดนี้ได้',true);}
  }
  $('native-focus').addEventListener('click',function(){focusAction('requestFocus');});
  $('native-release').addEventListener('click',function(){focusAction('releaseFocus');});
  window.addEventListener('arshavin:family-change',function(event){
    var reason=event.detail&&event.detail.reason;
    if(reason==='parent-locked'||reason==='external-change'){if(!F.parentStatus().unlocked)hideParent();}
    if(reason==='profile-changed'||reason==='profile-deleted'||reason==='external-change')fillHome();
  });
  document.addEventListener('visibilitychange',function(){if(document.hidden){F.lockParent();hideParent();$('parent-pin').value='';$('setup-pin-confirm').value='';}});
  setInterval(function(){var status=F.parentStatus();if(lastUnlocked&&!status.unlocked){hideParent();notify('เมนูผู้ปกครองล็อกแล้ว กรอก PIN เพื่อเปิดใหม่');}},5000);
  fillHome();refreshNative();
})();
