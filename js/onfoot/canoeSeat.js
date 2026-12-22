// One pose/bench placement path for captains and NPC crew, local and remote.
import * as THREE from 'three';
export const CANOE_CREW_BENCHES = [-.55, -1.60];
const hipAt = new THREE.Vector3(), canoeOffset = new THREE.Vector3();
export function canoeHipY(obj) {
  let hip = null;
  obj.traverse(o => { if (o.isBone && o.name === 'root') hip = o; });
  // getWorldPosition resolves this bone and its ancestors. Updating every
  // other bone, outfit, prop and name tag here can't affect the seat fit.
  // Keep the original traversal order to handle rigs with multiple roots.
  return hip ? obj.worldToLocal(hip.getWorldPosition(hipAt)).y : null;
}
export function alignRemoteCanoe(obj, boat) {
  const localY = canoeHipY(obj);
  const h = localY == null ? .8 : localY * obj.scale.y;
  boat.visible = true;
  boat.quaternion.copy(obj.quaternion);
  boat.position.copy(obj.position).add(canoeOffset.set(0, h - .425, -.55).applyQuaternion(obj.quaternion));
}
export function seatCanoeRider(actor, boat, z, dt) {
  const obj = actor?.object; if (!obj || !boat) return;
  obj.userData.canoeSeat = true; actor.update?.(dt, 0, 'canoe');
  const h = canoeHipY(obj) ?? .8;
  boat.updateWorldMatrix(true, false);
  obj.position.set(0, .425 - h * obj.scale.y, z).applyMatrix4(boat.matrixWorld);
  obj.visible = true; obj.rotation.order = 'YXZ'; obj.quaternion.copy(boat.quaternion);
}
