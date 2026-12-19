// Upgraded understory and wildflowers, reusing the existing foliage atlas.
import * as THREE from 'three';

function builder(){
  const p=[], c=[], m=[], s=[], uv=[];
  const color=new THREE.Color();
  return {
    tri(a,b,d,tones,mat,coords=null){
      for (const [i,q] of [a,b,d].entries()) {
        p.push(...q); uv.push(...(coords?.[i] || [0,0])); color.setHex(tones[i]); c.push(color.r,color.g,color.b);
        m.push(mat);s.push(Math.min(1,Math.hypot(q[0],q[2])*.44 + Math.max(0,q[1])*.32));
      }
    },
    mesh(){
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
      g.setAttribute('aMat',new THREE.Float32BufferAttribute(m,1));
      g.setAttribute('aSway',new THREE.Float32BufferAttribute(s,1));
      g.setAttribute('aCardUv',new THREE.Float32BufferAttribute(uv,2));
      g.computeVertexNormals();
      return g;
    },
  };
}
const TAU=2*Math.PI;
const atlasTone=[
 [0x9caf89,0xc2c9a7,0xd9dfb2],
 [0x9cae8f,0xbcccaf,0xd2dfb8],
 [0xa6aa82,0xc6cca0,0xe0ddac],
];

/** Layered coastal ferns and waxy broad foliage. Each card uses the already
 * loaded atlas. The previous 48/10-triangle budget and <=1.8 m radius remain. */
export function coastalShrub(low, cards=true){
  const b=builder(),n=low?5:12,mat=cards?14:0;
  for(let k=0;k<n;k++){
    const ring=low?k>2:k>=7, i=low?k:ring?k-7:k;
    const a=(ring?.52:0)+i*TAU/(low?5:ring?5:7)+.12*Math.sin(k*7);
    const ux=Math.cos(a),uz=Math.sin(a), wx=-uz,wz=ux;
    const radius=(ring?1.05:1.56)+.18*Math.sin(8*k+.6), w=(ring?.46:.42)+.06*Math.sin(4*k+1.2);
    const h=(ring?1.02:.79)+.12*Math.sin(5.4*k+.5), lift=(ring?.75:.58)*h;
    const v=(d,y,lat)=>[ux*d+wx*lat,y,uz*d+wz*lat];
    // Fronts lift from a common base to form a bush-like silhouette; shorter
    // stems lean upright and long fronds arc outward rather than lying flat.
    const R=[v(.05,.26,-w*.32),v(.05,.26,w*.32)];
    const M=[v(radius*.48,h,-w),v(radius*.48,h+.06,w)];
    const E=[v(radius,lift,-w*.56),v(radius,lift+.16,w*.58)];
    const [base,shade,edge]=atlasTone[k%3];
    // The stock fern band lies left of the stock waxy broadleaf band; both
    // atlases (desktop and Low) use these same texel-aligned spans.
    const u=ring?.505:.002, end=ring?.996:.496, v0=.741, v1=.867, um=(u+end)*.5;
    const strip=(J,K,ua,ub,l,r)=>{
      b.tri(J[0],K[0],J[1],[l,r,l],mat,[[ua,v0],[ub,v0],[ua,v1]]);
      b.tri(J[1],K[0],K[1],[l,r,r],mat,[[ua,v1],[ub,v0],[ub,v1]]);
    };
    if(low)strip(R,E,u,end,base,edge);
    else {strip(R,M,u,um,base,shade);strip(M,E,um,end,shade,edge);}
  }
  return b.mesh();
}
/** Two small wildflower heads, bowed stems and tapered leaves, not discs. */
export function shoreWildflowers(){
  const b=builder();
  for(let i=0;i<2;i++){
    const x=i===0?-.13:.16,z=i===0?.10:-.10,h=i===0?.62:.43;
    const base=[x*.57,0,z*.57],y=.32+i*.015;
    b.tri(base,[x-.013,h,z],[x+.014,h,z],[0x50653d,0x788a5a,0x657c54],0);
    b.tri(base,[x,h,z-.017],[x,h,z+.014],[0x50653d,0x788a5a,0x657c54],0);
    const leaf=(lat,deep)=>b.tri([x,y,z],[x+lat,y+.11,z+deep],[x+lat*.25,y+.07,z-deep*.24],[0x516941,0x889c68,0x5e7750],0);
    leaf(.145,.06);leaf(-.13,-.068);
    const ctr=[x,h+.017,z],r=i===0?.128:.104;
    for(let j=0;j<5;j++){
      const a=j*TAU/5+i*.55, slope=Math.cos(a)*.037;
      const q=(angle,r,dy)=>[x+Math.cos(angle)*r,h+dy+slope,z+Math.sin(angle)*r];
      const l=q(a-.31,r*.72,.014),t=q(a,r,.044),rr=q(a+.31,r*.74,.015);
      b.tri(ctr,l,t,[0xf4dfb3,0xf5e9d4,0xfff3e1],0);
      b.tri(ctr,t,rr,[0xecd5ac,0xfff3e1,0xf4e8d0],0);
      const e=a+TAU/5;
      b.tri([x,h+.041,z],[x+Math.cos(e)*.038,h+.019,z+Math.sin(e)*.038],
        [x+Math.cos(a)*.038,h+.019,z+Math.sin(a)*.038],[0xffdd8c,0xe0b45c,0xf1cc79],0);
    }
  }
  return b.mesh();
}
const shaped=new WeakMap(), shapedLod=new WeakMap();
// The native detailed variant had long, thin buttress tips but the solid
// trunk is inside .79 m at the base. Only tuck those authored outer tips.
export function softenBroadleafBark(g, detail) {
  if (!detail) return;
  const p=g.attributes.position, m=g.attributes.aMat, n=g.attributes.normal;
  if (!p||!m||!n) return;
  const tips=new Set();
  for(let i=0;i<p.count;i++){
    if(m.getX(i)!==5)continue;
    m.setX(i,15); // broadleaf bark, not the shared palm-ring material
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,z);
    if(y>-.12||r<=.88)continue;
    const t=(.88+(r-.88)*.31)/r;
    p.setXYZ(i,x*t,y-.07,z*t);
    tips.add(i);
  }
  m.needsUpdate=true;
  if(!tips.size)return;
  // Restore the original normals wherever a changed root face did not
  // touch the vertex, so canopy shading and the trunk above stay identical.
  const old=n.array.slice(), touch=new Set(), idx=g.index;
  const at=i=>idx?idx.getX(i):i;
  for(let i=0;i<(idx?.count??p.count);i+=3){
    const a=at(i),b=at(i+1),c=at(i+2);
    if(tips.has(a)||tips.has(b)||tips.has(c)){touch.add(a);touch.add(b);touch.add(c);}
  }
  g.computeVertexNormals();
  for(let i=0;i<n.count;i++)if(!touch.has(i))n.setXYZ(i,old[i*3],old[i*3+1],old[i*3+2]);
  p.needsUpdate=n.needsUpdate=true;
  g.computeBoundingBox(); g.computeBoundingSphere();
}
/** Preserve the trunk proper, UV cards and crown silhouette/count. */

