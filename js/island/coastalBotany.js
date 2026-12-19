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
const shaped=new WeakMap();
/** Preserve trunk vertices, UV cards, broad makes of each crown and geometry
 * count; give leaf rows clustered shades instead of a single green slab. */
export function coastCanopy(source){
  if(shaped.has(source))return shaped.get(source);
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
  shaped.set(source,g);return g;
}
/** Same authored tree instances and mesh; a small elevated-only budget on Low. */
export function coastRidgeBudget(low, ridge){
  return {cap:Math.floor((low?15:36)*ridge), reach:(low?210:330)+(low?310:290)*ridge,
    split:low?365:475, stride:low?12:8};
}
