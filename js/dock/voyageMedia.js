// Stream-copied at existing IDR frames on scene boundaries. Every individual
// cue fits in one MP4; the title's full reel is the only multi-file program.
export const REEL_FRAMES=Object.freeze([0,626,1442,2125,2810,3242]);
export function movieParts(first,last){
 const out=[];
 for(let i=0;i<REEL_FRAMES.length-1;i++){
  const base=REEL_FRAMES[i],lo=Math.max(first,base),hi=Math.min(last,REEL_FRAMES[i+1]);
  if(lo>=hi)continue;
  out.push({src:new URL(`../../assets/first-voyage/fight-night/reel-${String(i).padStart(2,'0')}.mp4`,import.meta.url).href,
   start:(lo-base)/24,end:(hi-base)/24,duration:(hi-lo)/24});
 }
 return out;
}
export function unloadMovie(v){
 v.onloadedmetadata=v.onended=v.onerror=v.onplaying=null;
 try{v.pause();v.preload='none';if(v.getAttribute?.('src')!=null){v.removeAttribute('src');v.load();}}catch{}
}
