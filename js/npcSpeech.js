// NPC reactions only. No access to avatars, emotes, network chat, microphones or free text.
// The left side identifies a character interaction. The right side is an approved local
// recording, never a URL supplied by another player. Missing lines stay text-only.
const clips = Object.freeze({
  'voyage.shirt': 'redcoat',
  'voyage.pickup': 'bea',
  'voyage.turnin': 'approving',
  'voyage.wages': 'dock',
  'voyage.pit': 'ring',
  'voyage.hunt': 'warning',
  'story.redcoat': 'redcoat',
  'story.ned': 'dock',
  'keeper.pets': 'purchase',
  'keeper.swords': 'purchase',
  'keeper.muskets': 'purchase',
  'keeper.musket_upgrades': 'shipwright',
  'keeper.shipwright': 'shipwright',
});

let engine, active = null;
const cache = new Map(), recent = new Map();
export function connectNpcSpeech(audio) {
  endNpcLine();
  engine = audio;
  cache.clear();
  recent.clear();
}
export const activeNpc = () => active?.key ?? null;
export function endNpcLine(scope) {
  const old = active;
  if (!old || (scope && old.scope !== scope)) return;
  active = null;
  clearTimeout(old.timer);
  old.controller?.abort();
  if (old.source) {
    old.source.onended = null;
    try { old.source.stop(); } catch {}
  }
}

// One interruptible foreground line, decoupled from gameplay. Closing the relevant
// panel invalidates downloads and uncancellable Web Audio decodes as well as playback.
export async function npcLine(scope, cue, valid = null) {
  const key = scope + '.' + cue;
  if (!Object.hasOwn(clips, key)) return false;
  const id = clips[key];
  let job;
  try {
    if (!engine?.enabled() || (valid && !valid())) return false;
    if (active?.key === key) return false;
    const now = performance.now();
    const cooling = now - (recent.get(id) ?? -Infinity) < 8000;
    if (active) endNpcLine();
    if (cooling) return false;
    job = { key, scope };
    active = job;
    let buf = cache.get(id);
    if (!buf) {
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      job.controller = controller;
      job.timer = setTimeout(() => { if (active === job) endNpcLine(); }, 1600);
      const response = await fetch('./assets/audio/npc/' + id + '.mp3', {signal: controller?.signal, priority: 'low'});
      if (active !== job) return false;
      if (!response.ok) throw new Error('Missing NPC clip');
      const bytes = await response.arrayBuffer();
      if (active !== job) return false;
      buf = await engine.decode(bytes);
      if (active !== job) return false;
      clearTimeout(job.timer);
      job.controller = null;
      if (!buf || !Number.isFinite(buf.duration) || buf.duration <= 0) throw new Error('Invalid NPC clip');
    }
    if (!engine.enabled() || performance.now() - now > 1600 || (valid && !valid())) {
      endNpcLine(scope);
      return false;
    }
    cache.delete(id);
    cache.set(id, buf);
    while (cache.size > (engine.small() ? 3 : 8)) cache.delete(cache.keys().next().value);
    job.source = engine.play(buf);
    job.source.onended = () => { if (active === job) { clearTimeout(job.timer); active = null; } };
    if (valid) {
      const check = () => {
        if (active !== job) return;
        try { if (!engine.enabled() || !valid()) { endNpcLine(scope); return; } } catch { endNpcLine(scope); return; }
        job.timer = setTimeout(check, 100);
      };
      job.timer = setTimeout(check, 100);
    }
    recent.set(id, performance.now());
    return true;
  } catch {
    if (job && active === job) endNpcLine(scope);
    return false;
  }
}