export function coastCanopy(source,lod=false){
  const cache=lod?shapedLod:shaped;
  if(cache.has(source))return cache.get(source);
  if(!source?.attributes.aMat || !source.attributes.color)return source;
  const g=source.clone(),pos=g.attributes.position, c=g.attributes.color, mat=g.attributes.aMat;
  for(let v=0;v<c.count;v++){
    const a=mat.getX(v);if(a!==6&&a!==14)continue;
    const x=pos.getX(v), y=pos.getY(v), z=pos.getZ(v);
    const patch=.5+.5*Math.sin(x*1.12+z*.88)*Math.cos(y*.79-z*.51);
    const sun=THREE.MathUtils.smoothstep(y,6.5,14), warm=.82+.18*sun;
    // Dappled outer leaf fans without bleaching the crown or removing coverage.
    c.setXYZ(v,c.getX(v)*warm*(.86+.29*patch),
      c.getY(v)*(.73+.22*sun+.12*patch),c.getZ(v)*(.74+.14*sun+.17*patch));
  }
  if(lod)shadeTreeLod(g);
  else softenBroadleafBark(g,true);
  cache.set(source,g);return g;
}
// Medium and budget broadleaves use baked leaf masses, not the shadowed
// textured crown. Match its forest-green albedo without tinting foliage
// siblings or adding per-pixel work to the Low renderer.
export function shadeTreeLod(geometry){
  const c=geometry?.attributes.color, m=geometry?.attributes.aMat;
  if(!c||!m)return;
  for(let i=0;i<c.count;i++){
    const layer=m.getX(i);
    if(layer===6||layer===14){
      c.setXYZ(i,c.getX(i)*.48,c.getY(i)*.37,c.getZ(i)*.26);
    }else if(layer===5){
      c.setXYZ(i,c.getX(i)*.83,c.getY(i)*.77,c.getZ(i)*.72);
    }
  }
  c.needsUpdate=true;
}
// Stable visual anchors, chosen once from the terrain's real collision-backed tree spots.
export const TREE_TILE = Object.freeze({
  low:  Object.freeze({ size: 53, starts: 210, ends: Object.freeze([365,535,750]), caps: Object.freeze([35,23,18]) }),
  high: Object.freeze({ size: 45, starts: 330, ends: Object.freeze([510,715,975]), caps: Object.freeze([40,30,22]) }),
});
export const COVER_TREE_RADIUS = 86; // 60 m on-foot musket + 14 m orbit + 6 m update window + margin
const jitter=(i,j,k)=>(((Math.imul(i,16379)^Math.imul(j,9151))+(k*0x45d9f3b))>>>0)%997/997;
/** One live-collider spot near a biased point in each tile; never invent trees or
 * snap positions to a grid. Lookup is independent of camera, altitude and yaw. */
