// [shore-pad] BANKSY 3:00–3:04 AM Dec 7: the sailing-to-shore-to-hull loop on a pad.
// Pure helpers (node-tested). At sea, A / Cross = auto-slow + drop anchor + enter hull (ANCHOR & HULL);
// Y / Triangle = auto-slow + drop anchor + launch canoe (ANCHOR & CANOE), from any speed.
// Cannons stay on the triggers / bumpers, so A and Y never fire a broadside. Square / X drops or weighs
// the anchor without leaving the helm, and is SET SAIL when moored. Berthed Triangle still walks ashore.
// A at a DOCK prompt still docks (promptA beats the underway fallback).

export const ANCHOR_DECEL_S = 0.4; // quick ease-out before the canoe / hatch

export function decelSpeed(v0, t, dur = ANCHOR_DECEL_S) {
  const k = Math.min(1, Math.max(0, t / dur));
  return (v0 || 0) * (1 - k) * (1 - k);
}

// What each face button should do in this state (labels match the on-screen glyphs).
export function shorePadPlan({
  docked = false, atSea = false, onFoot = false, inCanoe = false, inHull = false,
  anchored = false, canDock = false, beached = false, nearCanoe = false,
  nearShip = false, nearShore = false, hullDoor = false, hullStation = null,
  posed = false,
} = {}) {
  if (inHull) {
    if (posed) return { A: 'GET UP', B: 'GET UP', stick: 'WALK (GETS YOU UP)' };
    if (hullDoor) return { A: 'LEAVE HULL', Y: 'LEAVE HULL', B: 'INVENTORY / BACK', stick: 'WALK' };
    if (hullStation) return { A: hullStation, B: 'BACK / CLOSE', stick: 'WALK' };
    return { stick: 'WALK', B: 'INVENTORY' };
  }
  if (inCanoe) {
    if (nearShore && nearShip && !docked) return { A: 'GO TO ISLAND', X: 'RETURN TO SHIP', stick: 'PADDLE' };
    if (nearShore) return { A: 'GO TO ISLAND', stick: 'PADDLE' };
    if (nearShip && !docked) return { A: 'RETURN TO SHIP', stick: 'PADDLE' };
    return { stick: 'PADDLE' };
  }
  if (onFoot && (beached || nearCanoe)) return { A: 'BOARD CANOE', stick: 'WALK' };
  if (onFoot && nearShip && !docked) return { A: 'RETURN TO SHIP', stick: 'WALK' };
  if (docked && !onFoot) return { Y: 'GO ASHORE', A: 'ENTER HULL', X: 'SET SAIL' };
  if (atSea && !onFoot) {
    if (canDock) return { A: 'DOCK', Y: 'ANCHOR & CANOE', X: 'DROP ANCHOR', down: 'SAILS DOWN' };
    if (anchored) return { A: 'ENTER HULL', Y: 'LAUNCH CANOE', X: 'WEIGH ANCHOR' };
    return { A: 'ANCHOR & HULL', Y: 'ANCHOR & CANOE', X: 'DROP ANCHOR', down: 'SAILS DOWN' };
  }
  return {};
}

// Visual-row / column step for inventory, wardrobe, shops, storage. `items` = [{x,y,w,h}, ...],
// cur = index, dir = 'up'|'down'|'left'|'right'. Returns the next index or -1 (left the grid).
export function gridNav(items, cur, dir, { rowSlop = 18 } = {}) {
  if (!items?.length || cur < 0 || cur >= items.length) return -1;
  const cx = (r) => r.x + r.w / 2, cy = (r) => r.y + r.h / 2;
  const me = items[cur], mx = cx(me), my = cy(me);
  const sameRow = (a, b) => Math.abs((a.y ?? 0) - (b.y ?? 0)) <= rowSlop || (Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > Math.min(a.h, b.h) * 0.45);
  if (dir === 'left' || dir === 'right') {
    let best = -1, bs = Infinity;
    items.forEach((r, i) => {
      if (i === cur || !sameRow(me, r)) return;
      const dx = cx(r) - mx; if (dir === 'right' ? dx <= 2 : dx >= -2) return;
      const s = Math.abs(dx) + Math.abs(cy(r) - my) * 0.15; if (s < bs) { bs = s; best = i; }
    });
    return best;
  }
  // up / down: the nearest row in that direction, then the cell whose centre x is closest
  const sign = dir === 'down' ? 1 : -1;
  const rows = [];
  items.forEach((r, i) => {
    const rowY = r.y;
    let row = rows.find((q) => Math.abs(q.y - rowY) <= rowSlop);
    if (!row) { row = { y: rowY, idx: [] }; rows.push(row); }
    row.idx.push(i);
  });
  rows.sort((a, b) => a.y - b.y);
  const myRow = rows.findIndex((q) => q.idx.includes(cur));
  const next = myRow + sign;
  if (next < 0 || next >= rows.length) return -1;
  let best = -1, bs = Infinity;
  for (const i of rows[next].idx) {
    const s = Math.abs(cx(items[i]) - mx);
    if (s < bs) { bs = s; best = i; }
  }
  return best;
}
