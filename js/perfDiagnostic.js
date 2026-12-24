// Explicitly opted-in, local-only renderer diagnostic. No player identifiers,
// text, input, URL, network state, wallet, world position, or upload.
export const PERF_DIAG_KEY='pfp_perf_diag_v1';
const CAP=48, STAGES=new Set(['start','input','adaptive','simulation','pvp','dock','pilly','world','wildlife','hud','draw','afterDraw','end']);
const TYPES=new Set(['gap','stage','draw','uniforms','context-lost','frame-error','checkpoint']);
const DRAW_CATEGORIES=new Set(['shark','marine','coastal-ray','coastal-turtle','holiday','pilly-lod','ship-rig','ship-hull','canoe','hill','cloth','crab-pot','forest','world','other']);
const MATERIALS=new Set(['MeshBasicMaterial','MeshLambertMaterial','MeshPhongMaterial','MeshStandardMaterial','MeshToonMaterial','MeshDepthMaterial','ShaderMaterial','SpriteMaterial','other']);
const QUALITY=new Set(['low','high','ultra','auto','other']);
const ERRORS=new Set(['Error','TypeError','RangeError','ReferenceError','SyntaxError','InvalidStateError','AbortError','SecurityError','other']);
const MODES=new Set(['docked','out','in','sea','other']);
const num=(x,min=0,max=1e9)=>Number.isFinite(x)?Math.round(Math.max(min,Math.min(max,x))*10)/10:0;
const pick=(x,set,fallback='other')=>set.has(x)?x:fallback;
function cleanMeta(x={}){
 x=x&&typeof x==='object'?x:{};
 return {quality:pick(x.quality,QUALITY),mode:pick(x.mode,MODES),gameT:num(x.gameT),kn:num(x.kn,0,1000),sail:num(x.sail,0,8),
  snow:!!x.snow,parallel:!!x.parallel,pr:Number.isFinite(x.pr)?Math.round(Math.max(0,Math.min(8,x.pr))*1000)/1000:0,width:num(x.width,0,16384),height:num(x.height,0,16384),
  yaw:num(x.yaw,-360,360),pitch:num(x.pitch,-360,360),programs:num(x.programs,0,10000),calls:num(x.calls),triangles:num(x.triangles),
  textures:num(x.textures),geometries:num(x.geometries)};
}
function cleanRecord(x){
 if(!x||typeof x!=='object'||!TYPES.has(x.type))return null;
 return {type:x.type,t:num(x.t),ms:num(x.ms),stage:pick(x.stage,STAGES,'start'),category:pick(x.category,DRAW_CATEGORIES),
  material:pick(x.material,MATERIALS),errorKind:pick(x.errorKind,ERRORS),meta:cleanMeta(x.meta)};
}
function parseLocal(storage){
 try{
  const data=JSON.parse(storage?.getItem(PERF_DIAG_KEY)||'null');
  return data?.schema===1&&Array.isArray(data.records)?data.records.slice(-CAP).map(cleanRecord).filter(Boolean):[];
 }catch{return [];}
}
export function drawCategory(obj){
 // Recognize fixed authored object name families, never retain any raw names.
 for(let o=obj,i=0;o&&i<6;i++,o=o.parent){
  const n=typeof o.name==='string'?o.name:'';
  if(/^sea_shark($|_)/.test(n))return 'shark';
  if(/^coastal_stingrays$/.test(n))return 'coastal-ray';
  if(/^coastal_sea_turtles$/.test(n))return 'coastal-turtle';
  if(/^sea_(fish|dolphin|orca|whale|blueWhale)/.test(n))return 'marine';
  if(/^winter_/.test(n))return 'holiday';
  if(/^pilly-authored-/.test(n))return 'pilly-lod';
  if(n==='harbor-rig')return 'ship-rig';
  if(n==='harbor-hull')return 'ship-hull';
  if(/^(west_waiting_canoe_|canoe[-_])/.test(n))return 'canoe';
  if(/^hill_/.test(n))return 'hill';
  if(/^item_(cloth|boots|coat|hat|cape|pants|hair|shirt|gear|acc)/.test(n))return 'cloth';
  if(n==='mm_crab_pot')return 'crab-pot';
  if(/^foot_(trees|ferns|palms)_/.test(n))return 'forest';
  if(/^(foot_|island_|court_|battery_|plaza_|dock_)/.test(n))return 'world';
 }
 return 'other';
}
export function createPerfDiagnostic({mode='',storage,clock=()=>performance.now(),snapshot=()=>({})}={}){
 if(mode!=='1'&&mode!=='read')return null;
 const previous=parseLocal(storage),records=[];
 let stage='start',meta=cleanMeta(),armed=false,frameAt=null,lastAt=null,stageAt=0,lastWrite=-Infinity,lastCheckpoint=-Infinity;
 let activeDraw=null,dirty=false;
 function push(type,ms=0,category='other',material='other',errorKind='other'){
  const x=cleanRecord({type,t:clock(),ms,stage,category,material,errorKind,meta});
  if(!x)return;
  records.push(x);if(records.length>CAP)records.shift();dirty=true;
 }
 function persist(force=false){
  if(mode!=='1'||!dirty)return;
  const now=clock();
  if(!force&&now-lastWrite<1500)return;
  try{storage?.setItem(PERF_DIAG_KEY,JSON.stringify({schema:1,records}));lastWrite=now;dirty=false;}catch{}
 }
 function refresh(){try{meta=cleanMeta(snapshot());}catch{meta=cleanMeta();}}
 function begin(){
  if(mode!=='1')return;
  const now=clock();refresh();armed=true;stage='start';stageAt=frameAt=now;activeDraw=null;
  if(lastAt!==null&&now-lastAt>=180)push('gap',now-lastAt);
  lastAt=now;
 }
 function mark(next){
  if(!armed||!STAGES.has(next))return;
  const now=clock();if(now-stageAt>=50)push('stage',now-stageAt);
  stage=next;stageAt=now;
  if(next==='draw'||next==='afterDraw')refresh();
 }
 function end(){
  if(!armed)return;
  mark('end');armed=false;activeDraw=null;refresh();
  // A pre-freeze checkpoint is local and sparse; long frames/errors below
  // persist promptly so the next reload can retrieve the last real evidence.
  const now=clock();if(now-lastCheckpoint>=5000){push('checkpoint',frameAt===null?0:now-frameAt);lastCheckpoint=now;}
  persist();
 }
 function drawStart(obj,material){if(!armed)return null;const before=activeDraw;activeDraw={at:clock(),category:drawCategory(obj),material:pick(material?.type,MATERIALS),before};return activeDraw;}
 function drawEnd(token){
  if(!token)return;
  const ms=clock()-token.at;if(ms>=50)push('draw',ms,token.category,token.material);
  activeDraw=token.before;
 }
 function uniforms(ms){if(armed&&ms>=25)push('uniforms',ms,activeDraw?.category,activeDraw?.material);}
 function fault(type,errorKind){if(mode!=='1')return;refresh();push(type,0,'other','other',errorKind);persist(true);}
 function suspend(){lastAt=null;frameAt=null;armed=false;activeDraw=null;persist(true);}
 return {capturing:mode==='1',begin,mark,end,drawStart,drawEnd,uniforms,
  failed:errorKind=>fault('frame-error',errorKind),lost:()=>fault('context-lost'),suspend,
  report:()=>({schema:1,previous:[...previous],current:[...records]}),clear(){records.length=0;previous.length=0;try{storage?.removeItem(PERF_DIAG_KEY);}catch{}}};
}
// Install only in explicit capture mode. Preserve receiver, arguments,
// synchronous exceptions, renderer result, and the actual render ordering.
export function installPerfDiagnostic(renderer,diag,clock=()=>performance.now()){
 if(!renderer||!diag?.capturing)return;
 const originalDraw=renderer.renderBufferDirect;
 if(typeof originalDraw==='function')renderer.renderBufferDirect=function(...a){
  let token;try{token=diag.drawStart(a[4],a[3]);}catch{}
  try{return originalDraw.apply(this,a);}finally{try{diag.drawEnd(token);}catch{}}
 };
 try{
  const gl=renderer.getContext(),original=gl.getProgramParameter;
  if(typeof original==='function')gl.getProgramParameter=function(program,pname){
   if(pname!==gl.ACTIVE_UNIFORMS)return original.call(this,program,pname);
   const at=clock();try{return original.call(this,program,pname);}finally{try{diag.uniforms(clock()-at);}catch{}}
  };
 }catch{} // diagnostics must never interfere with restricted GL methods
}
