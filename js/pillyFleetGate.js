// Room geometry protocol admission, not a gameplay or economy permission.
// Missing data (including today's legacy heartbeat) always uses legacy AI.
// A server deployment must actually enforce the durable promise, not just
// emit the fields. Until then this module is deliberately dormant.
export const PILLY_FLEET_PROTOCOL=1;
const epochOK=e=>typeof e==='string'&&/^[A-Za-z0-9_-]{8,72}$/.test(e);
export function readFleetAdmission(response,copy,now){
 const a=response?.fleet_admission;
 if(response?.state!=='play'||!Number.isInteger(copy)||copy<=0||!Number.isFinite(now)||
   a?.protocol!==PILLY_FLEET_PROTOCOL||a?.copy!==copy||!epochOK(a.epoch)||
   a?.admission_locked_until_empty!==true||a?.requires_all_clients!==true||
   a?.legacy_spectators_excluded!==true)return null;
 return Object.freeze({copy,epoch:a.epoch,receivedAt:now});
}
export function peerSupportsFleet(peer,admission){
 return !!admission&&peer?.fleetProtocol===PILLY_FLEET_PROTOCOL&&peer.fleetEpoch===admission.epoch;
}
export function fleetAdmissionFresh(admission,{copy,now,heartbeatMs,grace}){
 return !!admission&&!grace&&admission.copy===copy&&Number.isFinite(now)&&Number.isFinite(heartbeatMs)&&heartbeatMs>0&&now>=admission.receivedAt&&now-admission.receivedAt<=heartbeatMs*2;
}
// Do not create any tagged geometry in the listen phase, in a room with a
// missing peer, a legacy client, mismatched epoch, or an opaque spectator.
// A sole admitted pirate may use the new fleet ONLY if the server durably
// blocks incompatible arrivals until the entire room drains.
export function canSpawnFleet({admission,copy,now,heartbeatMs,grace,n,s,peers,hasRoom,isHost,listening}){
 if(!fleetAdmissionFresh(admission,{copy,now,heartbeatMs,grace})||!Number.isInteger(n)||n<1||s!==0||
   !Array.isArray(peers)||peers.length!==n-1||listening)return false;
 if(n===1&&hasRoom||n>1&&(!hasRoom||!isHost))return false;
 return peers.every(p=>peerSupportsFleet(p,admission));
}
// A new tagged proxy may be made only for the confirmed admitted host.
// Never replace an existing bot's hull to change protocol mid-fight.
export function canReadFleetTag({admission,copy,now,heartbeatMs,grace,host}){
 return fleetAdmissionFresh(admission,{copy,now,heartbeatMs,grace})&&peerSupportsFleet(host,admission);
}
