// Preserve all five decoded v966 reels byte-for-byte. Three Green Coats
// has its own 5.15 MB supplied keyframed mobile clip; no duplicate Fight Night media.
const layout=[[0,'reel-00',0],[626,'reel-01',0],[1119,'three-green-coats',0],
 [1647,'reel-01',493],[1970,'reel-02',0],[2653,'reel-03',0],[3338,'reel-04',0]]
export const REEL_FRAMES=Object.freeze([...layout.map(row=>row[0]),3770])
export function movieParts(first,last){
 const out=[]
 for(const [i,[base,file,trim]] of layout.entries()){
  const lo=Math.max(first,base),hi=Math.min(last,REEL_FRAMES[i+1])
  if(lo>=hi)continue
  out.push({src:new URL('../../assets/first-voyage/fight-night/'+file+'.mp4',import.meta.url).href,
   start:(lo-base+trim)/24,end:(hi-base+trim)/24,duration:(hi-lo)/24})
 }
 return out
}
export function unloadMovie(v){
 v.onloadedmetadata=v.onended=v.onerror=v.onplaying=null;
 try{v.pause();v.preload='none';if(v.getAttribute?.('src')!=null){v.removeAttribute('src');v.load();}}catch{}
}
