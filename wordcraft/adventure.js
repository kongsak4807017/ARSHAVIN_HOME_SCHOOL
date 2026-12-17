/* Read-along lesson encounters, cinematic orchestration and the discovery book. */
(function (root) {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  class WordcraftAdventure {
    constructor(options) {
      this.options = options;
      this.world = options.world;
      this.audio = options.audio;
      this.content = root.WordcraftCombatContent;
      this.rules = root.WordcraftCombatRules;
      this.lesson = null;
      this.cinematic = false;
      this.readSerial = 0;
      this.galleryTier = 1;
      this.lessonTier = 3;
      this.lessonSubject = 'all';
      this.soundCategory = 'all';
      this.lastAttack = null;
      this._attackSoundPhases = new Set();
      this._soundTimer = null;
      this.fx = new root.WordcraftCombatFX(this.world, { onPhase: detail => this._phaseSound(detail) });
      this.world.combatFX = this.fx;
      const dialog = document.createElement('section');
      dialog.id = 'knowledge-dialog';
      dialog.className = 'overlay hidden';
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', 'knowledge-title');
      document.body.append(dialog);
      this.dialog = dialog;
    }
    get state() { return this.options.getState(); }
    get busy() { return !!this.lesson || this.cinematic; }
    _changed() { this.options.onBusy?.(); }
    _phaseSound(detail) {
      let phase = typeof detail === 'string' ? detail : detail?.phase;
      if (!this.cinematic || !this.lastAttack || !phase) return;
      if (detail?.move?.id && detail.move.id !== this.lastAttack.id) return;
      if (phase === 'charge') phase = 'telegraph';
      const cue = root.WORDCRAFT_SOUND_CATALOG?.attackCues?.[this.lastAttack.pattern]?.[phase];
      if (!cue || this._attackSoundPhases.has(phase)) return;
      this._attackSoundPhases.add(phase);
      this.audio.sfx(cue);
    }
    playAttack(entity, options = {}) {
      if (this.cinematic) return Promise.resolve(false);
      const tier = options.tier || this.rules.tierFor(entity);
      const move = options.moveId ? root.WordcraftCombatFX.getMove(options.moveId) : this.rules.pickMove(this.state.combat, root.WordcraftCombatFX.moves, tier);
      if (!move) { if(!options.preview)options.onImpact?.(); options.onComplete?.(); return Promise.resolve(false); }
      this.stopReading();
      this.cinematic = true;
      this.lastAttack = { id: move.id, name: move.name, pattern: move.pattern, tier: move.tier, preview: !!options.preview, impacted: false };
      this._attackSoundPhases.clear();
      this._changed();
      return new Promise(resolve => {
        let complete = false, impact = false;
        const hit = () => {
          if (impact || complete || options.preview) return;
          impact = true;
          this.lastAttack.impacted = true;
          if (!options.preview) {
            this.rules.recordCast(this.state.combat, move);
            this.options.save();
          }
          options.onImpact?.();
        };
        const finish = (detail = {}) => {
          if (complete) return;
          // A presentation failure must not discard an already-correct answer.
          // Explicit world changes/disposal still cancel without an extra hit.
          if (detail.cancelled && !options.preview && ['error', 'render-error', 'context-lost'].includes(detail.reason)) hit();
          complete = true;
          this.cinematic = false;
          this._changed();
          options.onComplete?.(detail);
          resolve(!detail.cancelled);
        };
        try {
          this.fx.play({ moveId: move.id, targetId: entity?.id, preview: !!options.preview, onImpact: hit, onComplete: finish });
          if (this.cinematic) document.querySelector('.combat-fx-skip')?.focus({ preventScroll: true });
        } catch (error) {
          console.error('Cinematic fallback', error);
          this.fx.cancel('render-error');
          hit();
          finish();
        }
      });
    }
    encounter(entity) {
      const tier = this.rules.tierFor(entity);
      if (tier < 3) return false;
      this.openLesson(entity);
      return true;
    }
    openLesson(entity, forcedQuestion) {
      if (this.cinematic || this.lesson) return;
      const tier = forcedQuestion?.tier || this.rules.tierFor(entity);
      const question = forcedQuestion || this.rules.pickQuestion(this.state.combat, this.content, tier);
      if (!question) return;
      this.options.closePanel();
      const order = question.choices.map((text, index) => ({ text, index }));
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      this.lesson = { question, entity, choices: order, wrong: 0, hints: 0, reads: 0, done: false, phase: 'question', speechError: false, battle: { type: 'battle', entity, combatTier: tier, cinematicEffect: true, applied: false } };
      if (entity?.species?.encounter === 'random' && !this.state.combat.encountered.includes(entity.speciesId)) {
        this.state.combat.encountered.push(entity.speciesId);
        this.options.save();
      }
      this._changed();
      this.renderLesson();
      $('knowledge-read').focus({ preventScroll: true });
      this.readQuestion();
    }
    renderLesson() {
      const work = this.lesson;
      if (!work) return;
      const q = work.question;
      const chunks = q.readingChunks?.length ? q.readingChunks : [q.prompt];
      const subject = this.content.subjects.find?.(s => s.id === q.subject);
      const done = work.done;
      const context = work.entity ? (work.entity.species?.badge || (work.entity.boss ? 'Boss' : 'Elite')) + ' · ' + work.entity.name : 'ฝึกบทเรียน · ไม่มีมอนสเตอร์โจมตี';
      const source = q.sourceUrl.startsWith('../') ? q.sourceUrl : '../' + q.sourceUrl.replace(/^\/+/, '');
      this.dialog.innerHTML =
        '<div class="challenge-card knowledge-card"><header class="challenge-header"><div><small>' + esc(context) + '</small><h2 id="knowledge-title">' + (done ? 'ความรู้ของเรา มีพลัง!' : 'พลังความรู้ ระดับ ' + q.tier) + '</h2></div><button class="close-button" id="knowledge-close" aria-label="พักโจทย์ความรู้">✕</button></header>' +
        '<div class="knowledge-meta"><span class="power-badge power-' + q.tier + '">ระดับ ' + q.tier + '</span><span>' + esc(q.lessonId) + ' · ' + esc(subject?.name || q.lessonTitle) + '</span></div>' +
        '<p class="knowledge-source-title">' + esc(q.lessonTitle) + '</p>' +
        '<div id="knowledge-prompt" class="knowledge-prompt" lang="th">' + chunks.map((chunk, index) => '<span data-reading-chunk="' + index + '">' + esc(chunk) + '</span>').join('') + '</div>' +
        '<div class="knowledge-read-tools"><button class="secondary" id="knowledge-read">🔊 อ่านโจทย์</button><button class="secondary" id="knowledge-slow">🐢 อ่านช้า</button><button class="secondary" id="knowledge-chunks">🦉 อ่านทีละช่วง</button></div>' +
        '<div class="knowledge-choices">' + work.choices.map((choice, position) =>
          '<div class="knowledge-choice-row ' + (done && choice.index === q.correctIndex ? 'answer-correct' : '') + '"><button class="knowledge-answer" data-answer="' + choice.index + '" ' + (done ? 'disabled' : '') + '><span class="answer-number">' + (position + 1) + '</span><span class="knowledge-choice-label" data-choice-label="' + choice.index + '">' + esc(choice.text) + '</span></button><button class="choice-speaker" data-read-choice="' + choice.index + '" aria-label="ฟังตัวเลือก ' + esc(choice.text) + '">🔊</button></div>'
        ).join('') + '</div>' +
        (work.hints ? '<div class="knowledge-hint" id="knowledge-hint-text">💡 ' + esc(q.hint) + '</div>' : '') +
        (done ? '<div class="knowledge-explanation" id="knowledge-explanation"><b>เราได้เรียนรู้อะไร?</b><p>' + esc(q.explanation) + '</p><button class="secondary" id="knowledge-read-explanation">🔊 อ่านคำอธิบาย</button><a href="' + esc(source) + '" target="_blank" rel="noopener">เปิดบทเรียน ' + esc(q.lessonId) + ' ↗</a></div><div class="reward-line"><span>⭐ +1</span><span>✦ +' + work.reward.score + ' คะแนน</span><span>' + (work.reward.assisted ? 'ฝึกพร้อมคำใบ้ / ลองใหม่' : 'ตอบถูกโดยไม่เปิดคำใบ้') + '</span></div>' : '') +
        '<div id="knowledge-feedback" class="notice" role="status">' + (done ? 'ตอบถูกแล้ว! ' + (work.entity?.alive ? 'ยังมีเกราะเหลือ เลือกฝึกข้อต่อไปได้เลย' : 'เก็บพลังความรู้ไว้ แล้วออกสำรวจต่อกัน') : work.speechError ? 'อ่านข้อความบนจอได้เลย ทุกตัวเลือกมีข้อความ ไม่ต้องเดาจากเสียง' : 'ค่อย ๆ อ่านได้ ไม่มีเวลาจำกัด กดลำโพงข้างคำตอบเพื่อฟัง') + '</div>' +
        '<footer class="knowledge-footer">' + (done ? '<button class="primary" id="knowledge-next">' + (work.entity?.alive ? 'ตอบอีกข้อ →' : 'กลับไปผจญภัย') + '</button>' : '<button class="hint-button" id="knowledge-hint">💡 เปิดคำใบ้</button><button class="secondary" id="knowledge-hint-read">🔊 ฟังคำใบ้</button>') + '<button class="secondary" id="knowledge-stop">หยุดเสียงอ่าน</button></footer></div>';
      this.dialog.classList.remove('hidden');
      $('knowledge-close').onclick = () => this.closeLesson();
      $('knowledge-read').onclick = () => this.readQuestion();
      $('knowledge-slow').onclick = () => this.readQuestion(true);
      $('knowledge-chunks').onclick = () => this.readChunks();
      $('knowledge-stop').onclick = () => this.stopReading();
      this.dialog.querySelectorAll('[data-answer]').forEach(button => { button.onclick = () => this.answer(Number(button.dataset.answer)); });
      this.dialog.querySelectorAll('[data-read-choice]').forEach(button => { button.onclick = () => this.readChoice(Number(button.dataset.readChoice)); });
      if (!done) {
        $('knowledge-hint').onclick = () => this.showHint(false);
        $('knowledge-hint-read').onclick = () => this.showHint(true);
      } else {
        $('knowledge-read-explanation').onclick = () => this.speakSegments([{ text: q.explanation, selector: '#knowledge-explanation' }]);
        $('knowledge-next').onclick = () => {
          const entity = work.entity;
          this.closeLesson();
          if (entity?.alive) this.openLesson(entity);
        };
      }
    }
    stopReading() {
      this.readSerial++;
      this.audio.stopSpeech();
      this.dialog.querySelectorAll('.reading-now').forEach(node => { node.classList.remove('reading-now'); node.removeAttribute('aria-current'); });
    }
    async speakSegments(segments, slow = false) {
      const work = this.lesson;
      if (!work || this.cinematic) return false;
      this.stopReading();
      this.audio.unlock();
      work.reads++;
      const serial = this.readSerial;
      for (const segment of segments) {
        if (serial !== this.readSerial || work !== this.lesson) return false;
        const node = this.dialog.querySelector(segment.selector);
        node?.classList.add('reading-now');
        node?.setAttribute('aria-current', 'true');
        const completed = await this.audio.speak(segment.text, 'th', slow);
        node?.classList.remove('reading-now');
        node?.removeAttribute('aria-current');
        if (serial !== this.readSerial || work !== this.lesson) return false;
        if (!completed) {
          work.speechError = true;
          if ($('knowledge-feedback')) $('knowledge-feedback').textContent = 'อ่านข้อความบนจอได้เลย ทุกตัวเลือกมีข้อความ ไม่ต้องเดาจากเสียง';
          return false;
        }
      }
      return true;
    }
    readQuestion(slow = false) {
      if (!this.lesson) return;
      return this.speakSegments([{ text: this.lesson.question.prompt, selector: '#knowledge-prompt' }], slow);
    }
    readChunks() {
      if (!this.lesson) return;
      const chunks = this.lesson.question.readingChunks || [this.lesson.question.prompt];
      return this.speakSegments(chunks.map((text, index) => ({ text, selector: '[data-reading-chunk="' + index + '"]' })));
    }
    readChoice(index) {
      if (!this.lesson) return;
      return this.speakSegments([{ text: this.lesson.question.choices[index], selector: '[data-choice-label="' + index + '"]' }]);
    }
    showHint(read) {
      if (!this.lesson || this.lesson.done) return;
      this.stopReading();
      this.lesson.hints++;
      this.renderLesson();
      if (read) this.speakSegments([{ text: this.lesson.question.hint, selector: '#knowledge-hint-text' }]);
    }
    async answer(index) {
      const work = this.lesson;
      if (!work || work.done || this.cinematic) return;
      this.stopReading();
      if (index !== work.question.correctIndex) {
        work.wrong++;
        this.audio.sfx('wrong');
        $('knowledge-feedback').textContent = 'ลองคิดอีกนิดได้ ไม่มีการเสียคะแนน กดอ่านโจทย์หรือเปิดคำใบ้ได้เลย';
        if (work.wrong >= 2 && !work.hints) { this.showHint(false); }
        return;
      }
      work.done = true;
      work.phase = 'success';
      work.reward = this.rules.recordQuestion(this.state.combat, work.question, { correct: true, wrong: work.wrong, hints: work.hints, reads: work.reads });
      this.state.score += work.reward.score;
      this.state.stars += work.reward.stars;
      this.options.save();
      this.options.onUpdate();
      this.dialog.classList.add('hidden');
      await this.playAttack(work.entity, {
        tier: work.question.tier,
        onImpact: () => { if (work.entity) this.options.applyBattle(work.battle); },
        onComplete: () => {
          if (this.lesson !== work) return;
          this.renderLesson();
          $('knowledge-next').focus({ preventScroll: true });
          if (work.battle.battleResult) this.options.onBattleResult?.(work.battle.battleResult);
        }
      });
    }
    closeLesson() {
      if (this.cinematic) { this.fx.skip(); return; }
      this.stopReading();
      this.lesson = null;
      this.dialog.classList.add('hidden');
      this._changed();
      this.options.onUpdate();
      $('attack-btn')?.focus({ preventScroll: true });
    }
    handleKey(event) {
      if (this.cinematic) {
        if (event.key === 'Escape') { event.preventDefault(); this.fx.skip(); }
        if (event.key === 'Tab') { event.preventDefault(); document.querySelector('.combat-fx-skip')?.focus({ preventScroll: true }); }
        return true;
      }
      if (!this.lesson) return false;
      if (event.key === 'Escape') { event.preventDefault(); this.closeLesson(); return true; }
      if (event.key === 'Tab') {
        const buttons = [...this.dialog.querySelectorAll('button:not([disabled]),a[href]')].filter(node => node.offsetParent !== null);
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
      return true;
    }
    _tabs() {
      return '<div class="adventure-tabs"><button data-adventure-tab="moves">✨ 60 ท่าโจมตี</button><button data-adventure-tab="lessons">📚 พลัง 52 บทเรียน</button><button data-adventure-tab="sounds">🎵 เสียงและเพลง</button></div>';
    }
    _bindTabs() {
      document.querySelectorAll('[data-adventure-tab]').forEach(button => {
        button.onclick = () => button.dataset.adventureTab === 'moves' ? this.openMoves() : button.dataset.adventureTab === 'lessons' ? this.openLessons() : this.openSounds();
      });
    }
    openMoves(tier = this.galleryTier) {
      if (this.busy) return;
      this.galleryTier = Number(tier);
      const moves = root.WordcraftCombatFX.forTier(this.galleryTier);
      const seen = this.state.combat.discoveredMoves;
      const html = this._tabs() + '<p class="panel-intro">ท่าโจมตี 4 ระดับ · สะสมแล้ว ' + seen.length + '/60 ท่า<br>ตอบถูกแล้วปล่อยพลังอัตโนมัติ ทดลองดูทุกท่าได้โดยไม่เพิ่มคะแนน</p>' +
        '<div class="power-tabs">' + [1, 2, 3, 4].map(n => '<button data-power-tier="' + n + '" aria-pressed="' + (n === this.galleryTier) + '" class="power-badge power-' + n + '">ระดับ ' + n + ' · ' + [32, 16, 8, 4][n - 1] + ' ท่า</button>').join('') + '</div>' +
        '<div class="move-grid">' + moves.map(move => '<article class="move-card power-' + move.tier + '"><span class="move-emblem">✦</span><small>' + esc(move.id.toUpperCase()) + ' · ' + (seen.includes(move.id) ? 'ค้นพบแล้ว' : 'รอค้นพบ') + '</small><h3>' + esc(move.name) + '</h3><p>' + esc(move.description || '') + '</p><button class="secondary" data-preview-move="' + move.id + '">▶ ทดลองท่านี้</button></article>').join('') + '</div>';
      this.options.openPanel('move-gallery', 'สมุดพลังนักผจญภัย', html);
      this._bindTabs();
      document.querySelectorAll('[data-power-tier]').forEach(button => { button.onclick = () => this.openMoves(Number(button.dataset.powerTier)); });
      document.querySelectorAll('[data-preview-move]').forEach(button => {
        button.onclick = () => {
          const id = button.dataset.previewMove;
          this.options.closePanel();
          this.playAttack(this.world.nearestMonster(), { moveId: id, preview: true, onComplete: () => { this.openMoves(); document.querySelector('[data-preview-move="' + id + '"]')?.focus({ preventScroll: true }); } });
        };
      });
    }
    openLessons(tier = this.lessonTier, subject = this.lessonSubject) {
      if (this.busy) return;
      this.lessonTier = Number(tier);
      this.lessonSubject = subject;
      const questions = this.content.questions.filter(q => q.tier === this.lessonTier && (subject === 'all' || q.subject === subject));
      const subjects = Array.isArray(this.content.subjects) ? this.content.subjects : Object.values(this.content.subjects);
      const html = this._tabs() + '<p class="panel-intro">104 โจทย์ช่วยอ่าน จากบทเรียนครบ 52 บท<br>ระดับ 3 เข้าใจแนวคิด · ระดับ 4 นำไปใช้ในชีวิตประจำวัน<br>คำศัพท์เดิม 1,000 แบบฝึกยังอยู่ในสมุดคำ</p>' +
        '<div class="power-tabs">' + [3, 4].map(n => '<button data-lesson-tier="' + n + '" class="power-badge power-' + n + '" aria-pressed="' + (n === this.lessonTier) + '">ระดับ ' + n + '</button>').join('') + '</div>' +
        '<label class="lesson-subject-filter">เลือกวิชา<select id="lesson-subject"><option value="all">ครบทั้ง 5 วิชา</option>' + subjects.map(s => '<option value="' + esc(s.id) + '" ' + (s.id === subject ? 'selected' : '') + '>' + esc(s.name || s.title || s.id) + '</option>').join('') + '</select></label>' +
        '<div class="lesson-grid">' + questions.map(q => '<article class="lesson-card adventure-lesson-card"><small>' + esc(q.lessonId) + '</small><h3>' + esc(q.lessonTitle) + '</h3><p>' + esc(q.prompt) + '</p><small>' + (this.state.combat.questions[q.id]?.correct ? 'ฝึกสำเร็จ ' + this.state.combat.questions[q.id].correct + ' ครั้ง' : 'มีเสียงอ่านและคำใบ้') + '</small><button class="primary" data-knowledge-id="' + esc(q.id) + '">ฝึกพลังระดับ ' + q.tier + ' →</button></article>').join('') + '</div>';
      this.options.openPanel('lesson-gallery', 'พลังจากทุกบทเรียน', html);
      this._bindTabs();
      document.querySelectorAll('[data-lesson-tier]').forEach(button => { button.onclick = () => this.openLessons(Number(button.dataset.lessonTier)); });
      $('lesson-subject').onchange = event => this.openLessons(this.lessonTier, event.target.value);
      document.querySelectorAll('[data-knowledge-id]').forEach(button => {
        button.onclick = () => this.openLesson(null, this.content.questions.find(q => q.id === button.dataset.knowledgeId));
      });
    }
    openSounds(category = this.soundCategory) {
      if (this.busy) return;
      this.soundCategory = category;
      const catalogue = root.WORDCRAFT_SOUND_CATALOG;
      const categories = [...new Set(catalogue.effects.map(effect => effect.category))];
      const effects = catalogue.effects.filter(effect => category === 'all' || effect.category === category);
      const html = this._tabs() + '<p class="panel-intro">เสียงเกม 16-bit สังเคราะห์ด้วย JavaScript 50 แบบ<br>เพลง cozy ต้นฉบับ 10 เพลง สุ่มสลับโดยไม่ซ้ำเพลงก่อนหน้า</p>' +
        '<section class="music-player"><h3>🎵 มุมนั่งฟังสบาย ๆ</h3><p id="music-now" role="status"></p><label>เพลงที่อยากฟัง<select id="music-track">' + catalogue.music.map(track => '<option value="' + esc(track.id) + '">' + esc(track.name) + '</option>').join('') + '</select></label><div class="row-buttons"><button class="primary" id="music-play">▶ ฟังเพลงนี้</button><button class="secondary" id="music-next">⤨ สุ่มเพลงถัดไป</button><button class="secondary" id="music-toggle">' + (this.state.settings.music ? 'ปิดเพลง' : 'เปิดเพลง') + '</button></div><small>เพลงและเอฟเฟกต์จะเงียบเมื่อเสียงอ่านเริ่มทำงาน</small></section>' +
        '<label class="lesson-subject-filter">กลุ่มเสียง<select id="sound-category"><option value="all">เสียงทั้งหมด · 50 แบบ</option>' + categories.map(id => '<option value="' + esc(id) + '" ' + (id === category ? 'selected' : '') + '>' + esc(id) + '</option>').join('') + '</select></label>' +
        '<div class="sound-grid">' + effects.map(effect => '<button class="sound-preview" data-sfx="' + esc(effect.id) + '"><span>♫</span><b>' + esc(effect.name) + '</b><small>' + esc(effect.description || effect.category) + '</small></button>').join('') + '</div>';
      this.options.openPanel('sound-gallery', 'ห้องฟังเสียงของอาชวิน', html);
      this._bindTabs();
      this.audio.unlock();
      const update = () => {
        if (!$('music-now')) { clearInterval(this._soundTimer); return; }
        const status = this.audio.getMusicStatus();
        $('music-now').textContent = (status.playing ? 'กำลังบรรเลง · ' : this.state.settings.muted ? 'ปิดเสียงทั้งหมดอยู่ · ' : this.state.settings.music ? 'พร้อมเล่น · ' : 'เพลงปิดอยู่ · ') + (status.name || 'สุ่มเพลง cozy');
      };
      const enable = () => {
        this.state.settings.music = true;
        this.audio.setMusic(true);
        this.options.save();
        $('music-toggle').textContent = 'ปิดเพลง';
      };
      const current = this.audio.getMusicStatus();
      if (current.id) $('music-track').value = current.id;
      $('music-play').onclick = () => { this.audio.unlock(); enable(); this.audio.selectMusic($('music-track').value); update(); };
      $('music-next').onclick = () => { this.audio.unlock(); enable(); this.audio.nextMusic(); $('music-track').value = this.audio.getMusicStatus().id; update(); };
      $('music-toggle').onclick = () => { this.state.settings.music = !this.state.settings.music; this.audio.setMusic(this.state.settings.music); this.options.save(); $('music-toggle').textContent = this.state.settings.music ? 'ปิดเพลง' : 'เปิดเพลง'; update(); };
      $('sound-category').onchange = event => this.openSounds(event.target.value);
      document.querySelectorAll('[data-sfx]').forEach(button => { button.onclick = () => { this.audio.unlock(); this.audio.sfx(button.dataset.sfx); }; });
      clearInterval(this._soundTimer);
      this._soundTimer = setInterval(update, 1000);
      update();
    }
    diagnostics() {
      return { busy: this.busy, cinematic: this.cinematic, lastAttack: this.lastAttack, fx: this.fx.diagnostics(), lesson: this.lesson ? { id: this.lesson.question.id, tier: this.lesson.question.tier, lessonId: this.lesson.question.lessonId, phase: this.lesson.phase, wrong: this.lesson.wrong, hints: this.lesson.hints, done: this.lesson.done, entityId: this.lesson.entity?.id || null } : null, counts: { moves: root.WordcraftCombatFX.moves.length, monsters: this.content.monsters.length, questions: this.content.questions.length, sfx: root.WORDCRAFT_SOUND_CATALOG.effects.length, bgm: root.WORDCRAFT_SOUND_CATALOG.music.length } };
    }
  }
  root.WordcraftAdventure = WordcraftAdventure;
})(window);
