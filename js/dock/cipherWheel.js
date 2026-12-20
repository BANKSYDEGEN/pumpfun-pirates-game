// The chapter-five vault clue is an untimed deduction, not a reflex test.
// Keep it DOM-only for small screens, native button input and no render loop.
const SIGNS = ['☠', '⚓', '☾', '✦', '⚔', '♆'];
const ANSWER = ['☾', '⚓', '☠'];
const NAMES = { '☠': 'Skull', '⚓': 'Anchor', '☾': 'Moon', '✦': 'Star', '⚔': 'Crossed swords', '♆': 'Trident', '☀': 'Sun', '▲': 'Reef' };
const label = (mark) => NAMES[mark] ?? mark;
const STYLES = `
#pfp-mini.cipher{position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:8px;background:#0b0809c9;color:#fae9c3;font:16px/1.32 system-ui,sans-serif}
#pfp-mini.cipher .cw-panel{box-sizing:border-box;width:min(100%,530px);max-height:100%;overflow:auto;overscroll-behavior:contain;padding:clamp(12px,4vw,22px);background:#201711;border:2px solid #b98b5d;border-radius:14px;box-shadow:0 18px 45px #0009}
#pfp-mini.cipher h2{margin:0;font:clamp(22px,6vw,32px)/1.1 Georgia,serif;color:#ffe0a5}
#pfp-mini.cipher h3{font-size:15px;margin:0 0 4px;color:#ffe0a5}
#pfp-mini.cipher p{margin:6px 0 10px}#pfp-mini.cipher .cw-kicker{margin-top:0;font-size:12px;letter-spacing:.09em;text-transform:uppercase;color:#e6c08b}
#pfp-mini.cipher .cw-clues{padding:8px 10px;background:#38281b;border:1px solid #8c674a;border-radius:8px}
#pfp-mini.cipher ul{margin:0;padding-left:19px}
#pfp-mini.cipher .cw-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:8px 0}
#pfp-mini.cipher button{min-height:44px;width:100%;padding:3px 2px;border:1px solid #a47a4d;border-radius:6px;background:#3d2a1c;color:#ffefd0;font:inherit;font-size:13px;cursor:pointer;touch-action:manipulation}
#pfp-mini.cipher button:disabled{opacity:.55;cursor:default}#pfp-mini.cipher button:focus-visible{outline:3px solid #fff3c0;outline-offset:1px}
#pfp-mini.cipher button[aria-pressed=true]{background:#6c3a24;border-color:#ffd98a;box-shadow:inset 0 0 0 1px #ffd98a}
#pfp-mini.cipher button[data-cursor=true]{border-style:dashed;border-color:#ffd98a}#pfp-mini.cipher .cw-mark{font:19px/1 Georgia,serif;margin-inline-end:4px}
#pfp-mini.cipher .cw-actions{display:flex;gap:5px;flex-wrap:wrap}#pfp-mini.cipher .cw-actions button{width:auto;padding-inline:9px;flex:1 1 auto}
#pfp-mini.cipher .cw-actions button[hidden]{display:none}#pfp-mini.cipher .cw-main{background:#674723;color:white}#pfp-mini.cipher [role=status]{min-height:2.5em;margin:6px 0;color:#ffdc97}
@media(max-height:470px){#pfp-mini.cipher{place-items:start center}#pfp-mini.cipher .cw-panel{max-height:calc(100vh - 16px)}}
`;

export function cipherClueLines(text = '') {
  return String(text).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').split('\n').map(line => line.trim()).filter(Boolean);
}

export function readCipherGuess(guess, answer) {
  const wrongPlace = new Set(), unmatched = new Set();
  let exact = 0;
  for (let i = 0; i < answer.length; i++) {
    if (answer[i] === guess[i]) exact++;
    else { unmatched.add(answer[i]); wrongPlace.add(guess[i]); }
  }
  let misplaced = 0;
  for (const sign of wrongPlace) if (unmatched.has(sign)) misplaced++;
  return { exact, misplaced, win: exact === answer.length };
}

export function makeCipherWheel({ symbols = SIGNS, answer = ANSWER } = {}) {
  const signs = [...new Set(symbols)];
  if (!answer.length || new Set(answer).size !== answer.length || answer.some(s => !signs.includes(s))) throw new Error('Invalid cipher wheel key');
  const solution = answer.slice(), slots = solution.map(() => null);
  let active = 0, tries = 0;
  return {
    signs, slots,
    get active() { return active; }, get tries() { return tries; },
    get ready() { return slots.every(Boolean); },
    select(i) { active = ((i % slots.length) + slots.length) % slots.length; },
    place(sign) {
      if (!signs.includes(sign)) return false;
      const other = slots.indexOf(sign);
      if (other !== -1 && other !== active) return false;
      slots[active] = sign;
      for(let off=1;off<slots.length;off++) {
        const i = (active + off) % slots.length;
        if (slots[i] === null) { active = i; break; }
      }
      return true;
    },
    clear() { slots[active] = null; },
    submit() {
      if (!this.ready) return null;
      const tally = readCipherGuess(slots, solution);
      if (!tally.win) tries++;
      return tally;
    },
  };
}

