// Text only. English source strings are also the fallback keys. Never rewrite
// RPCs, inventory IDs, input values, user names or chat to change languages.
export const languages = Object.freeze({
  en: 'English', id: 'Bahasa Indonesia', de: 'Deutsch', es: 'Español', fr: 'Français',
  it: 'Italiano', 'pt-BR': 'Português (Brasil)', tr: 'Türkçe', ru: 'Русский',
  ja: '日本語', ko: '한국어', 'zh-Hans': '简体中文', 'zh-Hant': '繁體中文'
});
export const languageKey = 'pfp_language_v1';
export function resolveLanguage(tags = []) {
  for (const tag of tags) {
    const [base, ...parts] = String(tag).replaceAll('_','-').toLowerCase().split('-');
    if (base === 'in') return 'id'; // Legacy Indonesian locale.
    if (base === 'pt') return 'pt-BR';
    if (base === 'zh') {
      // An explicit writing system takes precedence over the region.
      if (parts[0] === 'hant') return 'zh-Hant';
      if (parts[0] === 'hans') return 'zh-Hans';
      return ['hk','mo','tw'].includes(parts[0]) ? 'zh-Hant' : 'zh-Hans';
    }
    if (Object.hasOwn(languages, base)) return base;
  }
  return 'en';
}
export function savedLanguage() {
  try {
    const id = localStorage.getItem(languageKey);
    if (Object.hasOwn(languages, id)) return id;
  } catch {} // Private browsing may block storage.
  return 'auto';
}
let active = 'en', words = new Map(), campaignWords = new Map(), request = 0;
const listeners = new Set();
// First-visit imports may finish before the worker claims this page. On that
// transition, warm only packs the player has already loaded successfully.
const loadedBeforeControl = new Set();
const sw = typeof window !== 'undefined' ? navigator.serviceWorker : null;
function warmLoadedLanguages() {
  if (!sw?.controller) return;
  for (const id of loadedBeforeControl) {
    fetch(new URL('./languages/' + id + '.js', import.meta.url)).catch(() => {});
  }
  loadedBeforeControl.clear();
}
sw?.addEventListener('controllerchange', warmLoadedLanguages);

export const language = () => active;
export function onLanguageChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export async function setLanguage(choice, persist = true) {
  if (choice !== 'auto' && !Object.hasOwn(languages, choice)) return false;
  const id = choice === 'auto' ? resolveLanguage(navigator.languages?.length ? navigator.languages : [navigator.language]) : choice;
  const ticket = ++request;
  const uncontrolled = id !== 'en' && sw && !sw.controller;
  let next, nextCampaign;
  try {
    const pack = id === 'en' ? null : await import('./languages/' + id + '.js');
    next = new Map(pack?.default || []);
    // Optional named export: old cached dictionaries still fall back to English.
    // Keep campaign copy separate from the shared UI dictionary.
    nextCampaign = new Map(pack?.campaign || []);
  } catch (err) {
    if (ticket === request) console.warn('[language] Could not load', id, err);
    return false;
  }
  if (uncontrolled) { loadedBeforeControl.add(id); warmLoadedLanguages(); }
  if (ticket !== request) return false;
  if (persist) {
    try {
      if (choice === 'auto') localStorage.removeItem(languageKey);
      else localStorage.setItem(languageKey, id);
    } catch {} // Session choice still works.
  }
  active = id;
  words = next;
  campaignWords = nextCampaign;
  for (const fn of listeners) fn(id, choice);
  return true;
}
export function tr(source) {
  if (active === 'en' || typeof source !== 'string' || !source) return source;
  const key = source.toLowerCase();
  const value = words.get(key);
  if (!value) return source;
  if (source !== source.toUpperCase()) return value;
  return active === 'tr' ? value.toLocaleUpperCase('tr') : value.toUpperCase();
}
// Campaign authored display text only; never use translated values as rule IDs.
// Whole templates preserve named slots and grammar across writing systems.
export function campaignTr(source, slots = null) {
  if (typeof source !== 'string' || !source) return source;
  const found = campaignWords.get(source.toLowerCase());
  let value = found ?? tr(source);
  if (found && source === source.toUpperCase()) value = active === 'tr' ? found.toLocaleUpperCase('tr') : found.toUpperCase();
  if (slots) value = value.replace(/\{([\w-]+)\}/g, (whole, key) => Object.hasOwn(slots,key) ? String(slots[key]) : whole);
  return value;
}
// Only pass game-authored labels, never a chat message or other free text.
export function label(source) {
  if (active === 'en' || !source) return source;
  const exact = tr(source);
  if (exact !== source) return exact;
  // Generated title counts, quality, and hint text retain server numbers and
  // input bindings. Keep the English value in the UI binding for switching back.
  if (/^⚔ \d+\/\d+ in arena · ⚓ \d+ in queue/.test(source))
    return source.replace('in arena',tr('in arena')).replace('in queue',tr('in queue'));
  if (/^⚓ \d+ in the harbor/.test(source))
    return source.replace('in the harbor',tr('in the harbor')).replace(/(\d+) shared cop(?:y|ies)/, (_,n)=>tr('Shared servers')+' '+n);
  if (/^v\d+ · (LOW|HIGH|ULTRA)$/.test(source)) return source.replace(/[A-Z]+$/, tr);
  if (source.endsWith(' ·')) return tr(source.slice(0,-2))+' ·';
  if (/^\d+ (?:pirates?|in queue)$/.test(source)) return source.replace(/^[0-9]+ (.+)$/,(_,v)=>source.split(' ')[0]+' '+tr(v));
  const match = /^(.*?)( \([^()]*\)| · .+|!| ⇄|…)$/.exec(source);
  if (match && tr(match[1]) !== match[1]) return tr(match[1]) + match[2];
  const icon = /^([^a-z0-9]+ )(.+)$/i.exec(source);
  if (icon && tr(icon[2]) !== icon[2]) return icon[1] + tr(icon[2]);
  return source;
}
