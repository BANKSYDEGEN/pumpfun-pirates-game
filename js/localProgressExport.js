// A private, read-only copy of this browser's last saved progress.
// This is a support/recovery reference, not a signed receipt or import.
const keys=['pfp_pvp_save_v1','pfp_pvp_dk_v1','pfp_acct_v1','pfp_pvp_session_v1','pfp_legacy_logout_v1'];
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const profileKeys=new Set(['v','gold','levels','skins','gear','gearOwned','rev','prestige','stats','updated']);
const statsKeys=new Set(['kills','deaths','botKills','harborKills','bossKills','batteryHits']);
const numericGear=new Set(['hatColor','crewhatColor','crewcapeColor','crewpantsColor','crewbootsColor','crewoutfitColor','v6legacy']);
export function localProgressCopy(storage,{levels,skins,gearSlots,build},now=()=>new Date().toISOString()){
 const read=()=>keys.map(k=>storage.getItem(k));
 const before=read();
 if(before[4]!==null)throw Error('Account switch pending. Keep this browser open and retry once the switch is confirmed.');
 if(typeof before[0]!=='string'||!before[0].length)throw Error('No local progress copy is available yet.');
 if(before[0].length>2000000)throw Error('Local save too large to verify safely. Keep it on this device.');
 let raw;
 try{raw=JSON.parse(before[0]);}catch{throw Error('Local save is unreadable. Keep this browser data.');}
 const current=raw?.profiles?.device;
 if(!object(current)||!integer(current.gold)||!object(current.levels))throw Error('No readable local captain save is available. Keep this browser data.');
 const profile={},validLevels=new Set(levels),validSkins=new Set(skins);
 let omitted=0;
 for(const [k,v] of Object.entries(current)){
  if(!profileKeys.has(k)){omitted++;continue;}
  if(['v','gold','rev','prestige','updated'].includes(k)){
   if(integer(v))profile[k]=v;else omitted++;continue;
  }
  if(k==='levels'||k==='stats'){
   if(!object(v)){omitted++;continue;}
   const allowed=k==='levels'?validLevels:statsKeys,d={};
   for(const [a,b] of Object.entries(v))if(allowed.has(a)&&integer(b))d[a]=b;else omitted++;
   profile[k]=d;continue;
  }
  if(k==='skins'){
   if(!object(v)){omitted++;continue;}
   const d={};
   for(const [a,b] of Object.entries(v)){
    if(a==='equipped'&&validSkins.has(b))d.equipped=b;
    else if(a==='owned'&&Array.isArray(b)){d.owned=b.filter(x=>validSkins.has(x));omitted+=b.length-d.owned.length;}
    else omitted++;
   }
   profile.skins=d;continue;
  }
  if(k==='gear'){
   if(!object(v)){omitted++;continue;}
   const d={};
   for(const [a,b] of Object.entries(v)){
    if(own(gearSlots,a)&&gearSlots[a].includes(b)||numericGear.has(a)&&integer(b))d[a]=b;else omitted++;
   }
   profile.gear=d;continue;
  }
  if(k==='gearOwned'){
   if(!Array.isArray(v)){omitted++;continue;}
   profile.gearOwned=v.filter(x=>{
    if(x==='*')return true;
    if(typeof x!=='string')return false;
    const s=x.replace(/^gear:/,''),parts=s.split(':');
    return parts.length===2&&own(gearSlots,parts[0])&&gearSlots[parts[0]].includes(parts[1]);
   });
   omitted+=v.length-profile.gearOwned.length;
  }
 }
 // Never include a different stored wallet profile, raw journal, name,
 // device key, login token, pending receipt or any other arbitrary fields.
 // Fail if this browser switched accounts or rewrote the snapshot mid-read.
 const after=read();
 if(before.some((value,i)=>value!==after[i]))throw Error('Local save changed while making the copy. Retry.');
 return {format:'pfp-local-progress-copy-v1',build,exportedAt:now(),localSnapshotOnly:true,notForAutomaticImport:true,omittedFields:omitted,profile};
}

// A tab owns only the account/device scope it loaded. No credentials leave this closure.
export function createAccountPageGuard(storage){
 const read=()=>{try{const raw=storage.getItem('pfp_acct_v1'),dk=storage.getItem('pfp_pvp_dk_v1');if(raw===null)return {token:null,dk};const token=JSON.parse(raw)?.token;return typeof token==='string'&&token.length?{token,dk}:null;}catch{return null;}};
 let page=read();const matches=(a,b)=>!!a&&!!b&&a.token===b.token&&a.dk===b.dk;
 const samePage=()=>{const now=read();if(page&&now&&page.token===null&&page.dk===null&&now.token===null)page=now;return matches(page,now);};
 return {samePage,request(){if(!samePage())return ()=>false;const issued=read();return ()=>samePage()&&matches(issued,read());},adopt(){page=read();return !!page;}};
}
// Preserve only whitelisted progress, never tokens, identity, receipts or a restore path.
export function accountRecoveryCopy(profiles,schema,now=()=>new Date().toISOString()){
 const copies=[],seen=new Set();for(const p of profiles.slice(0,3)){if(!p)continue;try{const raw=JSON.stringify({profiles:{device:p}}),copy=localProgressCopy({getItem:k=>k==='pfp_pvp_save_v1'?raw:null},schema,now),tag=JSON.stringify(copy.profile);if(!seen.has(tag)){seen.add(tag);copies.push(copy);}}catch{}}
 return copies.length?{format:'pfp-unconfirmed-account-copy-v1',localSnapshotOnly:true,notForAutomaticImport:true,snapshots:copies}:null;
}
