import './helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {nodeDraco} from './helpers/armDraco.mjs';
const T=await import('three');
import assert from 'node:assert/strict';
import test from 'node:test';
import {fakeDom} from './helpers/fakeDom.mjs';
const dom=fakeDom({search:'?coast=1'});
const gradient={addColorStop(){}};
const ctx=new Proxy({measureText:s=>({width:s.length*8}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(k.includes('Gradient')?()=>gradient:()=>ctx)});
const make=dom.doc.createElement;dom.doc.createElement=t=>Object.assign(make(t),{getContext:()=>ctx});
dom.doc.createElementNS=(_n,t)=>dom.doc.createElement(t);
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onload?.());}};
globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
 globalThis.self=globalThis;dom.doc.baseURI='file:///';
const F=await import('../js/island/foot.js');
const base=new URL('../',import.meta.url);
const from=x=>import(new URL(x,base));
const {createWalker}=await from('js/onfoot/walker.js');
GLTFLoader.prototype.loadAsync=async url=>{const src=readFileSync(new URL(new URL(url,'file:///').pathname.slice(1),base));const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);loader.register(()=>({name:'geom',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));return loader.parseAsync(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength),'');};T.TextureLoader.prototype.load=()=>new T.Texture();
const {loadPirate}=await from('js/onfoot/pirate.js'),{gfxFlags}=await from('js/phoneMode.js'),{tickPirates}=await from('js/pirates.js');

const scene=new T.Scene(),m=new T.MeshLambertMaterial(),MATS=new Proxy({}, {get:()=>m});
const foot=F.createFoot({scene,MATS,OUT:MATS,low:process.env.TOP_HIGH!=="1",atlas:{R:new Proxy({}, {get:()=>[0,0,1,1]})},uTime:{value:0},uWaves:{value:0},decorHulls:false});
foot.addWharfCrates();
const boxes=F.MAP_BOXES().filter(o=>o.walkTop);
const uv=(o,x,z)=>[o.x+o.c*x+o.s*z,o.z-o.s*x+o.c*z];
const {coastLayout}=await import('../js/dock/layout.js');
const {createHarborDeckLookup}=await import('../js/dock/world.js');
const {ledgeMantle,edgeActions}=await import('../js/dock/ledgeMantle.js');
const layout=await coastLayout(),toF=layout.harborToFoot,toH=layout.footToHarbor;
let level=null;
const layer=y=>{level=y;foot.setLayer(y);};
const deck=createHarborDeckLookup(layout.decks,()=>level);
function ground(x,z){return Math.max(deck(x,z)??-Infinity,foot.groundAt(...toF(x,z)));}
function water(x,z){return deck(x,z)!=null?null:foot.waterAt(...toF(x,z));}
function blocked(x,z,px,pz){
  if(deck(x,z)!=null)return F.hitCollider(...toF(x,z),.45,...(px==null?[]:toF(px,pz)))||deck.railHit(x,z);
  return foot.blocked(...toF(x,z),...(px==null?[]:toF(px,pz)));
}
const jumpCeiling=(x,z,h)=>foot.jumpCeiling(...toF(x,z),h);
const world={layer,ground,water,blocked,jumpCeiling,mantleBuffer:.24,shoreMotionAllowed:()=>true};
world.mantle=ledgeMantle({at:F.climbTopAt,toF,ground,water,blocked,layer,getLayer:()=>level,
  clearance:(x,y,z)=>(jumpCeiling(x,z,y)??Infinity)>y+1.78});

world.vault=edgeActions(world.mantle,toF,F.climbTopAt).vault;
for(const low of [true,false])for(const female of [false,true])test('native dressed mesh clearance '+(low?'Low':'High')+' '+(female?'female':'male'),async()=>{
 Object.assign(gfxFlags,{ultra:false,compact:low,phoneMode:low,nativeTex:!low});
 const p=loadPirate({low,look:{female,skin:0,hair:0},gear:{hat:'tricorn',outfit:'coat',pants:'classic_pants',boots:'boots_classic'}});
 p.prepare();for(let i=0;i<200&&!p.readyRig;i++)await new Promise(r=>setImmediate(r));const native=p.readyRig;assert(native?.v7);
 const scene2=new T.Scene(),camera=new T.PerspectiveCamera();scene2.add(p.object);const walker=createWalker({camera,canvas:new EventTarget(),world,pirate:p,low});
 const W=walker.w,v=new T.Vector3();let phase='bench',frames=[],counter=0;
 function scan(){let intrusion=0,near=Infinity,deepest=0,where=null,n=0;
  native.scene.traverse(o=>{if(!o.isSkinnedMesh||!o.visible)return;const a=o.geometry?.getAttribute('position');if(!a)return;for(let i=0;i<a.count;i++){o.getVertexPosition(i,v);o.localToWorld(v);
   if(phase==='bench'){
    const [x,z]=toF(v.x,v.z),y=v.y-6.5;
    for(const b of [[-507,584.3,.8,.225,.45,.55],[-507-.65,584.3,.05,.2,0,.455],[-507+.65,584.3,.05,.2,0,.455]]){
     const depth=Math.min(b[2]-Math.abs(x-b[0]),b[3]-Math.abs(z-b[1]),y-b[4],b[5]-y);
     if(depth>.008){intrusion++;if(depth>deepest){deepest=depth;where={mesh:o.name,pos:[x,y,z]};}}
    }
   }else{
    const h=ground(v.x,v.z),d=v.y-h;near=Math.min(near,d);
    if(d<-.05){intrusion++;if(-d>deepest){deepest=-d;where={mesh:o.name,pos:v.toArray(),h};}}
   }n++;
  }});
  return {frame:counter,progress:W.mantle,slide:W.slide,position:[...toF(W.x,W.z),W.y],speed:W.speed,intrusion,deepest,where,near,n};
 }
 function step(collect=true){walker.update(1/60);tickPirates(1/60,camera);scene2.updateMatrixWorld(true);counter++;if(collect)frames.push(scan());}
 function enter(x,z,yaw){walker.enter(...toH(x,z),yaw);W.look=Infinity;}
 {
 const placed=F.propBlock('bench',-507,6.5,584.3,0);
 try{enter(-507,586.7,Math.PI);W.keys.KeyW=W.keys.ShiftLeft=true;for(let i=0;i<32;i++)step();W.keys.KeyW=W.keys.ShiftLeft=false;for(let i=0;i<38;i++)step();
 const worst=frames.reduce((a,b)=>b.deepest>a.deepest?b:a);assert(frames.some(x=>x.progress>0));assert(toF(W.x,W.z)[1]<583.95);assert.equal(worst.deepest,0,'no native dressed vertex crosses the solid bench seat or legs');console.log('BENCH MESH',JSON.stringify({low,female,worst,frames:frames.length,penetrating:frames.filter(x=>x.intrusion).length}));}
 finally{F.propUnblock(placed);}
 }
 p.dispose();
});
