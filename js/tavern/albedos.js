// The procedural source remains the canonical artwork. Never run its Canvas
// readbacks on the walking/render thread: they can synchronize the GPU with
// every queued Harbor draw at the exact moment the captain steps ashore.
import * as T from 'three';
export const TAVERN_ALBEDOS=['stone','wood','deck','roof','fabric','metal','parquet'];
export function tavernAlbedoSize(kind,low){
 const k=low?.5:1;
 return kind==='wood'?[1024*k,160*k]:kind==='deck'?[1024*k,512*k]:kind==='parquet'?[1024*k,1024*k]:[512*k,512*k];
}
function generated(low){
 return new Promise((resolve,reject)=>{
  let worker,timer;
  function end(err,result){
   clearTimeout(timer);worker?.terminate();
   err?reject(err):resolve(result);
  }
  try{
   // Dedicated worker; no image/network work on initial Harbor entry.
   worker=new Worker(new URL('./albedos.worker.js',import.meta.url),{type:'module'});
   worker.onmessage=({data})=>{
    if(data?.error)end(new Error(data.error));
    else if(data?.blobs)end(null,data.blobs);
   };
   worker.onerror=e=>{e.preventDefault();end(new Error('Tavern artwork worker unavailable'));};
   timer=setTimeout(()=>end(new Error('Tavern artwork worker timeout')),8000);
   worker.postMessage({low:!!low});
  }catch(err){end(err)}
 });
}
async function texture(kind,low,src){
 const im=new Image();
 im.decoding='async';
 im.src=src;
 if(im.decode)await im.decode();
 else if(!im.complete)await new Promise((resolve,reject)=>{im.onload=resolve;im.onerror=reject});
 const [w,h]=tavernAlbedoSize(kind,low);
 if(im.naturalWidth!==w||im.naturalHeight!==h)throw new Error('Bad tavern artwork size: '+kind);
 // Same color space, orientation, wrapping, filters and mipmap policy as
 // the old CanvasTexture. No resizing, painting, or getImageData.
 const m=new T.Texture(im);
 m.name='tavern_'+kind;m.wrapT=m.wrapS=T.RepeatWrapping;
 m.anisotropy=4;m.colorSpace=T.SRGBColorSpace;m.needsUpdate=true;
 return m;
}
async function decodeAll(low,source){
 const map=new Map(),tasks=TAVERN_ALBEDOS.map(async kind=>{
  const src=source(kind);
  try{map.set(kind,await texture(kind,low,src));}
  finally{if(src.startsWith('blob:'))URL.revokeObjectURL(src);}
 });
 const results=await Promise.allSettled(tasks);
 const bad=results.find(x=>x.status==='rejected');
 if(bad){for(const t of map.values())t.dispose();throw bad.reason;}
 return map;
}
async function baked(low){
 const tier=low?'low':'high',controller=new AbortController();
 // A slow cellular or offline response may not make the player wait on
 // the dock. Abort pending downloads and paint in the worker instead.
 const timer=setTimeout(()=>controller.abort(),3000);
 try{
  const results=await Promise.all(TAVERN_ALBEDOS.map(async kind=>{
   const url=new URL('../../assets/tavern/albedo-v1/'+kind+'-'+tier+'.webp',import.meta.url);
   const response=await fetch(url,{signal:controller.signal});
   if(!response.ok)throw new Error('Missing tavern artwork '+kind);
   return [kind,await response.blob()];
  }));
  const blobs=Object.fromEntries(results);
  return await decodeAll(low,kind=>URL.createObjectURL(blobs[kind]));
 }finally{clearTimeout(timer);controller.abort();}
}
export async function prepareTavernAlbedos(low=false){
 // Load exact lossless originals only on first ashore tavern use. On
 // offline/slow links or missing optional assets, use the deterministic
 // generator off-thread. No path falls back to a main-thread readback.
 try{return await baked(low);}catch(err){
  // A legacy browser with no worker Canvas2D can still reuse its cached
  // lossless assets offline. If both unavailable, leave the exterior and
  // let the dock's existing bounded retry handle network recovery.
  if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')throw err;
 }
 const blobs=await generated(low);
 return decodeAll(low,kind=>URL.createObjectURL(blobs[kind]));
}

// A decode may finish after the captain returns to the ship. Release
// optional textures that were never uploaded rather than building the hall
// during a helm transition. The next eligible shore tick can retry.
export function keepTavernAlbedos(albedos,stillNeeded){
 if(stillNeeded())return true;
 for(const t of albedos.values())t.dispose();
 return false;
}
