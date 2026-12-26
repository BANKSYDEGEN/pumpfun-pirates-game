// Conservative CPU bound of every animated triangle over the entire shader range.
// Usage: node tools/perf/verify_boarding_skin_sway.mjs . max
import '../../tests/helpers/threeRegister.mjs';import * as T from 'three';import {pathToFileURL} from 'node:url';import path from 'node:path';
const root=path.resolve(process.argv[2]||'.'), level=process.argv[3]||'max', ids=['leviathan','kraken'];
const ctx=new Proxy({},{get(_,k){if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}});if(k==='getImageData')return (_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)});if(k==='measureText')return ()=>({width:10});return ()=>{};}});
globalThis.document={createElement:()=>({width:64,height:64,style:{},getContext:()=>ctx}),documentElement:{classList:{contains:()=>false,add(){},remove(){},toggle(){}}}};
globalThis.location={hostname:'127.0.0.1',search:'?coast=1',href:'http://127.0.0.1'};globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local fixture')};globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.())}};
const imp=f=>import(pathToFileURL(path.resolve(root,f)));const {KIT}=await imp('js/shipKit.js');KIT.ready=true;
const {compilePreview}=await imp('js/upgradeVisuals.js');const {setShipDetail,disposeShip}=await imp('js/ships.js');const {getSkin}=await imp('js/skins.js');await imp('js/pvpSkins.js');
const {deckSurfaces}=await imp('js/dock/deckWalk.js');
const levelOpts={max:{cannons:8,sails:6,range:6},mid:{cannons:4,sails:3,range:3},min:{}};
let total=0, issues=0,warnings=0;const warn=console.warn;console.warn=(...args)=>{warnings++;warn(...args)};
for(const id of ids){let rows=[];for(const quality of ['low','high'])for(const hull of [0,1,2,3,4,6]){
 const lv={...levelOpts[level],hull};setShipDetail(quality==='low');const m=compilePreview(lv,{quality,pvp:true,skin:getSkin(id),flagMap:new T.Texture(),light:false,shadows:false});const u=m.userData,b=u.walkInfo.boardingBay,p=b?.plank; if(!p){rows.push([quality,hull,'no plank']);disposeShip(m);continue}
 m.updateMatrixWorld(true);const inv=(u.body.getObjectByName("pvpLift")||u.body).matrixWorld.clone().invert(),mat=new T.Matrix4(),tri=new T.Triangle(),box=new T.Box3();let hit=[0,0],counts=[];
 const deck=deckSurfaces(u);const pass=[1,-1].map(sign=>[p.start+.15,p.rim,p.end-.15].map(x=>deck.layers(sign*x,p.z).map(l=>l.stage).join('+')));
 const boxes=[];for(const sx of [-1,1])for(let i=0;i<8;i++){const a=p.start+(p.end-p.start)*i/8,bb=p.start+(p.end-p.start)*(i+1)/8,ya=p.y+(p.rise||0)*i/8,yb=p.y+(p.rise||0)*(i+1)/8;boxes.push([sx,new T.Box3(new T.Vector3(Math.min(sx*a,sx*bb),Math.min(ya,yb)+.11,p.z-p.hw+.03),new T.Vector3(Math.max(sx*a,sx*bb),Math.max(ya,yb)+1.7,p.z+p.hw-.03))])}
 m.traverseVisible(o=>{
 if(!o.isMesh||o.userData.skinPart!==id||o.material?.transparent||o.material?.depthWrite===false)return;
 const g=o.geometry,pos=g.attributes.position,idx=g.index,a=g.attributes.aSway||g.attributes.sway;if(!a)return;mat.multiplyMatrices(inv,o.matrixWorld);
 const envelope=new T.Box3(),pt=new T.Vector3(),min=new T.Vector3(),max=new T.Vector3();let n=0;
 // All shader displacements, including maximum drive/turn. For Leviathan
 // displacement envelopes are .32*(1+1.7) X / .32*.55 Y / .32*(1+1.25) Z.
 // Kraken outward sway is bounded by 1.6*.75 and its component maxima.
 for(let k=0;k<(idx?idx.count:pos.count);k+=3){
  envelope.makeEmpty();
  for(let j=0;j<3;j++){const v=idx?idx.getX(k+j):k+j;pt.fromBufferAttribute(pos,v).applyMatrix4(mat);let wx,wy,wz;
   if(id==='leviathan'){const w=.32*a.getX(v)**2;wx=w*2.7;wy=w*.55;wz=w*2.25;}
   else {const d=Math.floor(a.getX(v)*.5),u=a.getX(v)-d*2,amp=(d<1?0:d>9.5?.25:.75)*1.6*u*u*(3-2*u);wx=amp*.35;wy=amp*.75;wz=amp*1.1;}
   min.set(pt.x-wx,pt.y-wy,pt.z-wz);max.set(pt.x+wx,pt.y+wy,pt.z+wz);envelope.expandByPoint(min);envelope.expandByPoint(max);
  }
  for(const [s,b] of boxes)if(b.intersectsBox(envelope)){hit[s>0?1:0]++;n++;break}
 }if(n)counts.push([o.name||o.geometry.type,n])
 });
 if(hit.some(n=>n)||pass.some(r=>r.some(s=>!s.includes('plank')))){rows.push([quality,hull,hit,counts,pass]);issues++;}total++;disposeShip(m);
 }console.log(id,JSON.stringify(rows),'total',total)}
console.log(JSON.stringify({root,level,total,issues,warnings}));
if(issues||total!==ids.length*12)process.exitCode=1;