export function playCipherWheel(o, maxFails) {
  const { createElement } = document;
  const el = (tag) => createElement.call(document, tag);
  if (!document.getElementById('pfp-cipher-css')) {
    const style = el('style'); style.id = 'pfp-cipher-css'; style.textContent = STYLES; document.head.appendChild(style);
  }
  const model = makeCipherWheel(o);
  const vaultKey = model.signs.length === SIGNS.length && SIGNS.every(mark => model.signs.includes(mark)) && model.slots.length === 3;
  const oldFocus = document.activeElement;
  const root = el('div'), panel = el('section');
  root.id = 'pfp-mini'; root.className = 'cipher'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby','cw-title');
  panel.className = 'cw-panel'; root.appendChild(panel);
  const item = (owner, tag, text = '', cls = '') => {
    const node = el(tag); node.textContent = text; node.className = cls; owner.appendChild(node); return node;
  };
  item(panel,'p',o.kicker || 'STORY PUZZLE','cw-kicker');
  const title = item(panel,'h2',o.title || 'The Cipher Wheel'); title.id = 'cw-title';
  item(panel,'p','Set every notch, then test the wheel. Select any notch to revise it before testing.');
  if (vaultKey) {
    const clues = item(panel,'section','','cw-clues');
    item(clues,'h3','Marks recovered on the island');
    const list = item(clues,'ul');
    for (const clue of ['Lagoon grotto: ⚓ Anchor', 'Village well: ☠ Skull', 'Waterfall at the cliffs: ☾ Moon']) item(list,'li',clue);
    item(clues,'p','Ned’s engraving: “A drop reads the world as it falls. The mark in the sky comes before drowned iron, and what’s buried is last.”');
  } else if (o.clue?.text) {
    const clues = item(panel,'section','','cw-clues');
    item(clues,'h3',o.clue.title || 'Evidence');
    for (const clue of cipherClueLines(o.clue.text)) item(clues,'p',clue);
  }
  const ring = item(panel,'div','','cw-grid');
  ring.style.gridTemplateColumns = `repeat(${Math.min(4,model.slots.length)}, minmax(0,1fr))`;
  ring.setAttribute('aria-label','Wheel notches'); ring.setAttribute('role','group');
  const palette = item(panel,'div','','cw-grid'); palette.setAttribute('aria-label','Available symbols'); palette.setAttribute('role','group');
  const status = item(panel,'p','',''); status.setAttribute('role','status'); status.setAttribute('aria-atomic','true');
  const actions = item(panel,'div','','cw-actions');
  const button = (parent, name, click) => { const b = item(parent,'button',name); b.type = 'button'; b.addEventListener('click',click); return b; };
  let cursor = 0, finished = false, raf = 0, pad = readWheelPad();
  const notches = model.slots.map((_, i) => button(ring,'',() => {
    model.select(i); describeSlot(); paint();
  }));
  const marks = model.signs.map((mark, i) => {
    const b = button(palette,'',() => { cursor = i; pick(); });
    if (label(mark) !== mark) { const glyph = item(b,'span',mark,'cw-mark'); glyph.setAttribute('aria-hidden','true'); }
    item(b,'span',label(mark));
    return b;
  });
  const keyText = i => 'Notch '+(i+1)+(vaultKey && i===0 ? ' · First' : vaultKey && i===2 ? ' · Last' : '');
  const describeSlot = () => { status.textContent = `${keyText(model.active)}: ${model.slots[model.active] ? label(model.slots[model.active]) : 'empty'}.`; };
  const clear = button(actions,'Clear notch',() => { model.clear(); describeSlot(); paint(); });
  const test = button(actions,'Test wheel',submit); test.className = 'cw-main';
  button(actions,'Leave',() => finish('quit'));
  const skip = button(actions,'Skip (+1:00)',() => { if (!skip.hidden) finish('skip'); });
  function paint() {
    for (let i = 0; i < notches.length; i++) {
      notches[i].textContent = `${i+1} · ${model.slots[i] ? label(model.slots[i]) : 'Empty'}`;
      notches[i].setAttribute('aria-label',`${keyText(i)}: ${model.slots[i] ? label(model.slots[i]) : 'empty'}`);
      notches[i].setAttribute('aria-pressed',String(i === model.active));
    }
    for (let i = 0; i < marks.length; i++) {
      const slot = model.slots.indexOf(model.signs[i]);
      marks[i].dataset.cursor = String(i === cursor);
      marks[i].setAttribute('aria-label',label(model.signs[i]) + (slot >= 0 ? `, in notch ${slot + 1}` : ''));
    }
    clear.disabled = !model.slots[model.active];
    test.disabled = !model.ready;
    skip.hidden = model.tries < maxFails;
  }
  function pick() {
    const mark = model.signs[cursor];
    if (!model.place(mark)) {
      status.textContent = `${label(mark)} is already in notch ${model.slots.indexOf(mark)+1}. Choose that notch to move it.`;
      return;
    }
    status.textContent = `${label(mark)} set. ${model.ready ? 'Ready to test.' : `Next: notch ${model.active+1}.`}`;
    paint();
  }
  function submit() {
    const result = model.submit();
    if (!result) { status.textContent = 'Fill all the notches before testing.'; return; }
    if (result.win) { finish('win'); return; }
    try { o.onFail?.(model.tries); } catch {}
    status.textContent = `${result.exact} in the right place, ${result.misplaced} in the wrong place. Revise the same sequence.${model.tries >= maxFails ? ' You can also skip for a one-minute penalty.' : ''}`;
    paint();
  }
  function shiftSymbol(dir) {
    cursor = (cursor + dir + marks.length) % marks.length;
    paint(); marks[cursor].focus();
  }
  function shiftSlot(dir) {
    model.select(model.active + dir); paint(); describeSlot(); notches[model.active].focus();
  }
  function kd(e) {
    if (e.code === 'Tab' || e.key === 'Tab') {
      const first = root.querySelector('button:not(:disabled):not([hidden])');
      const all = root.querySelectorAll('button:not(:disabled):not([hidden])'), last = all[all.length-1];
      if ((!root.contains(document.activeElement) || document.activeElement === (e.shiftKey ? first : last)) && first) {
        e.preventDefault(); (e.shiftKey ? last : first).focus();
      }
      e.stopPropagation(); return;
    }
    const codes = {
      ArrowLeft: () => shiftSymbol(-1), ArrowRight: () => shiftSymbol(1), ArrowUp: () => shiftSlot(-1), ArrowDown: () => shiftSlot(1),
      Enter: () => document.activeElement?.tagName === 'BUTTON' && root.contains(document.activeElement) ? document.activeElement.click() : submit(),
      Space: () => document.activeElement?.tagName === 'BUTTON' && root.contains(document.activeElement) ? document.activeElement.click() : pick(),
      KeyE: pick, Escape: () => finish('quit'),
    };
    e.stopPropagation();
    if (Object.hasOwn(codes, e.code)) { e.preventDefault(); if (!e.repeat) codes[e.code](); }
  }
  const ku = (e) => e.stopPropagation();
  function readWheelPad() {
    let gp;
    try { gp = Array.from(navigator.getGamepads?.() || []).find(p => p?.connected); } catch { return null; }
    if (!gp) return null;
    const b = i => !!gp.buttons[i]?.pressed;
    return { l:b(14)||gp.axes[0]<-.6, r:b(15)||gp.axes[0]>.6, u:b(12)||gp.axes[1]<-.6, d:b(13)||gp.axes[1]>.6, a:b(0), quit:b(1), submit:b(3), skip:b(2) };
  }
  function poll() {
    if (finished) return;
    const now = readWheelPad();
    if (now) {
      // Prime held buttons at open/reconnect so opening with A never fills a notch.
      const edge = k => pad && now[k] && !pad[k];
      if (edge('quit')) { finish('quit'); return; }
      if (edge('skip') && !skip.hidden) { finish('skip'); return; }
      if (edge('l')) shiftSymbol(-1); if (edge('r')) shiftSymbol(1);
      if (edge('u')) shiftSlot(-1); if (edge('d')) shiftSlot(1);
      if (edge('a')) pick();
      if (edge('submit')) submit();
    }
    pad = now;
    if (!finished) raf = requestAnimationFrame(poll);
  }
  let resolve;
  const out = new Promise(r => { resolve = r; });
  function finish(result) {
    if (finished) return;
    finished = true; cancelAnimationFrame(raf);
    removeEventListener('keydown',kd,true); removeEventListener('keyup',ku,true);
    root.remove(); document.documentElement.classList.remove('mg-on');
    if (oldFocus?.isConnected) oldFocus.focus();
    resolve(result);
  }
  item(panel,'p','Controller: D-pad chooses a notch or symbol, A places, Y tests, B leaves. X skips when available.','cw-kicker');
  document.getElementById('pfp-mini')?.remove();
  document.body.appendChild(root); document.documentElement.classList.add('mg-on');
  addEventListener('keydown',kd,true); addEventListener('keyup',ku,true);
  paint(); notches[0].focus(); raf = requestAnimationFrame(poll);
  return out;
}
