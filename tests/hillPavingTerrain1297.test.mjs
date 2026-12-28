import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import './helpers/threeRegister.mjs';
const THREE=await import('three');
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
function section(file,from,to,bindings,result) {
  const src=readFileSync(new URL('../js/island/'+file+'.js',import.meta.url),'utf8');
  const i=src.indexOf(from),j=src.indexOf(to,i+from.length);
  assert.ok(i>=0&&j>i);
  return Function(...Object.keys(bindings),src.slice(i,j).replaceAll('export ','')+'\nreturn '+result)(...Object.values(bindings));
}
const pathDeckY=section('foot','function pathDeckY(','// [perf-plaza]',{},'pathDeckY');

// The dock seam is provided by the real plaza. The synthetic fixture above
// still checks its exact endpoint while this independent real-data guard
// checks the actual refined 2 m urban triangle surface (not only Htri).
test('Hill Street road and walk deck remain on top of actual rendered urban terrain',async()=>{
  globalThis.location=new URL('http://localhost/?coast=1');
  const F=await import('../js/island/foot.js'), COLI=await import('../js/island/coliseum.js');
  let mesh,deck;
  const build=section('foot','const STREET_GRAVEL =','export function buildStreet(',{
    ...F,THREE,COLI,RB_ON:true,X0:-940,Z0:-820,G:4,sm,
    W:(_,g)=>mesh=g,addDeck:d=>deck=d
  },'buildStreetGravel');
  assert.equal(build({}).decks,1);
  const terrain=F.chunkGeo(1,2,1),pos=terrain.attributes.position,ix=terrain.index.array,bins=new Map();
  for(let i=0;i<ix.length;i+=3){
    const [a,b,c]=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(pos,ix[i+j]));
    const x0=Math.min(a.x,b.x,c.x),x1=Math.max(a.x,b.x,c.x),z0=Math.min(a.z,b.z,c.z),z1=Math.max(a.z,b.z,c.z);
    if(x0>-430||x1<-590||z0>-75||z1<-95)continue;
    for(let x=Math.floor(x0/2);x<=Math.floor(x1/2);x++)for(let z=Math.floor(z0/2);z<=Math.floor(z1/2);z++){
      const k=x+':'+z,bin=bins.get(k)||[];bins.set(k,bin);bin.push([a,b,c]);
    }
  }
  function bed(x,z){
    let y=-Infinity;
    for(const [a,b,c] of bins.get(Math.floor(x/2)+':'+Math.floor(z/2))||[]){
      const ax=b.x-a.x,az=b.z-a.z,bx=c.x-a.x,bz=c.z-a.z,dx=x-a.x,dz=z-a.z,d=ax*bz-az*bx;
      if(Math.abs(d)<1e-9)continue;
      const u=(dx*bz-dz*bx)/d,v=(ax*dz-az*dx)/d;
      if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)y=Math.max(y,a.y+u*(b.y-a.y)+v*(c.y-a.y));
    }
    assert.ok(Number.isFinite(y),'missing native terrain '+x+','+z);
    return y;
  }
  const p=mesh.attributes.position,n=mesh.attributes.normal,t=new THREE.Vector3();
  let sampled=0,clearance=Infinity,maxWalkDelta=0;
  for(let i=0;i<p.count;i+=3){
    const [a,b,c]=[0,1,2].map(j=>new THREE.Vector3().fromBufferAttribute(p,i+j));
    assert.ok(n.getY(i)>.25);
    for(let j=0;j<=8;j++)for(let k=0;k<=8-j;k++){
      const u=j/8,v=k/8;
      t.copy(a).multiplyScalar(1-u-v).addScaledVector(b,u).addScaledVector(c,v);
      clearance=Math.min(clearance,t.y-bed(t.x,t.z));
      if(u>0&&v>0&&u+v<1){
        const y=pathDeckY(deck,t.x,t.z);assert.ok(Number.isFinite(y));
        maxWalkDelta=Math.max(maxWalkDelta,Math.abs(t.y-y));
      }
      sampled++;
    }
  }
  assert.ok(sampled>200000);
  assert.ok(clearance>.001,'paving under drawn terrain '+clearance);
  assert.ok(maxWalkDelta<.00008,'render/foot deck mismatch '+maxWalkDelta);
  terrain.dispose();mesh.dispose();
});
