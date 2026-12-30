// A world edit is a draft until a canonical revision acknowledges it.
// Keep a base and desired snapshot so a conflict cannot delete a stroke.
const sections=['cells','pieces','paint'];
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const stable=v=>v&&typeof v==='object'&&!Array.isArray(v)?JSON.stringify(Object.keys(v).sort().map(k=>[k,v[k]])):JSON.stringify(v);
const equal=(a,b)=>stable(a)===stable(b);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const number=(v,lim,scale=100)=>clamp(Math.round((Number(v)||0)*scale)/scale,-lim,lim);
// Match the existing terrain_put wire precision; omit neutral transform
// fields and local-only marker metadata. Admin world keys are server-owned.
export function terrainSnapshot(row){
 const out={cells:{},pieces:{},paint:{}};
 for(const [k,v] of Object.entries(row?.cells||{})){const q=Number(k),n=Math.round(Number(v));if(Number.isInteger(q)&&q>=0&&q<=400000&&Number.isFinite(n)&&n)out.cells[q]=clamp(n,-3000,3000);}
 for(const [k,v] of Object.entries(row?.paint||{})){const q=Number(k),n=Math.round(Number(v)),l=Math.floor(n/1000),p=n%1000;if(Number.isInteger(q)&&q>=0&&q<=400000&&l>=0&&l<=7&&p>0&&p<=100)out.paint[q]=n;}
 for(const [k,v] of Object.entries(row?.pieces||{})){
   if(!v||typeof v!=='object'||k.length>160||['__proto__','constructor','prototype'].includes(k))continue;
   if(k.startsWith('!')){if(!/^!rw_[a-z0-9]{4,24}$/.test(k)||!v.rework)continue;
     const str=(x,n)=>String(x??'').replace(/[\u0000-\u001f<>]/g,'').slice(0,n);
     out.pieces[k]={rework:1,num:clamp(Math.round(Number(v.num)||1),1,9999),x:number(v.x,1500),y:number(v.y,300),z:number(v.z,1500),lx:number(v.lx,3000),lz:number(v.lz,3000),r:clamp(Math.round(Number(v.r)||0),0,160),note:str(v.note,140),part:str(v.part,60),partId:str(v.partId,160),at:Math.max(0,Math.round(Number(v.at)||0)),color:['red','blue','green','gold','purple','orange','cyan','white'].includes(v.color)?v.color:'red'};continue;}
   if(k.startsWith('+')){const t=Math.round(Number(v.t));if(/^\+[a-z0-9]{4,24}$/.test(k)&&Number.isInteger(t)&&t>=0&&t<=63)out.pieces[k]={t,x:number(v.x,1500),y:number(v.y,300),z:number(v.z,1500),ry:number(v.ry,7)};continue;}
   if(v.h){out.pieces[k]={h:1};continue;}
   const p={};for(const [a,lim] of [['dx',200],['dy',80],['dz',200],['ry',7],['rx',7],['rz',7]]){const n=number(v[a],lim);if(n)p[a]=n;}
   for(const a of ['sx','sy','sz']){const n=Math.round(Number(v[a])*1000)/1000;if(Number.isFinite(n)&&n>0&&n!==1)p[a]=clamp(n,.25,4);}
   if(Object.keys(p).length)out.pieces[k]=p;
 }
 return out;
}
export function terrainEqual(a,b){return sections.every(s=>{const A=a[s],B=b[s];return Object.keys(A).length===Object.keys(B).length&&Object.keys(A).every(k=>own(B,k)&&equal(A[k],B[k]));});}
export function rebaseTerrain(base,draft,remote,overwrite=false,flight=null){
 const next={cells:{...remote.cells},pieces:{...remote.pieces},paint:{...remote.paint}},conflicts=[];
 for(const s of sections){const A=base[s],B=draft[s],C=remote[s],F=flight?.[s];for(const k of new Set([...Object.keys(A),...Object.keys(B),...Object.keys(F||{})])){
   if(equal(A[k],B[k])&&(!F||equal(A[k],F[k])))continue;
   if(!equal(A[k],C[k])&&!equal(B[k],C[k])&&(!F||!equal(F[k],C[k]))){conflicts.push([s,k]);if(!overwrite)continue;}
   if(own(B,k))next[s][k]=B[k];else delete next[s][k];
 }}
 return {next,conflicts};
}
// Only keys actually changed by this editor are rewritten. Keep all
// other server records verbatim (including neutral transform records).
// The backend keeps its admin-world keys independently.
export function terrainWire(raw,base,target){
 const next={cells:{...(raw?.cells||{})},pieces:{...(raw?.pieces||{})},paint:{...(raw?.paint||{})}};
 for(const s of sections)for(const k of new Set([...Object.keys(base[s]),...Object.keys(target[s])])){
   if(equal(base[s][k],target[s][k]))continue;
   if(own(target[s],k))next[s][k]=target[s][k];else delete next[s][k];
 }
 return next;
}
export function validTerrainDraft(v){return v?.v===1&&Number.isSafeInteger(v.rev)&&v.rev>=0&&v.base&&v.target&&sections.every(k=>v.base[k]&&v.target[k]&&typeof v.base[k]==='object'&&typeof v.target[k]==='object'&&!Array.isArray(v.base[k])&&!Array.isArray(v.target[k]));}
export function makeTerrainSaveQueue({initial,initialWire=initial,rev:initialRev,save,load,apply,persist,canonical,status=()=>{},canApply=()=>true,current=()=>true}){
 let rawBase=initialWire,base=terrainSnapshot(initial),target=base,rev=initialRev,busy=null,conflict=null,failed=false,uncertain=null;
 let durable=true;
 const dirty=()=>!!uncertain||!terrainEqual(base,target);
 function keep(){return durable=persist(dirty()?{v:1,rev,base,target,...(uncertain?{flight:uncertain}: {})}:null)!==false;}
 function report(state,detail){status(state,[detail,!durable&&dirty()?'Local storage unavailable; keep this page open':null].filter(Boolean).join(' · ')||undefined);}
 function note(row){target=terrainSnapshot(row);failed=false;const durable=keep();report(conflict?'conflict':!dirty()?'saved':durable?'pending':'storage');}
 const validRemote=r=>r?.ok&&r.owner===true&&Number.isSafeInteger(r.rev)&&r.rev>=0&&r.cells&&r.pieces&&r.paint;
 function integrate(r,from=base,overwrite=false,flight=null){
   const remote=terrainSnapshot(r),merged=rebaseTerrain(from,target,remote,overwrite,flight);
   if(merged.conflicts.length&&!overwrite){conflict=r;keep();report('conflict');return false;}
   conflict=null;uncertain=null;rawBase=r;base=remote;rev=r.rev;target=merged.next;
   canonical(r);
   keep();
   if(canApply())apply(target);else pendingApply=true;
   return true;
 }
 let pendingApply=false;
 function applyWhenIdle(){if(pendingApply&&canApply()){pendingApply=false;apply(target);}}
 function restore(saved,r){
   if(!validTerrainDraft(saved)||!validRemote(r))return false;
   const A=terrainSnapshot(saved.base),B=terrainSnapshot(saved.target);
   base=A;target=B;rev=saved.rev;
   if(saved.flight?.rev===saved.rev&&saved.flight?.sent)uncertain={rev:saved.rev,sent:terrainSnapshot(saved.flight.sent)};
   if(!integrate(r,A,false,uncertain?.sent)){if(canApply())apply(target);else pendingApply=true;return false;}
   report(terrainEqual(base,target)?'saved':'pending');return true;
 }
 async function waitIdle(){
   for(let i=0;i<300&&!canApply();i++){if(!current())return false;await new Promise(r=>setTimeout(r,100));}
   return current()&&canApply();
 }
 async function run(overwrite){
   if(!current()){keep();report('identity');return false;}
   applyWhenIdle();
   if(!canApply()){report('pending');return false;}
   if(conflict){if(!overwrite){report('conflict');return false;}const r=await load();if(!current()||!validRemote(r)){keep();report('failed');return false;}if(!await waitIdle()){keep();report('pending');return false;}if(!integrate(r,base,true,uncertain?.sent))return false;}
   if(uncertain){
     let remote;try{remote=await load();}catch{}
     if(!current()||!validRemote(remote)||remote.rev<uncertain.rev){failed=true;keep();report('failed','Earlier save verification pending');return false;}
     if(!await waitIdle()){keep();report('pending');return false;}
     if(!integrate(remote,base,false,uncertain.sent))return false;
   }
   // At most one rebase/retry sequence per explicit flush; new edits
   // arriving during the request are also drained serially.
   for(let tries=0;tries<6;tries++){
     if(!current()){keep();report('identity');return false;}
     if(terrainEqual(base,target)){keep();report('saved');return true;}
     if(!canApply()){report('pending');return false;}
     const sent=target,previous=base,expected=rev;uncertain={rev:expected,sent};keep();report('saving');
     let r;try{r=await save(terrainWire(rawBase,previous,sent),expected);}catch(e){r={ok:false,error:e?.message};}
     if(!current()){keep();report('identity');return false;}
     if(r?.ok&&Number.isSafeInteger(r.rev)&&r.rev===expected+1){
       // Treat the receipt as a confirmed revision, then verify readback.
       // A concurrent tab may have committed again; reconcile rather than
       // replacing the current draft with its stale response.
       let remote;try{remote=await load();}catch{}
       if(!current()){keep();report('identity');return false;}
       if(!validRemote(remote)||remote.rev<r.rev){failed=true;keep();report('failed','Save response received; verification pending');return false;}
       const accepted=terrainSnapshot(remote);
       if(remote.rev===r.rev&&!terrainEqual(sent,accepted)){
         // Server sanitation/partial write must not be shown as Saved.
         conflict=remote;keep();report('conflict','Server did not confirm all edited values');return false;
       }
       if(!await waitIdle()){keep();report('pending');return false;}if(!integrate(remote,sent))return false;
     }else if(r?.status===409&&r.body&&Number.isSafeInteger(r.body.rev)&&r.body.rev>=expected&&r.body.cells&&r.body.pieces&&r.body.paint){
       if(!await waitIdle()){keep();report('pending');return false;}uncertain=null;if(!integrate({...r.body,ok:true,owner:true},previous))return false;
     }else{failed=true;keep();report('failed',r?.error);return false;}
     applyWhenIdle();
   }
   keep();report('pending');return false;
 }
 function flush(overwrite=false){if(busy)return busy;failed=false;busy=run(overwrite).finally(()=>{busy=null;});return busy;}
 // The emergency archive is deliberately not an importable journal. Use
 // detached sanitized snapshots, never rawBase (which may contain world settings).
 const canExportUnsaved=()=>dirty()&&!durable&&current();
 function exportUnsaved(){
   if(!canExportUnsaved())return null;
   return {format:'pfp-terrain-current-unsaved-v1',confirmed:false,rev,
     base:terrainSnapshot(base),target:terrainSnapshot(target),
     ...(uncertain?{flight:{rev:uncertain.rev,sent:terrainSnapshot(uncertain.sent)}}:{})};
 }
 return {note,restore,flush,applyWhenIdle,exportUnsaved,get canExportUnsaved(){return canExportUnsaved();},get rev(){return rev;},get dirty(){return dirty();},get blocked(){return !!conflict;},get failed(){return failed;},get saving(){return !!busy;}};
}
