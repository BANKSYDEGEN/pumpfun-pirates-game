// Local movement proof for the temple trap run. This is gameplay UX, not an
// inventory or reward authority: the existing chest and quest own all rewards.
export const JUNGLE_RUN = Object.freeze({
  x: 45, y: 30, entry: -440.2, exit: -463.15, altar: -466.6,
  gates: Object.freeze([-442.5, -448.6, -454.9, -461.65]),
});
export const JUNGLE_CHEST_ID = 'jungle_ruin_chest';
export const JUNGLE_LOCK_NOTE = 'THE RUIN CHEST IS SEALED<br><small>Enter at the trap corridor and pass each brass band before returning to the chest.</small>';

// The player capsule overlaps at least one slab on either side of this
// narrow seam. Airborne traversal is handled separately and still works.
export function touchesBrittleSlab(offset, side) {
  return Number.isFinite(offset) && (side === 1 || side === -1) && offset * side >= -.13;
}

export function createJungleRun(spec = JUNGLE_RUN) {
  let stage = -1, last = -Infinity, previous = null;
  const good = (p) => p && [p.x,p.y,p.z].every(Number.isFinite);
  // A normal 1.1 m jump between the slabs stays in the run volume.
  // Only floor contact can advance a band; the roof remains outside.
  const inRoom = (p) => Math.abs(p.x-spec.x) < 3.0 && p.z <= spec.entry+2.4 && p.z >= spec.altar-2.6
    && p.y > spec.y-.85 && p.y < spec.y+(p.grounded ? .85 : 1.2);
  const onSlab = (p) => p.grounded && Math.abs(p.y-spec.y) < .65 && Math.abs(p.x-spec.x) <= 2.05;
  function reset() { stage=-1; last=-Infinity; previous=null; }
  function tick(p,t) {
    if (!good(p) || !Number.isFinite(t) || !inRoom(p)) { reset(); return; }
    if (previous && (t < last || t-last>2 || Math.hypot(previous.x-p.x,previous.z-p.z)>2.8)) reset();
    const lastZ = previous?.z ?? p.z;
    last=t; previous={x:p.x,z:p.z};
    if (!onSlab(p)) {
      // Airborne moves below the roof are allowed, but do not count as a gate.
      return;
    }
    if (Math.abs(p.z-spec.entry) <= 1.25) { stage=0; return; }
    if (stage<0 || p.z > lastZ+0.05) return;
    if (stage<spec.gates.length && Math.abs(p.z-spec.gates[stage]) <= .85) stage++;
    if (stage===spec.gates.length && p.z<=spec.exit) stage++;
  }
  const opened = () => stage>spec.gates.length;
  function canOpen(t,p=null) {
    return opened() && Number.isFinite(t) && t>=last && t-last<2 && (!p || (good(p) && inRoom(p) && onSlab(p) && p.z<spec.exit));
  }
  return { tick, reset, canOpen, get progress(){ return Math.max(0,Math.min(stage,spec.gates.length)); } };
}
export const jungleRun = createJungleRun();
