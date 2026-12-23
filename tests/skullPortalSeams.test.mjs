import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location=new URL('http://localhost/?coast=1');
const T=await import('three');
const F=await import('../js/island/foot.js');
const {mouths}=await import('../js/island/skullDescent.js');
const {createLowerGallery}=await import('../js/island/skullVault.js');
const {CH,G,X0,Z0}=F.TERRAIN,route=F.SKULL_DESCENT;

// Crop actual rendered triangles for the dense ray fans. Keep the cliff
// front-face culled and both faces of the existing tunnel lining.
function localMesh(mesh,m,side){
  const g=mesh.geometry,pts=[],src=g.attributes.position,ids=g.index?.array;
  const v=new T.Vector3();
  for(let i=0;i<(ids?.length??src.count);i+=3){
    const take=j=>v.fromBufferAttribute(src,ids?ids[i+j]:i+j).applyMatrix4(mesh.matrixWorld);
    take(0);
    if(Math.abs(v.x-m.x)>10||Math.abs(v.z-m.z)>10)continue;
    for(let k=0;k<3;k++){take(k);pts.push(v.x,v.y,v.z);}
  }
  const cut=new T.BufferGeometry();
  cut.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  return new T.Mesh(cut,new T.MeshBasicMaterial({side}));
}
for(const step of [1,2])for(const m of mouths){
  test(m.name+' portal, '+(step===1?'high':'low')+' — sealed slope, sill and walkable opening',t=>{
    const chunk=(x,o)=>Math.floor((x-o)/(CH*G));
    const geo=F.chunkGeo(chunk(m.x,X0),chunk(m.z,Z0),step);
    const bank=localMesh(new T.Mesh(geo),m,T.FrontSide);
    const gallery=createLowerGallery(route,step===2,{value:0},[]);
    gallery.update(new T.Vector3(m.x,m.y,m.z));
    gallery.root.updateMatrixWorld(true);
    const tunnel=localMesh(gallery.root.getObjectByName('skull_lower_'+m.name),m,T.DoubleSide);
    const both=[bank,tunnel],ray=new T.Raycaster();
    const at=(d,h,s)=>new T.Vector3(m.x+d*m.into,m.y+h,m.z+s);
    let probes=0,worst=0;
    function hit(meshes,from,to){
      probes++;
      ray.far=from.distanceTo(to);ray.set(from,to.sub(from).normalize());
      return ray.intersectObjects(meshes,false)[0];
    }
    // Catch a slit above the lintel from either side of the spur.
    for(const yaw of [-.47,0,.47])for(const pitch of [-.26,0,.21]){
      for(let h=4.31;h<7.48-4*Math.max(pitch,0);h+=.16)for(let s=-1.93;s<2;s+=.17){
        const eye=d=>at(d,h+d*pitch,s+d*yaw);
        assert.ok(hit([bank],eye(-2.38),eye(4.06)),'sky above entrance '+[yaw,pitch,h,s]);
      }
    }
    // Probe down on either side of each diagonal and along all three
    // terrain joins. The collision roof must be the first surface hit.
    for(let d=.013;d<4;d+=.119)for(let s=-3.984;s<4;s+=.133){
      const p=at(d,0,s),a=hit([bank],at(d,18,s),p.clone());
      assert.ok(a,'open bank '+[d,s]);
      const error=Math.abs(a.point.y-route.crown(p.x,p.z));
      worst=Math.max(worst,error);
      assert.ok(error<.002,'ridge mismatch '+[d,s,error]);
    }
    for(let s=-1.55;s<=1.55;s+=.075){
      assert.ok(hit(both,at(-.004,.01,s),at(.014,.01,s)),'light under tread '+s);
      for(const h of [.19,1.69,2.52]){
        const rise=m.into===-1?.825:0;
        assert.equal(hit(both,at(-1.5,h+rise*1.5,s),at(1.2,h,s)),undefined,'blocked passage '+[h,s]);
      }
    }
    t.diagnostic(JSON.stringify({probes,worst}));
  });
}
test('both trail lamps clear the spur and stay seated on their verges',()=>{
  const fires=[];
  F.buildInland(new Proxy({},{get:()=>[0,0,1,1]}),true,fires);
  for(const m of mouths){
    const lamps=fires.filter(f=>!f.cave&&Math.hypot(f.x-m.x,f.z-m.z)<16);
    assert.equal(lamps.length,1);
    const {x,y,z}=lamps[0];
    assert.ok(Math.abs(z-m.z)>3.1||(x-m.x)*m.into < -10&&m.name==='east');
    assert.ok(Math.abs(y-2.75-F.H(x,z))<.16);
  }
});