export function bakeTreeTiles(spots, rules, chunkFor){
  const grid=new Map(), size=rules.size;
  for(const t of spots){
    const x=Math.floor(t[0]/size),z=Math.floor(t[2]/size),k=x*4096+z;
    let cell=grid.get(k);
    if(!cell){cell={x,z,pool:[]};grid.set(k,cell);}
    cell.pool.push(t);
  }
  const entries=[], rankOf=(x,z)=>((Math.imul(x,92837111)^Math.imul(z,689287499))>>>0);
  for(const {x,z,pool} of grid.values()){
    const jx=jitter(x,z,111),jz=jitter(z,x,233),cx=(x+.25+jx*.5)*size,cz=(z+.25+jz*.5)*size;
    let best=null,bestD=Infinity;
    const prefer=(t,t0,d,d0) => !t0 || d<d0 || (d===d0 && (t[0]<t0[0]||(t[0]===t0[0]&&t[2]<t0[2])));
    for(const t of pool){
      const d=(t[0]-cx)**2+(t[2]-cz)**2;
      if(prefer(t,best,d,bestD)){best=t;bestD=d;}
    }
    const add=(t,secondary,rank)=>{
      const chunk=chunkFor(t[0],t[2]);
      if(chunk)entries.push({t,chunk,rank,secondary});
    };
    add(best,false,rankOf(x,z));
    // Dense stands retain a second widely spaced native trunk in the closest
    // two bands, while single palm-side trees and open lawns stay sparse.
    if(pool.length>=12){
      const ax=(x+.20+(1-jx)*.6)*size,az=(z+.20+(1-jz)*.6)*size,minDist=(size*.36)**2;
      let alt=null,altD=Infinity;
      for(const t of pool){
        if((t[0]-best[0])**2+(t[2]-best[2])**2<minDist)continue;
        const d=(t[0]-ax)**2+(t[2]-az)**2;
        if(prefer(t,alt,d,altD)){alt=t;altD=d;}
      }
      if(alt)add(alt,true,rankOf(x+739,z+139));
    }
  }
  // Stable randomized priority prevents a narrow ring near a moving boundary.
  entries.sort((a,b)=>a.rank-b.rank||a.t[0]-b.t[0]||a.t[2]-b.t[2]);
  return {entries,stable:new Set(entries.map(e=>e.t)),bands:[[],[],[]],selected:[]};
}
export function collectTreeTiles(state,rules,x,z){
  for(const b of state.bands)b.length=0;
  state.selected.length=0;
  const [m0,m1,m2]=rules.ends, lo=rules.starts**2;
  for(const e of state.entries){
    if(!e.chunk.mesh.visible)continue;
    const d=(e.t[0]-x)**2+(e.t[2]-z)**2;
    if(d<lo||d>=m2*m2)continue;
    const i=d<m0*m0?0:d<m1*m1?1:2;
    if((i!==2||!e.secondary)&&state.bands[i].length<rules.caps[i])state.bands[i].push(e.t);
  }
  for(const b of state.bands)for(const t of b)state.selected.push(t);
  return state.selected;
}
