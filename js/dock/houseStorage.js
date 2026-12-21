// Pure cottage-chest transfer helpers (no Three.js). Used by js/dock/houses.js + unit tests.
// [t1709u] Drag full stack / split stack — merging into an existing stack in a FULL chest
// uses 0 extra slots and MUST succeed.

export function isStackable(item) {
  return typeof item === 'string' && !item.startsWith('wpn:');
}

export function chestCanAccept(items, slots, item) {
  const list = Array.isArray(items) ? items : [];
  const cap = slots | 0;
  if (isStackable(item) && list.some((x) => x.item === item)) return true;
  return list.length < cap;
}

/** Deposit qty of item into chest. Returns { ok, items, why?, slot? }. Weapons (wpn:*) never stack — one unit per slot. */
export function applyChestStore(items, slots, item, qty, meta = null) {
  const q0 = Math.max(1, Math.min(999, Math.floor(Number(qty) || 0)));
  if (!item || !q0) return { ok: false, items: items || [], why: 'bad store' };
  const list = (items || []).map((x) => ({ ...x }));
  const cap = slots | 0;
  const metaObj = meta && typeof meta === 'object' ? { ...meta } : undefined;
  if (isStackable(item)) {
    const stack = list.find((x) => x.item === item);
    if (stack) { stack.qty = (stack.qty | 0) + q0; return { ok: true, items: list, slot: stack.slot }; }
    if (list.length >= cap) return { ok: false, items: list, why: 'chest full' };
    let slot = 0; const used = new Set(list.map((x) => x.slot));
    while (used.has(slot)) slot++;
    if (slot >= cap) return { ok: false, items: list, why: 'chest full' };
    const row = { slot, item, qty: q0 }; if (metaObj) row.meta = metaObj;
    list.push(row);
    return { ok: true, items: list, slot };
  }
  // [v329] wpn:* — never merge; deposit one qty=1 row per unit into free slots
  let placed = 0, first = null, left = q0;
  while (left > 0) {
    if (list.length >= cap) break;
    let slot = 0; const used = new Set(list.map((x) => x.slot));
    while (used.has(slot)) slot++;
    if (slot >= cap) break;
    const row = { slot, item, qty: 1 }; if (metaObj) row.meta = { ...metaObj };
    list.push(row);
    if (first == null) first = slot;
    placed++; left--;
  }
  if (!placed) return { ok: false, items: list, why: 'chest full' };
  return { ok: true, items: list, slot: first, qty: placed };
}

/** Withdraw qty from a chest slot. Returns { ok, items, taken?, why? }. */
export function applyChestTake(items, slot, qty) {
  const list = (items || []).map((x) => ({ ...x }));
  const row = list.find((x) => x.slot === (slot | 0));
  if (!row) return { ok: false, items: list, why: 'empty slot' };
  const q = Math.max(1, Math.min(row.qty | 0, Math.floor(Number(qty) || 0)));
  if (!q) return { ok: false, items: list, why: 'bad take' };
  row.qty -= q;
  const taken = { item: row.item, qty: q };
  if (row.meta) taken.meta = {...row.meta};
  return { ok: true, items: list.filter((x) => (x.qty | 0) > 0), taken };
}

export function filterCat(item, cat) {
  if (!cat || cat === 'all') return true;
  const k = String(item || '');
  if (cat === 'weapons') return k.startsWith('wpn:');
  if (cat === 'loot') return k.startsWith('fish:') || k.startsWith('val:');
  if (cat === 'resources') return k.startsWith('dup:') || (!k.startsWith('wpn:') && !k.startsWith('fish:') && !k.startsWith('val:'));
  return true;
}

// The service aggregates holdings by key. A musket instance carries its own
// fittings, so resolving a duplicate by display index would move the wrong gun.
export function expandWeapons({items, equipped = {}, flags = {}, guns = [], parrots = []}) {
  const rows = [];
  const bag = new Map();
  for (const gun of guns || []) {
    if (!gun?.item || !gun.gid || !['equip', 'bag'].includes(gun.place)) continue;
    if (!bag.has(gun.item)) bag.set(gun.item, []);
    bag.get(gun.item).push(gun);
  }
  for (const entry of items) {
    const {item, qty} = entry;
    if (typeof item !== 'string' || !Number.isSafeInteger(qty) || qty < 1 || item.startsWith('map:')) continue;
    const free = Math.max(0, Math.min(qty, entry.tradeable ?? qty) - (flags.test_only_lock ? (entry.kit || 0) : 0));
    if (isStackable(item)) {
      const pet = item.startsWith('par:') && parrots?.find(p => p.id === item.slice(4));
      rows.push({...entry, available: free, ...(pet ? {pet} : {})});
      continue;
    }
    const copies = bag.get(item) || [];
    const equippedGun = copies.find(g => g.place === 'equip');
    const stowed = copies.filter(g => g.place === 'bag');
    const worn = Object.values(equipped).includes(item) || !!equippedGun;
    const gunKey = item.startsWith('wpn:musket:');
    for (let i = 0; i < qty; i++) {
      const equipped = !!worn && i === 0;
      const gun = equipped ? equippedGun : stowed[i - Number(worn)];
      const row = {...entry, qty: 1, equipped, available: free > 0 ? 1 : 0};
      if (gun) {
        row.gid = gun.gid;
        row.meta = { ...entry.meta, gid: gun.gid, acc: {...gun.acc} };
      }
      // Legacy untracked single muskets can still use house_store. Never guess
      // among multiple copies, and never silently downgrade an invalid gun ID.
      if (gunKey && ((!gun && (qty > 1 || copies.length)) || (gun && !/^[a-f\d-]{36}$/i.test(gun.gid)))) {
        row.blocked = 'This musket needs a fresh fittings check. Refresh storage.';
      }
      if (worn && !gunKey && !equipped) row.blocked = 'Unequip this sword before storing a matching copy.';
      rows.push(row);
    }
  }
  return rows;
}

