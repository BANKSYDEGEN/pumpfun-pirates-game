import { parkedPose } from './parkPose.js';
// A move between berths is instantaneous. Validate BOTH ends against the local
// layout before accepting a position change outside normal sailing limits.
// Wire precision is 0.1 m and 0.01 rad. parkPose.js can move a large hull
// directly away from the pier (Poseidon shifts ~5.9 m at the original jetties).
function parkedAt(b, state, ship) {
  if (!b || state.v !== 0 || state.t !== 0 || !Number.isFinite(state.x) ||
      !Number.isFinite(state.z) || !Number.isFinite(state.y)) return false;
  const angle = state.y - b.yaw;
  if (!(Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) <= .006)) return false;
  const dx = state.x - b.x, dz = state.z - b.z;
  if (Math.hypot(dx, dz) <= .08) return true;
  // New hull-sized mooring is accepted only against the already-built,
  // same-configuration peer hull, not a peer-supplied beam or broad range.
  if(ship?.mesh?.userData?.walkInfo?.boardingBay?.plank){
    const expected=parkedPose(ship,b);
    if(Math.hypot(state.x-expected.x,state.z-expected.z)<=.14)return true;
  }
  if (!b.edge || !b.away) return false;
  const { x, z } = b.away;
  const along = dx*x + dz*z, across = dx*z - dz*x;
  const clearance = (b.x-b.edge.x)*x + (b.z-b.edge.z)*z;
  // Largest measured lower hull is 23.30 m wide. Allow its half-beam
  // plus the same 2 m mooring gap as parkedPose, and only wire rounding.
  const limit = Math.min(6, Math.max(0, 11.65 + 2 - clearance));
  return along >= 0 && along <= limit + .08 && Math.abs(across) <= .08;
}

export function isBerthTransfer(berths, previousId, previous, packet, ship=null) {
  if (!previousId || !packet?.dk || previousId === packet.dk ||
      !previous?.a || packet.a !== 1 || previous.l !== packet.l ||
      !Array.isArray(berths)) return false;
  const from = berths.find(b => b.id === previousId);
  const to = berths.find(b => b.id === packet.dk);
  // A fresh main-Harbor relocation is an explicit mooring, never a sailing
  // teleport. Confirm both parked endpoints, then snap the old visual away
  // rather than letting speed limiting drag it through an occupied stall.
  return !!(from?.remote || to?.remote || packet.ds===1) && parkedAt(from, previous, ship) && parkedAt(to, packet, ship);
}
