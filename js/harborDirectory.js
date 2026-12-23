import { PVP_FN_URL, SUPABASE_ANON_KEY } from './config.js';
// Same public read for title and the user-opened server picker. No seat,
// player identity, private code or additional background polling.
const TTL=10000;
let cached=null, pending=null;
export function normalizePublicHarborDirectory(value){
 if(value?.ok!==true||value.cap!==8||!Number.isInteger(value.pirates)||value.pirates<0||!Array.isArray(value.copies)||value.copies.length>60)return null;
 const seen=new Set(),copies=[];let n=0;
 for(const r of value.copies){
  if(!Array.isArray(r)||r.length!==2||!Number.isInteger(r[0])||r[0]<1||r[0]>60||seen.has(r[0])||!Number.isInteger(r[1])||r[1]<1||r[1]>8)return null;
  seen.add(r[0]);n+=r[1];copies.push([r[0],r[1]]);
 }
 if(n!==value.pirates)return null;
 return {ok:true,cap:8,pirates:n,copies:copies.sort((a,b)=>a[0]-b[0])};
}
export function readPublicHarborDirectory(){
 if(cached&&Date.now()-cached.at<TTL)return Promise.resolve(cached.value);
 if(pending)return pending;
 if(!PVP_FN_URL)return Promise.reject(new Error('Harbor directory unavailable'));
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),5000);
 pending=fetch(PVP_FN_URL,{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+SUPABASE_ANON_KEY},body:JSON.stringify({action:'harbor_directory_v1'}),signal:ctrl.signal})
  .then(async r=>{
   if(!r.ok)throw Object.assign(new Error('Harbor directory unavailable'),{status:r.status});
   const value=normalizePublicHarborDirectory(await r.json());
   if(!value)throw Object.assign(new Error('Harbor directory unavailable'),{status:200});
   cached={at:Date.now(),value};return value;
  }).finally(()=>{clearTimeout(timeout);pending=null;});
 return pending;
}