export function storageRows({bag, house, locks, maxMove, canTake}) {
  const chest = house.items.map(s => ({
    ...s, gid: s.meta?.gid ?? s.gid, limit: Math.min(maxMove(s.item), s.qty),
    locked: locks.has(s.item), blocked: canTake(s, 1) ? '' : 'Backpack full. Store an item to free a slot.',
  }));
  return {
    chest,
    bag: bag.map(row => {
      const {item, available} = row;
      const locked = locks.has(item);
      let blocked = row.blocked || '';
      if (row.equipped) blocked = 'Equipped. Unequip in Inventory first.';
      else if (locked) blocked = 'Protected. Unlock in Inventory first.';
      else if (!/^(fish|val|wpn|dup):/.test(item)) blocked = 'This item stays in your backpack.';
      else if (!available) blocked = 'This copy cannot be stored.';
      else if (!blocked && !chestCanAccept(chest, house.slots, item)) blocked = 'Storage full. Withdraw an item to free a slot.';
      return { ...row, locked, blocked, limit: Math.min(available, maxMove(item)) };
    }),
  };
}

const rejected = error => ({ok: false, error});
const changed = () => rejected('Storage changed. Check the items and try again.');

function serverFailure(reply) {
  if (reply?.full || /backpack full/i.test(reply?.error || '')) return 'Backpack full. Make room and try again.';
  const messages = {
    'chest full': 'Storage full. Withdraw an item to free a slot.',
    'equipped': 'Unequip this item in Inventory first.',
    'closed': 'Storage is temporarily closed.',
    'slow down': 'Wait a moment before moving more items.',
    'not owned': 'You no longer own this cottage.',
    'not enough gold': 'Not enough Booty for this upgrade.',
    'not enough booty': 'Not enough Booty for this upgrade.',
    'max slots': 'This chest is at maximum capacity.',
  };
  return messages[String(reply?.error || '').toLowerCase()] || 'Change unconfirmed. Check your refreshed items before trying again.';
}

