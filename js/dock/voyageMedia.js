// Native mobile media loads only on an explicit theater/cue play request.
// Preserve the old reels and Three Green Coats; the new ranges replace
// only the flagship, chart, and Gilly/Cape Ember media in the timeline.
const layout=[[0,'fight-night/reel-00'],[626,'fight-night/reel-01'],[1119,'fight-night/three-green-coats'],
 [1647,'bell-on-the-chart'],[2223,'two-knocks'],[3192,'borrowed-seal'],[3840,'empty-watch'],[4680,'seventh-bowl']]
export const REEL_FRAMES=Object.freeze([...layout.map(row=>row[0]),5328])
export function movieParts(first,last){
 const out=[]
 for(const [i,[base,file,trim=0]] of layout.entries()){
  const lo=Math.max(first,base),hi=Math.min(last,REEL_FRAMES[i+1])
  if(lo>=hi)continue
  out.push({src:new URL('../../assets/first-voyage/'+file+'.mp4',import.meta.url).href,
   start:(lo-base+trim)/24,end:(hi-base+trim)/24,duration:(hi-lo)/24})
 }
 return out
}
export function unloadMovie(v){
 v.onloadedmetadata=v.onended=v.onerror=v.onplaying=null;
 try{v.pause();v.preload='none';if(v.getAttribute?.('src')!=null){v.removeAttribute('src');v.load();}}catch{}
}

export const watchPlate=id=>new URL('../../assets/first-voyage/'+({dial:'sb_dial',window:'sb_window',tin:'sb_tin',door:'sb_door'})[id]+'.jpg',import.meta.url).href
