import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false,add(){},remove(){},toggle(){}}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../js/shipKit.js');KIT.ready=true;
const {compilePreview}=await import('../js/upgradeVisuals.js');
const {pvpSkin}=await import('../js/pvpSkins.js');
const {disposeShip,setShipDetail}=await import('../js/ships.js');
const red=new T.Color(0x902f22);
for(const quality of ['low','high'])for(let hull=0;hull<7;hull++){
 test(`${quality} hull ${hull}: real aft curtain and original window/cabin fit`,()=>{
  setShipDetail(quality==='low');KIT.lo=quality==='low';
  const ship=compilePreview({hull,cannons:8,sails:6,armor:6},{quality,flagMap:new T.Texture(),skin:pvpSkin(hull%2?'golden':'classic'),pvp:true});
  try{
   const r=ship.userData.captainRoute.room,B=r.half+.20,H=r.height;
   const g=ship.getObjectByName('quarters.fittings').geometry,{position:P,color:C,uv:U}=g.attributes;
   let count=0,top=0;
   for(let i=0;i<P.count;i++){
    const x=P.getX(i),y=P.getY(i),z=P.getZ(i),u0=U.getX(i)-4,t=U.getY(i);
    if(Math.abs(C.getX(i)-red.r)>1e-5||Math.abs(C.getY(i)-red.g)>1e-5||Math.abs(C.getZ(i)-red.b)>1e-5||Math.floor(U.getX(i)/2)!==2||Math.abs(x)<=B-.8||z>=.6||z<0||y<=.9)continue;
    count++;
    const u=u0<.002?0:u0>.998?1:u0;
    const gathered=Math.exp(-((t-.39)**2)/.027),wave=Math.sin(7*Math.PI*u+.25*t);
    const old=.196+.065*wave*(1-.67*gathered)+.071*u*u+.031*Math.sin(7*t);
    if(quality==='low'||t<=.78) assert.ok(Math.abs(old-z)<1e-5,'loose lower fabric and compact mesh unchanged');
    if(Math.abs(t-1)<1e-4){
     assert.ok(Math.abs(y-(H-.227))<.001);
     top++;
     if(quality==='high')assert.ok(z>=.032&&z<=.122,'top lies inside original teak header');
    }
    assert.ok(z>.05&&Math.abs(x)<B,'no cloth behind a window or outside the cabin');
   }
   assert.equal(count,quality==='high'?650:90);
   assert.equal(top,quality==='high'?50:18);
  }finally{disposeShip(ship)}
 });
}
