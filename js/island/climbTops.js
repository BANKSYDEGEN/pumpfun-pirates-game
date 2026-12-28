// Local coordinates before and after a small movement. Only an existing
// overlap can slide or retreat. If the centre is inside the solid, require
// progress toward its closest face, never through the opposite one.
export function leavingBox(px,pz,x,z,hx,hz,radius){
  const gx=Math.abs(px)-hx,gz=Math.abs(pz)-hz,before=Math.max(gx,gz);
  if(before>=radius)return false;
  // At an outside corner, adjacent segments can have slightly different
  // rotations. The normal points from the closest corner to the body.
  if(gx>0&&gz>0)return gx*Math.sign(px)*(x-px)+gz*Math.sign(pz)*(z-pz)>=-1e-9;
  const eps=before<0?1e-9:-1e-9;
  return (gx>=gz-1e-9 && (px===0?Math.abs(x):(x-px)*Math.sign(px))>=eps)||
         (gz>=gx-1e-9 && (pz===0?Math.abs(z):(z-pz)*Math.sign(pz))>=eps);
}

// Only surveyed, load-bearing tops can be climbed. Keep the collider itself
// as the handle so deleting or moving an editor prop retires its floor too.
export function topY(o,x,z){
  // Long stair guards retain one editor identity. Their collision and
  // landing height follows the actual flight, including the level turns.
  if(o.copingY)return o.copingY(x,z);
  if(!o.grade)return o.y1;
  const v=(x-o.x)*o.s+(z-o.z)*o.c;
  const run=o.shed ? o.hz+Math.max(-o.hz,Math.min(o.hz,v)) : Math.min(o.hz,Math.abs(v));
  const height=o.y1-o.grade*run;
  if(o.crossPeak==null)return height;
  return Math.max(height,o.crossPeak-o.crossGrade*Math.abs((x-o.x)*o.c-(z-o.z)*o.s));
}
export function onTop(o,x,z,pad=0){
  const u=x-o.x,v=z-o.z;
  return Math.abs(u*o.c-v*o.s)<=o.hx+pad && Math.abs(u*o.s+v*o.c)<=o.hz+pad;
}

// The walker moves horizontally in substeps but resolves gravity once per
// frame. Allow the next stride up tiles only while already on that roof.
export function aboveTop(o,x,z,y,px,pz){
  const h=topY(o,x,z);
  if(y>=h-.015)return true;
  if(!o.grade||px==null||!onTop(o,px,pz))return false;
  return y>=Math.max(o.eave-.025,h-.91);
}

export function topIndex(){
  const map=new Map(), key=(x,z)=>Math.floor(x/8)*65536+Math.floor(z/8);
  function add(o){
    const r=Math.hypot(o.hx,o.hz)+.46;
    for(let i=Math.floor((o.x-r)/8);i<=Math.floor((o.x+r)/8);i++)
      for(let j=Math.floor((o.z-r)/8);j<=Math.floor((o.z+r)/8);j++){
        const k=i*65536+j;
        if(!map.has(k))map.set(k,[]);
        map.get(k).push(o);
      }
  }
  function at(x,z,y,probe=false){
    if(y==null)return null;
    const list=map.get(key(x,z));
    if(!list)return null;
    let best=null,h=-Infinity;
    for(const o of list){
      if(o.off||o.sup||o.vaultOnly&&!probe||!onTop(o,x,z))continue;
      const height=topY(o,x,z);
      const threshold=!probe&&o.grade?Math.max(o.eave-.025,height-.91):height-.015;
      if(y>=threshold&&height>h){best=o;h=height;}
    }
    return best;
  }
  function ceiling(x,z,y){
    const list=map.get(key(x,z));
    if(!list)return null;
    let h=null;
    for(const o of list){
      if(o.off||o.sup||!o.grade||y>=o.y0||!onTop(o,x,z,.15))continue;
      h=Math.min(h??Infinity,o.y0);
    }
    return h;
  }
  return {at,add,ceiling};
}

export function roofBand(eave,run,pitch,depth=.24,shed=false){
  const grade=Math.tan(pitch);
  return {walkTop:true,grade,eave,shed,y0:eave-depth,y1:eave+run*grade};
}

// Same placements for the near and phone models. The upper crate is real
// cover, so it is present even when the decorative fittings are culled.
export const wharfStack=s=>[
  [526.56,-156+s*17.23,1.36,2.95],
  [526.56,-156+s*18.69,1.25,2.95],
  [526.56,-156+s*17.72,.935,2.95+1.36]
];
export const pierCase=(mid,side)=>side===1
  ? [549.64,mid+5.25,1.24,2.95] : [599.78,mid-5.31,1.31,2.95];
export const wharfCrates=[...wharfStack(-1),...wharfStack(1)];
for(const mid of [-213,-119])wharfCrates.push(pierCase(mid,1),pierCase(mid,-1));
