// On-foot appearance is session-only. The account progress response owns the
// unlocks. Never infer them from ship prestige, local counters, pet or PvP kills.
const DEFAULT = 'pirate';
const PILLY_GOAL = 500;
let active = DEFAULT;
// Owner-only appearance override. It is a local cosmetic choice, not a
// purchase/prestige entitlement. The menu supplies a live verified owner
// predicate, and revocation instantly falls back to normal profile skin.
let ownerPreview=null;
export const ownerFootSkin=()=>ownerPreview?.proof?.()===true?ownerPreview.id:null;
export const currentFootSkin = () => ownerFootSkin()||active;
export function setOwnerFootSkin(id,proof){
 if(id==null||id==='profile'){ownerPreview=null;globalThis.dispatchEvent?.(new Event('pfp-admin-skin'));return true;}
 if(!['pirate','pilly','skeleton'].includes(id)||typeof proof!=='function'||proof()!==true)return false;
 ownerPreview={id,proof};globalThis.dispatchEvent?.(new Event('pfp-admin-skin'));return true;
}

export function footSkinAccess(p) {
  const valid = p?.ok === true && p.enabled === true;
  const count = valid && Number.isSafeInteger(p.pillyKills) && p.pillyKills >= 0 ? p.pillyKills : null;
  // Eligibility to purchase is not ownership. v872 does not return a Pilly
  // costume entitlement; keep the costume locked until the account service
  // explicitly confirms its purchase. The proposed field is distinct from
  // pillyUnlocked (eligibility), pet ownership, and the kill counter.
  const eligible = valid && (p.pillyUnlocked === true ||
    (p.pillyUnlocked == null && count !== null && count >= PILLY_GOAL));
  const owned = valid && p.pillyCostumeOwned === true;
  return {
    pirate: true,
    skeleton: valid && p.skeletonUnlocked === true,
    pilly: owned,
    eligible, count, valid,
  };
}

// Mounted once by the profile. The existing reader coalesces simultaneous
// requests with the XP card, including its cache and account-change checks.
export function bindSkinChoice(panel, readProgress, visible, events = globalThis) {
  const buttons = [...panel.querySelectorAll('[data-foot-skin]')];
  const status = panel.querySelector('[data-skin-note]');
  let access = footSkinAccess(null), revision = 0, pending = false;
  function draw() {
    for (const button of buttons) {
      const name = button.dataset.footSkin;
      button.disabled = name !== DEFAULT && (pending || !access[name]);
      button.setAttribute('aria-pressed', String(name === active));
      const counter = access.count === null ? '500 Pilly kills' : Math.min(PILLY_GOAL, access.count) + ' / 500 kills';
      button.querySelector('small').textContent = active === name ? 'Equipped' : name === DEFAULT ? 'Equip' :
        pending ? 'Checking…' : access[name] ? 'Equip' : name === 'skeleton' ? 'Prestige 1' : access.eligible ? 'Purchase required' : counter;
    }
    status.textContent = ownerFootSkin()?'Admin skin active. Change it in My Captain.':pending ? '' : !access.valid ? 'Skin unlocks are unavailable.' :
      !access.pilly && access.eligible ? 'Pilly costume is eligible to buy; purchase verification is not available yet.' :
      !access.pilly && access.count === null ? 'Pilly kills can’t be verified yet.' : '';
    status.hidden = !status.textContent;
  }
  for (const button of buttons) {
    const name = button.dataset.footSkin;
    button.addEventListener('click', () => {
      if (button.disabled || !access[name] || !['pirate','skeleton','pilly'].includes(name)) return;
      active = name;
      draw();
    });
  }
  async function refresh() {
    const ticket = ++revision;
    pending = true;
    draw();
    let response;
    try { response = await readProgress(); } catch { response = null; }
    if (ticket !== revision) return;
    pending = false;
    access = footSkinAccess(response);
    if (!access[active]) active = DEFAULT;
    draw();
  }
  events.addEventListener('pfp-admin-skin',draw);
  events.addEventListener('pfp-xp-identity', () => {
    ownerPreview=null;
    revision++;
    pending = false;
    active = DEFAULT;
    access = footSkinAccess(null);
    draw();
    if (visible()) void refresh();
  });
  events.addEventListener('pfp-xp-refresh', () => {
    if (visible() || active !== DEFAULT) void refresh();
  });
  draw();
  return refresh;
}
