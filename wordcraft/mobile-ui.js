/* Keep primary game actions visible without changing the game's answer handlers. */
(function (root) {
  'use strict';
  const doc = root.document;
  if (!doc || !root.MutationObserver) return;
  const scaleKey = 'arshavin.wordcraft.display-scale.v1';
  const scales = [1, 1.25, 1.5];
  let scale = 1;
  try { const saved = Number(root.localStorage.getItem(scaleKey)); if (scales.includes(saved)) scale = saved; } catch (_) {}
  const states = new WeakMap();
  const observers = new WeakSet();
  function applyScale() {
    doc.documentElement.style.setProperty('--wordcraft-ui-scale', String(scale));
    doc.querySelectorAll('.display-size-button').forEach(button => {
      button.textContent = scale === 1 ? 'กข+' : Math.round(scale * 100) + '%';
      button.setAttribute('aria-label', 'ขนาดตัวอักษร ' + Math.round(scale * 100) + '% แตะเพื่อเปลี่ยนขนาด');
      button.title = 'ขยายตัวอักษร / Text size — ใช้สองนิ้วถ่างเพื่อซูมได้';
    });
  }
  function displayButton(card) {
    const header = card.querySelector(':scope > header');
    if (!header || header.querySelector('.display-size-button')) return;
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'display-size-button';
    button.addEventListener('click', () => {
      scale = scales[(scales.indexOf(scale) + 1) % scales.length];
      try { root.localStorage.setItem(scaleKey, String(scale)); } catch (_) {}
      applyScale();
    });
    header.insertBefore(button, header.querySelector('.close-button'));
    applyScale();
  }
  function tray(card, id) {
    let element = doc.getElementById(id);
    if (!element) {
      element = doc.createElement('div');
      element.id = id;
      element.className = 'mobile-action-tray';
      element.setAttribute('role', 'group');
      element.setAttribute('aria-label', 'คำสั่งหลัก / Main actions');
      const before = card.querySelector(':scope > #challenge-feedback') || card.querySelector(':scope > .challenge-footer');
      card.insertBefore(element, before || null);
    }
    return element;
  }
  function moveWithFocus(source, destination) {
    const focus = doc.activeElement;
    const restore = source.contains(focus);
    destination.replaceChildren(source);
    if (restore) focus.focus({ preventScroll: true });
  }
  function syncChallenge() {
    const content = doc.getElementById('challenge-content');
    const card = content?.parentElement;
    if (!card) return;
    card.classList.add('mobile-card');
    displayButton(card);
    const actions = tray(card, 'challenge-primary-actions');
    const marker = content.firstElementChild;
    if (states.get(content) === marker) return;
    states.set(content, marker);
    const spell = content.querySelector('.spell-actions');
    const success = content.querySelector('#success-next');
    card.dataset.mobilePhase = spell ? 'spell' : success ? 'success' : 'listen';
    if (spell || success) moveWithFocus(spell || success, actions);
    else actions.replaceChildren();
    content.scrollTop = 0;
  }
  function syncPanel() {
    const body = doc.getElementById('panel-body');
    const card = body?.parentElement;
    if (!card) return;
    card.classList.add('mobile-card');
    displayButton(card);
    const actions = tray(card, 'panel-primary-actions');
    const marker = body.firstElementChild;
    if (states.get(body) === marker) return;
    states.set(body, marker);
    const check = body.querySelector('#sentence-check');
    if (check) moveWithFocus(check.parentElement, actions);
    else actions.replaceChildren();
  }
  function syncKnowledge() {
    const dialog = doc.getElementById('knowledge-dialog');
    const card = dialog?.querySelector('.knowledge-card');
    if (!card || card.classList.contains('mobile-card')) return;
    card.classList.add('mobile-card');
    displayButton(card);
    const header = card.querySelector(':scope > header');
    const footer = card.querySelector(':scope > footer');
    const body = doc.createElement('div');
    body.className = 'mobile-scroll-region';
    body.setAttribute('role', 'region');
    body.setAttribute('aria-label', 'โจทย์และตัวเลือก / Question and answers');
    body.tabIndex = 0;
    const focus = doc.activeElement;
    const reading = doc.createElement('div');
    const answers = doc.createElement('div');
    reading.className = 'knowledge-reading-pane';
    answers.className = 'knowledge-answer-pane';
    reading.setAttribute('role', 'region'); reading.setAttribute('aria-label', 'อ่านโจทย์ / Read the question'); reading.tabIndex = 0;
    answers.setAttribute('role', 'region'); answers.setAttribute('aria-label', 'เลือกคำตอบ / Choose an answer'); answers.tabIndex = 0;
    const children = [...card.children].filter(node => node !== header && node !== footer);
    for (const child of children) {
      const target = child.matches('.knowledge-meta,.knowledge-source-title,.knowledge-prompt,.knowledge-read-tools') ? reading : answers;
      target.append(child);
    }
    body.append(reading, answers);
    card.insertBefore(body, footer);
    if (body.contains(focus)) focus.focus({ preventScroll: true });
  }
  function observe(element, callback) {
    if (!element || observers.has(element)) return;
    observers.add(element);
    let pending = false;
    new MutationObserver(() => {
      if (pending) return;
      pending = true;
      queueMicrotask(() => { pending = false; callback(); });
    }).observe(element, { childList: true, subtree: true });
    callback();
  }
  function boot() {
    observe(doc.getElementById('challenge-content'), syncChallenge);
    observe(doc.getElementById('panel-body'), syncPanel);
    observe(doc.getElementById('knowledge-dialog'), syncKnowledge);
  }
  // The knowledge overlay is created by Adventure, not authored in index.html.
  new MutationObserver(boot).observe(doc.body, { childList: true });
  root.WordcraftMobileUI = Object.freeze({
    getScale: () => scale,
    refresh: boot
  });
  boot();
})(typeof window !== 'undefined' ? window : globalThis);
