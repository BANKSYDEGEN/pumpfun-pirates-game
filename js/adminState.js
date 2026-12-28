// PUMPFUN PIRATES · [admin-menu] the owner Admin Menu's live flags (js/adminMenu.js sets them; the game reads them through one-line hooks).
// No imports, no DOM: walker / battle / pvp / main / dock read these. Every flag is false for every player unless js/adminMenu.js turns
// it on: noclip / god / invisible only after the SERVER said owner (admin_status), frozen only after the SERVER said so (admin_my_state).
//   noclip      fly through walls / terrain on foot, no rock collision on the ship   noclipMul  1 | 2.5 | 5 speed
//   god         no damage on foot (battle.js takeHit) or at sea (pvp.js localDamage + main.js damage)
//   invisible   stateMsg sends nothing (one 'bye' went out), AI ignores you; your own pirate / ship look ghostly on your screen only
//   frozen      the SERVER froze you (pvp_admin_controls): no walking, jumping, attacking, interacting, sailing, steering or firing
export const ADM = { noclip: false, noclipMul: 1, runMul: 1, jumpMul: 1, swimMul: 1, god: false, invisible: false, frozen: false, frozenUntil: 0, onPoke: null, frozenPeers: new Set() };

// Admin movement is local to the owner and never changes shared movement constants.
export const MOVEMENT_SPEEDS = Object.freeze([1, 2, 3, 5]);
export function adminMovementMul(kind) {
  const v = kind === "run" ? ADM.runMul : kind === "jump" ? ADM.jumpMul : kind === "swim" ? ADM.swimMul : 1;
  return ADM.frozen || ADM.noclip || !MOVEMENT_SPEEDS.includes(v) ? 1 : v;
}

// Remember only personal intent, not owner proof, remote controls, or player data.
export const PERSONAL_ADMIN_DEFAULTS=Object.freeze({noclip:false,god:false,invisible:false,esp:false,aura:false,run:1,jump:1,swim:1,fly:1});
export function cleanPersonalAdmin(raw){
 const out={...PERSONAL_ADMIN_DEFAULTS};
 for(const k of ['noclip','god','invisible','esp','aura'])out[k]=raw?.[k]===true;
 if(['pirate','pilly','skeleton'].includes(raw?.skin))out.skin=raw.skin;
 // Optional for backward-compatible saves; the default remains Sun Gold.
 if(['gold','tide','sapphire','violet','ember','pearl'].includes(raw?.auraColor))out.auraColor=raw.auraColor;
 for(const k of ['run','jump','swim','fly'])if((k==='fly'?[1,2.5,5]:MOVEMENT_SPEEDS).includes(raw?.[k]))out[k]=raw[k];
 return out;
}
const personalAdminKey=scope=>'pfp-admin-personal-v1:'+scope;
export function readPersonalAdmin(scope){
 try{if(scope)return cleanPersonalAdmin(JSON.parse(globalThis.localStorage?.getItem(personalAdminKey(scope))||'null'));}catch{}
 return cleanPersonalAdmin(null);
}
export function writePersonalAdmin(scope,value){
 try{if(scope){globalThis.localStorage?.setItem(personalAdminKey(scope),JSON.stringify(cleanPersonalAdmin(value)));return true;}}catch{}
 return false;
}
