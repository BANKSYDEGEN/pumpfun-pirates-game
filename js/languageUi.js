import { languages, savedLanguage, setLanguage, onLanguageChange, label, tr } from './i18n.js';

// These are persistent UI panels. The scene, chat, multiplayer feed, captain
// names, item grid, wallets and per-frame HUD counters are outside the scope.
const panels = [
  'title','pause','loading','dk-cover','ctl-ov','pvp-entry','pvp-offer','pvp-menu',
  'waves-entry','gameover','acct-login','acct-setpw',
  'profile','save-nudge','story-card','story-obj','story-ban','island-shop','inv-panel',
  'btn-showhud','spec-btns','btn-sound','btn-pause','btn-cam','btn-full',
  'harbor-tut','ht-inv-hint','seas-crowded','pvp-harbor','faq','isle-map','pv-return'
];
const fixed = '#controls,#hud-gold .label,#hud-top .label,#captain,#pvp-dead h2,#pvp-dead-menu,' +
  '#pvp-dead-t,#pvp-harbor-spec,' +
  '#pvp-afk,#rotate,#spec-showhud,#spec-tip,#spec-board .sb-title,' +
  '#waves-skins,#spec-prev,#spec-next';
const skip = [
  'svg','script','style','textarea','kbd','output','canvas','[contenteditable]','[translate=no]',
  '.pfp-language','.ctl-key','[data-ctl]','.pk-captain','.board li:not(.empty)','.acct-name',
  '.acct-who b','.acct-ok b','#pf-name','#captain-name','#gold','#wallet-short','#pf-wallet-state',
  '#pvp-board','#pvp-kd','#pvp-skins','#pvp-party-t','#ca-line','.token-row','#go-pay','#we-skins',
  '.cn-name','.iv-grid','.iv-mt','.ip-tip','.ip-item','.ishop-grid','.ishop-purse','.sc-n','.sc-pf',
  '.so-o','.so-h','.so-step','.so-meta','[data-player]','.pfp-chat','.im-status','.im-buildings',
  '.im-chart-route','#pvp-arena-n','#hb-srv-name','#hb-srv-count',
  '.sc-q','.sc-ob','.sc-journal li','.sc-log div','#wc-addr','#pf-wallet-summary'
].join(',');
const originals = new WeakMap();
const attrs = ['title','aria-label','placeholder'];
function paint(node, field, current) {
  if (!current?.trim()) return;
  const old = originals.get(node)?.[field];
  const source = old?.painted === current ? old.source : current;
  const key = source.trim();
  const value = label(key);
  const next = value === key ? source : source.replace(key, () => value);
  if (next === current) return;
  if (!originals.has(node)) originals.set(node, Object.create(null));
  originals.get(node)[field] = { source, painted: next };
  if (field === 'data') node.data = next;
  else node.setAttribute(field, next);
}
function translate(node) {
  if (node.nodeType === 3) { paint(node, 'data', node.data); return; }
  if (node.nodeType !== 1 || node.matches(skip)) return;
  for (const attr of attrs) if (node.hasAttribute(attr)) paint(node, attr, node.getAttribute(attr));
  for (const child of node.childNodes) translate(child);
}
const updates = new MutationObserver(records => {
  for (const r of records) {
    if (!r.target.isConnected || r.target.closest(skip)) continue;
    if (r.type === 'attributes') paint(r.target, r.attributeName, r.target.getAttribute(r.attributeName));
    else for (const n of r.addedNodes) if (n.isConnected) translate(n);
  }
});
function mount(el, watch) {
  translate(el);
  if (watch) updates.observe(el, { subtree: true, childList: true, attributeFilter: attrs });
}
// Only look for new top-level dialogs. No document-wide subtree observer or timer.
const dialogs = new MutationObserver(records => {
  for (const r of records) for (const el of r.addedNodes) {
    if (el.id && panels.includes(el.id) && el.isConnected) mount(el, true);
  }
});
const selectors = [];
let selection = savedLanguage(), changeId = 0, manualPending = 0, systemQueued = false;
function redraw(id, choice) {
  selection = choice;
  document.documentElement.lang = id;
  dialogs.disconnect();
  updates.disconnect();
  for (const select of selectors) {
    select.value = choice;
    select.labels[0].querySelector('span').textContent = tr('Language');
    select.options[0].textContent = select.id === 'pfp-lang-settings' ? languages[id] + ' · ' + tr('System default') : tr('System default');
    select.parentElement.querySelector('small').hidden = true;
  }
  for (const key of panels) {
    const el = document.getElementById(key);
    if (el) mount(el, id !== 'en');
  }
  document.querySelectorAll(fixed).forEach(translate);
  const respawn = document.getElementById('pvp-dead-t');
  if (respawn) translate(respawn.parentElement);
  if (id !== 'en') dialogs.observe(document.body, { childList: true });
}
async function choose(choice, save) {
  const n = ++changeId;
  if (save) manualPending = n;
  const applied = await setLanguage(choice, save);
  if (manualPending === n) {
    manualPending = 0;
    const followSystem = systemQueued && selection === 'auto';
    systemQueued = false;
    if (followSystem && n === changeId) await setLanguage('auto', false);
  }
  if (applied || n !== changeId) return;
  for (const select of selectors) {
    select.value = selection;
    const status = select.parentElement.querySelector('small');
    status.textContent = tr('Language unavailable. Try again.');
    status.hidden = false;
  }
}
for (const host of document.querySelectorAll('.pfp-language')) {
  const select = host.querySelector('select');
  select.add(new Option('System default', 'auto'));
  for (const [code, name] of Object.entries(languages)) {
    const opt = new Option(name, code);
    opt.lang = code;
    select.add(opt);
  }
  select.addEventListener('change', () => choose(select.value, true));
  select.addEventListener('keydown', e => {
    e.stopPropagation(); // Language controls must never steer or fire.
    if (e.code !== 'Escape' || e.defaultPrevented || e.isComposing || select.id !== 'pfp-lang-settings') return;
    try { if (select.matches(':open')) return; } catch {} // Let the browser dismiss its own option list first.
    const pause = select.closest('#pause');
    if (!pause || pause.classList.contains('hidden')) return;
    e.preventDefault();
    pause.querySelector('#btn-resume')?.click();
  });
  for (const event of ['pointerdown','touchstart','mousedown']) {
    select.addEventListener(event, e => e.stopPropagation(), { passive:true });
  }
  selectors.push(select);
  host.hidden = false;
}
onLanguageChange(redraw);
addEventListener('languagechange', () => {
  // A system change must never supersede an explicit player selection
  // while its optional dictionary is loading.
  if (manualPending) { systemQueued = true; return; }
  if (selection === 'auto') choose('auto', false);
});
const initial = selection;
selection = 'en';
choose(initial, false);
