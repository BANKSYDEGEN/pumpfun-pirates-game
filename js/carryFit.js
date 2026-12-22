import * as T from 'three';
export const BINS=14;
const envelopeCache=new WeakMap(),spanCache=new WeakMap();
const v=new T.Vector3(),mat=new T.Matrix4();
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// Measure every displayed component (base, muzzle trim, scope, etc.) in the
// root weapon frame. Authored relics can hide the streamed body via layers.
function displayedParts(m){
  const parts=[];
  const walk=(o,parent)=>{
    if(o!==m&&(!o.visible||o.userData.outline||o.userData.carry))return;
    const x=parent.clone();
    if(o!==m){o.updateMatrix();x.multiply(o.matrix);}
    if(o.isMesh&&o.geometry?.attributes.position&&!(o===m&&m.userData.forge))parts.push([o.geometry,x]);
    for(const c of o.children)walk(c,x);
  };
  walk(m,mat.identity());
  const signature=parts.map(([g,M])=>[g.id,g.attributes.position.count,g.attributes.position.version,M.elements.join('/')].join(':')).join('|');
  return {parts,signature};
}
// The muzzle locator is not the end of the drawn art: forged cages,
// buttplates and attachments may extend past either end of that interval.
export function displayedGunSpan(m,muzzle){
  const {parts,signature}=displayedParts(m);
  const cached=spanCache.get(m);
  if(cached?.signature===signature&&cached.muzzle===muzzle)return cached.span;
  let lo=0,hi=muzzle;
  for(const [g,M] of parts){
    const P=g.attributes.position;
    for(let i=0;i<P.count;i++){
      const z=v.fromBufferAttribute(P,i).applyMatrix4(M).z;
      lo=Math.min(lo,z);hi=Math.max(hi,z);
    }
  }
  const span=[lo,hi];
  spanCache.set(m,{signature,muzzle,span});
  return span;
}
export function weaponSections(m,kind,lo,hi,n=BINS){
  const {parts,signature}=displayedParts(m);
  const cached=envelopeCache.get(m);
  if(cached&&cached.signature===signature&&cached.geo===parts[0]?.[0]?.attributes.position&&cached.lo===lo&&cached.hi===hi&&cached.n===n)return cached.value;
  const value=Array.from({length:n},()=>({x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity}));
  const at=(o,x,z)=>{o.x0=Math.min(o.x0,x);o.x1=Math.max(o.x1,x);o.z0=Math.min(o.z0,z);o.z1=Math.max(o.z1,z);};
  const zAxis=kind==='gun',axis=zAxis?'z':'y',side=zAxis?'y':'z';
  const bin=y=>clamp(Math.floor((y-lo)*n/(hi-lo)),0,n-1);
  for(const [g,M] of parts){
    const attr=g.attributes.position,index=g.index,nn=index?.count??attr.count;
    const a=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
    for(let k=0;k<nn;k+=3){
      for(let j=0;j<3;j++)a[j].fromBufferAttribute(attr,index?index.getX(k+j):k+j).applyMatrix4(M);
      const min=Math.min(a[0][axis],a[1][axis],a[2][axis]),max=Math.max(a[0][axis],a[1][axis],a[2][axis]);
      if(max<lo||min>hi)continue;
      for(let i=bin(min);i<=bin(max);i++){
        const l=lo+i*(hi-lo)/n,h=lo+(i+1)*(hi-lo)/n;
        // Clip triangle edges to the band, so long low-LOD panels and
        // thin attachments contribute even when no vertex lands in it.
        for(let j=0;j<3;j++){
          const p=a[j],q=a[(j+1)%3],d=q[axis]-p[axis];
          if(p[axis]>=l&&p[axis]<=h)at(value[i],p.x,p[side]);
          if(!d)continue;
          for(let j=0;j<2;j++){const t=((j?h:l)-p[axis])/d;if(t>0&&t<1){v.copy(p).lerp(q,t);at(value[i],v.x,v[side]);}}
        }
      }
    }
  }
  envelopeCache.set(m,{signature,value,lo,hi,n,geo:parts[0]?.[0]?.attributes.position});
  return value;
}
// A straight diagonal beyond every occupied bin. Empty air past the
// shoulder or butt must not pull a long gun off the jacket.
export function fitSling(need,len,limit=.39){
  let best=null;
  for(let q=-14;q<=14;q++){
    const slope=q/14*limit*len;let z0=Infinity;
    for(let i=0;i<need.length;i++)if(Number.isFinite(need[i]))z0=Math.min(z0,need[i]-slope*(i+.5)/need.length-Math.abs(slope)*.5/need.length);
    if(!Number.isFinite(z0))continue;
    let gap=0,worst=0,n=0;
    for(let i=0;i<need.length;i++)if(Number.isFinite(need[i])){const d=need[i]-z0-slope*(i+.5)/need.length;gap+=d;worst=Math.max(worst,d);n++;}
    gap/=n;const cost=gap+.21*worst+.014*Math.abs(slope)/len;
    if(!best||cost<best.cost)best={z0,slope,gap,cost};
  }
  return best;
}
