// Import the existing deterministic procedural source; apart from raster
// backend (OffscreenCanvas), no art constants or texture sizes are changed.
import {surface,parquet} from './surfaces.js';
self.onmessage=async ({data})=>{
 try{
  const low=!!data.low,blobs={};
  for(const kind of ['stone','wood','deck','roof','fabric','metal','parquet']){
   const t=kind==='parquet'?parquet(low):surface(kind,low);
   try{blobs[kind]=await t.image.convertToBlob({type:'image/png'});}
   finally{t.dispose();}
  }
  self.postMessage({blobs});
 }catch(err){self.postMessage({error:String(err)});}
};
