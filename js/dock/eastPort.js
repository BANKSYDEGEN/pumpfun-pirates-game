// Crimson Wharf. All survey constants are in foot-world meters, east = +X.
// Four measured slots. The widest upgraded model has 35.60 m of rigging,
// 34.49 m behind the origin and 41.54 m forward. Allow for the whole rig.
export const QUAY = Object.freeze({x:578, z:-156, y:2.95, fingers:Object.freeze([-213,-119]),
  half:7, offset:23.5, start:535, tip:609, lead:96, width:40, aft:38, bow:46});
export const WHARF_NAME='Crimson Wharf';
export const remoteOn=()=>typeof location==='undefined'||!/[?&](sailall|eastport|coast)=0(?:&|$)/.test(location.search||'');
// Same stations used by the rendered Crimson pile bents.
export function eastPileStations(start,end){
  const span=end-start-2.2,n=Math.ceil(span/6.25);
  return Array.from({length:n+1},(_,i)=>start+1.1+span*i/n);
}
export function eastPort(toHarbor=(x,z)=>[x,z]){
  const {x,y,z,half,offset,start,tip,fingers,lead}=QUAY;
  const berths=[],decks=[],circles=[],ladders=[],piles=[],east=Math.PI/2;
  const point=(x,z)=>{const [a,b]=toHarbor(x,z);return {x:a,z:b}};
  function walk(id,left,right,cz,width,ns=false){
    const p=ns?point(cz,(left+right)/2):point((left+right)/2,cz);
    decks.push({id:'east_'+id,...p,remote:true,yaw:ns?0:east,hw:width/2+(ns?.35:0),hl:(right-left)/2+.04,y,timber:1.05});
    for(const t of eastPileStations(left,right)) for(const side of [-1,1]) {
      const edge=side*(width*.5-.58);
      piles.push({x:ns?cz-edge:t,z:ns?t:cz+edge,r:.38,y0:-18.8,y1:y-.52});
    }
    const span=right-left, count=Math.ceil((span-width)/3.5);
    for(let i=0;i<=count;i++){
      const t=left+width/2+(span-width)*i/count;
      circles.push({...(ns?point(cz,t):point(t,cz)),r:width/2+.26,h:y+1.25,pier:true,remote:true});
    }
  }
  walk('walk',487,525,z,9);
  walk('quay',-221,-111,530,10,true);
  fingers.forEach((cz,j)=>{
    walk('pier'+(j+1),start,tip,cz,2*half);
    function ladder(id,x,z,dx,dz){
      ladders.push({id:'east_'+j+'_'+id,jetty:'east_'+j,climbable:true,kind:dx?'jetty_end':'jetty_side',
        frame:'foot',rung:[x+.2*dx,z+.2*dz],out:[dx,dz],land:[x-1.52*dx,z-1.52*dz],yTop:y});
    }
    ladder('tip',tip,cz,1,0);
    for(const side of [-1,1]){
      const shoreZ=cz+5.6*side,id='B'+(11+j*2+(side>0?1:0));
      ladder(id,543,cz+half*side,0,side);
      berths.push({id,remote:true,port:'crimson',...point(x,cz+offset*side),yaw:east,
        // Display guides and approach lanes size to the complete vessel.
        len:77,beam:36,quay:false,edge:point(x,cz+side*half),away:{x:0,z:side},out:{x:1,z:0},
        outLen:lead/1.6,ashore:{...point(573,shoreZ),y},
        signBollards:[toHarbor(573,shoreZ),toHarbor(605,shoreZ)],
        bollards:[toHarbor(557,shoreZ),toHarbor(589,shoreZ)]});
    }
  });
  return {berths,decks,circles,ladders,piles};
}

// Approach from open water. The closest stall always wins, including when
// occupied. Inside a lane, a bow-in ship backs out before coming about.
const smooth=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function eastApproach(s,b){
  if(!b?.remote)return null;
  const dx=s.x-b.x,dz=Math.abs(s.z-b.z);
  if(dx<0||dx>140||dz>QUAY.offset)return null;
  const within=dx<92;
  if(within&&(dz>3.4||Math.abs(Math.sin(s.yaw-b.yaw))>.07))
    return {reason:'approach',berth:b};
  return {berth:b};
}
export function eastGlide(from,b,k){
  const direct=from.x-b.x<92 && Math.cos(from.yaw-b.yaw)>.99;
  const pivot=direct?0:.46,stage=b.x+QUAY.lead;
  if(k<pivot){
    const u=smooth(k/.255),a=smooth((k-.255)/.205);
    return {x:from.x+(stage-from.x)*u,z:from.z+(b.z-from.z)*u,yaw:from.yaw+turn(b.yaw-from.yaw)*a};
  }
  const u=1-smooth((k-pivot)/(1-pivot));
  return {x:b.x+(direct?from.x-b.x:QUAY.lead)*u,z:b.z+(direct?from.z-b.z:0)*u,
    yaw:b.yaw+(direct?turn(from.yaw-b.yaw):0)*u};
}

// From a recall station, select only free space at the same port. Never send a
// ship to the other side of the island just because the local pier is full.
export function recallAt(docking,W){
  if(!docking||!W||W.swim)return null;
  let first=null,d2=36;
  for(const b of docking.berths||[]){
    const d=(W.x-b.ashore.x)**2+(W.z-b.ashore.z)**2;
    if(d<d2){first=b;d2=d}
  }
  if(!first)return null;
  const candidates=docking.berths.filter(b=>!!b.remote===!!first.remote&&docking.isFree(b));
  candidates.sort((a,b)=>Math.hypot(a.ashore.x-W.x,a.ashore.z-W.z)-Math.hypot(b.ashore.x-W.x,b.ashore.z-W.z));
  return {port:first.port||'harbor',target:candidates[0]||null};
}