// One session per storage overlay. Reads use an epoch and snapshot identity.
// Writes serialize even across a close and reopen. Only a confirmed server
// response may replace a live chest or debit the wallet.
export function createStorageSession({view, who, api, readBag, makeState, saveChest, settle, flush, requestId, getGold, preferences}) {
  let active = null, pending = null, state = null, serial = 0;
  let lastUpgrade;
  function current(ctx) {
    if (!ctx || active !== ctx) return false;
    if (ctx.who === who()) return true;
    state = null;
    view.error('Pirate changed. Refresh storage for the current pirate.');
    return false;
  }
  const valid = (h, id) => !!h && (!h.cottage || h.cottage === id)
    && Number.isSafeInteger(h.slots) && h.slots > 0 && h.slots <= 120 && Array.isArray(h.items)
    && h.items.every(r => r && typeof r.item === 'string' && Number.isSafeInteger(r.slot)
      && r.slot >= 0 && r.slot < h.slots && Number.isSafeInteger(r.qty) && r.qty > 0);
  async function refresh(ctx = active, confirmed = null) {
    if (!current(ctx)) return;
    const token = ++serial;
    state = null;
    if (!confirmed && !pending) view.loading();
    try {
      const [inventory, houses] = await Promise.all([readBag(), confirmed || api('house_state')]);
      if (!current(ctx) || token !== serial) return;
      const house = confirmed ? confirmed.house : houses?.owned?.[ctx.id];
      if (!inventory?.ok || !Array.isArray(inventory.items) || !houses?.ok || !valid(house, ctx.id)) throw Error();
      const serverOwner = confirmed ? ctx.owner : houses.owner === true;
      ctx.owner = serverOwner;
      const next = makeState(ctx.id, inventory, house, serverOwner, preferences(ctx.who));
      if (!confirmed) ctx.upgradePrice = serverOwner ? 0 :
        Number.isSafeInteger(houses.upgrade) && houses.upgrade >= 0 ? houses.upgrade : next.upgradePrice;
      saveChest(ctx.id, house);
      state = {...next, upgradePrice: ctx.upgradePrice, who: ctx.who, id: ctx.id, gold: getGold()};
      view.show(state);
    } catch {
      if (current(ctx) && serial === token) {
        state = null;
        view.error(confirmed ? 'Change saved. Refresh to see your latest items.' : 'Could not load both inventories. Refresh to try again.');
      }
    }
  }
  async function open(id) {
    const ctx = active = {id, who: who()};
    state = null;
    if (pending) { view.loading(); await pending; }
    return refresh(ctx);
  }
  function close() { ++serial; active = state = null; view.hide(); }
  const retry = () => pending ? pending : active ? open(active.id) : null;

  async function perform(ctx, request) {
    const {id, item, side, slot, gid, qty, upgrade} = request;
    const before = state;
    let saved = null;
    try {
      let result;
      if (upgrade) {
        if (before.ship || before.slots >= before.maxSlots) return rejected('No further upgrades available.');
        if (getGold() < before.upgradePrice) return rejected('Not enough Booty for this upgrade.');
        // Never spend against a stale quote if another session already upgraded.
        const [pushed, check] = await Promise.all([flush(), api('house_state')]);
        if (pushed?.ok === false) return rejected('Could not sync Booty. Retry before upgrading.');
        if (!current(ctx) || state !== before) return changed();
        if (!check?.ok || check.owned?.[id]?.slots !== before.slots || (check.owner === true) !== ctx.owner
            || (!ctx.owner && check.upgrade != null && check.upgrade !== before.upgradePrice)) {
          await refresh(ctx);
          return changed();
        }
        // If the reply is lost, the same quote reuses its idempotency key.
        const quote = JSON.stringify([ctx.who, id, before.slots, before.upgradePrice]);
        if (lastUpgrade?.quote !== quote) lastUpgrade = {quote, req: requestId()};
        result = await api('house_upgrade', {cottage: id, req: lastUpgrade.req});
      } else {
        const row = side === 'bag'
          ? before.bag.find(r => r.item === item && (r.gid ?? null) === (gid ?? null) && !r.equipped)
          : side === 'chest' && before.chest.find(r => r.slot === slot && r.item === item && (r.gid ?? null) === (gid ?? null));
        if (!row) return changed();
        if (row.blocked) return rejected(row.blocked);
        if (!Number.isSafeInteger(qty) || qty < 1 || qty > row.limit || qty > row.qty) return rejected('Choose a valid quantity.');
        if (side === 'bag') {
          if (preferences(ctx.who).locks.has(item)) return rejected('Protected. Unlock in Inventory first.');
          result = await api('house_store', {cottage: id, item, qty, ...(gid && item.startsWith('wpn:musket:') ? {gid} : {})});
        } else {
          // The take endpoint accepts a physical slot only. Recheck its contents
          // before sending so stale listings cannot withdraw a replacement item.
          const check = await api('house_state');
          if (!current(ctx) || state !== before) return changed();
          const now = check?.owned?.[id]?.items?.find(r => r.slot === slot);
          if (!check?.ok || now?.item !== item || now.qty !== row.qty || (now.meta?.gid ?? now.gid ?? null) !== (gid ?? null)) {
            await refresh(ctx);
            return changed();
          }
          result = await api('house_take', {cottage: id, slot, qty});
        }
      }
      if (ctx.who !== who()) { current(ctx); return changed(); }
      if (!result?.ok) {
        await refresh(ctx);
        return rejected(serverFailure(result));
      }
      saved = result;
      if (upgrade) { lastUpgrade = null; settle(result); }
      if (current(ctx)) await refresh(ctx, valid(result.house, id) ? result : null);
      else await readBag(); // Refresh the hotbar even if the player closed the panel.
      if (!upgrade && ((result.item && result.item !== item) || (result.qty != null && result.qty !== qty)))
        return rejected('The server returned a different move. Review the refreshed items.');
      return {ok: true};
    } catch {
      if (current(ctx)) await refresh(ctx);
      return saved ? {ok: true} : rejected(serverFailure(null));
    }
  }
  function send(request) {
    if (pending) return Promise.resolve(rejected('Finishing the previous change.'));
    const ctx = active;
    if (!current(ctx) || !state || request.id !== ctx.id) return Promise.resolve(changed());
    pending = perform(ctx, request).finally(() => { pending = null; });
    return pending;
  }
  return {
    open, close, retry, transfer: move => send({...move, upgrade: false}), upgrade: id => send({id, upgrade: true}),
    get state() { return state; }, get busy() { return !!pending; },
  };
}
