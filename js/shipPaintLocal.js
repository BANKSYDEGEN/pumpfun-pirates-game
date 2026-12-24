// Local standard-ship paint. No schema, network or ship-skin/catalog code.
import { paintColors, loadAppliedPaint, shotRackColor } from './shipPaint.js';
const painted = new WeakMap();
const layers = ['hull','upper','trim','sails','flag'];
const shadeAt=(v,min,max)=>Math.max(min,Math.min(max,v));
const hex=(s)=>s.match(/[\da-f]{2}/gi).map(x=>parseInt(x,16));

function paintTexture(original, role, palette, low) {
  const src=original.image;
  if(!src?.width||!src?.height)return null;
  const d=document.createElement('canvas');
  const scale=Math.min(1,(low?256:512)/Math.max(src.width,src.height));
  d.width=Math.max(1,Math.round(src.width*scale));d.height=Math.max(1,Math.round(src.height*scale));
  const g=d.getContext('2d',{willReadFrequently:true});
  if(!g)return null;
  g.drawImage(src,0,0,d.width,d.height);
  const image=g.getImageData(0,0,d.width,d.height), px=image.data;
  const selected=hex(palette[role==='upper'?'hull':role]), trim=hex(palette.trim);
  for(let i=0;i<px.length;i+=4){
    let r=px[i], gg=px[i+1], b=px[i+2], l=.2126*r+.7152*gg+.0722*b;
    let p=selected, s=1,m=1;
    if(role==='flag'){m=1-shadeAt((l-30)/125,0,1);s=.90+shadeAt(l/135,0,.22);}
    else if(role==='sails'){m=1-shadeAt((l-220)/26,0,1);s=shadeAt(l/180,.32,1.32);}
    else if(role==='trim')s=shadeAt(l/161,.31,1.46);
    else {const y=Math.floor(i/4/d.width)/d.height;
      const accent = role==='upper'? y<.0625||y>.5&&y<.5625 : y>.306&&y<.349;
      if(accent){p=trim;s=shadeAt(l/122,.40,1.32);} else s=shadeAt(l/80,.33,1.50);
    }
    px[i]=r*(1-m)+p[0]*s*m;px[i+1]=gg*(1-m)+p[1]*s*m;px[i+2]=b*(1-m)+p[2]*s*m;
  }
  g.putImageData(image,0,0);
  const t=original.clone();
  // Three .clone() shares Source, not just image data. Use a fresh Source to
  // ensure a local paint can never change another vessel's original albedo.
  t.source=new original.source.constructor(d);
  t.needsUpdate=true;return t;
}
export function clearStandardShipPaint(ship) {
  const current=painted.get(ship);
  if(!current)return;
  for(const {mesh,prev,next} of current.bound){
    if(mesh.material===next)mesh.material=prev;
    if(mesh.userData.teamOrig===next)mesh.userData.teamOrig=prev;
  }
  for(const m of current.materials.values())m.dispose();
  for(const t of current.textures.values())t.dispose();
  delete ship.userData.shotPaint;
  painted.delete(ship);
}
export const activeShipPalette=(ship)=>{const state=painted.get(ship);return state?.bound.length?state.palette:null;};
export const standardPaintEligible=(ship)=>!!(ship?.userData.skinId==='classic'&&!ship.userData.harborModel&&ship.userData.defaultPaintMaps);
export function applyStandardShipPaint(ship,wallet,low) {
  const ud=ship?.userData;
  if(!standardPaintEligible(ship)||ud.teamHex!=null){if(ship)clearStandardShipPaint(ship);return false;}
  const preset=loadAppliedPaint(wallet);
  if(!preset){clearStandardShipPaint(ship);return false;}
  const palette=paintColors(preset), key=JSON.stringify(palette)+'|'+ud.shipGearKey;
  const current=painted.get(ship);
  if(current?.key===key)return current.bound.length>0;
  clearStandardShipPaint(ship);
  const state={key,palette,bound:[],materials:new Map(),textures:new Map()};
  function bind(mesh,role){
    const prev=mesh.material;
    if(!prev?.map||!layers.includes(role))return;
    if(!state.materials.has(prev)){
      if(!state.textures.has(prev.map)) {
        const t=paintTexture(prev.map,role,palette,low);if(!t)return;
        state.textures.set(prev.map,t);
      }
      const next=prev.clone();next.onBeforeCompile=prev.onBeforeCompile;next.customProgramCacheKey=prev.customProgramCacheKey;
      next.map=state.textures.get(prev.map);state.materials.set(prev,next);
    }
    const next=state.materials.get(prev);mesh.material=next;state.bound.push({mesh,prev,next});
  }
  const flag=ud.flag;
  const defaultFlag=!ud.shipGearKey?.split('|')[0];
  try{
    ship.traverse(o=>{
      if(!o.isMesh||o.userData.waterMask)return;
      const prev=o.material;
      if(prev?.userData.shotRack){
        let next=state.materials.get(prev);
        if(!next){next=prev.clone();next.color.set(shotRackColor('paint:'+preset.hull));state.materials.set(prev,next);}
        o.material=next;state.bound.push({mesh:o,prev,next});return;
      }
      if(!prev?.map)return;
      const map=o.material.map;
      const role=ud.defaultPaintMaps[map.uuid] || (o.material.userData.uEdge?'sails':null);
      if(role)bind(o,role);
    });
    if(defaultFlag)for(const o of flag?.children||[])bind(o,'flag');
    painted.set(ship,state);
    if(state.bound.length)ud.shotPaint='paint:'+preset.hull;
  } catch(error){
    painted.set(ship,state);clearStandardShipPaint(ship);
    console.warn('[standard paint] stock appearance restored',error);return false;
  }
  return state.bound.length>0;
}
