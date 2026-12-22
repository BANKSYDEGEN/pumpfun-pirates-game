import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location=new URL('http://localhost/?coast=1');
const F=await import('../js/island/foot.js');
const D=F.SKULL_DESCENT,O=F.SKULL;
const {skullTunnelMove}=await import('../js/island/skullCaveArt.js');
test('enter and backtrack every side cut at both ore faces',()=>{
  assert.equal(D.mines.length,6);
  assert.equal(D.mines.filter(m=>m.side===1).length,3);
  for(const m of D.mines)for(const node of m.nodes){
    const route=[D.routes.spine[m.station],...m.path,node.stand];
    for(const points of [route,route.toReversed()]){
      let [x,y,z]=points[0];
      for(let j=1;j<points.length;j++){
        const a=points[j-1],b=points[j],n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.11);
        for(let i=1;i<=n;i++){
          const [u,,v]=a.map((s,k)=>s+(b[k]-s)*i/n);
          const h=D.floor(u,v,.42);
          assert.ok(h!=null&&Math.abs(y-h)<.13,m.title+' slope or lip');
          assert.equal(skullTunnelMove(u,y,v,x,z,D),false,m.title+' obstructed');
          const range=F.skullWeatherRange(u,v);
          assert.ok(range&&range[0]<h&&range[1]>h+3.4);
          assert.ok(F.H(O.x-u,O.z-v)>h+O.y+3.5,m.title+' terrain');
          x=u;y=h;z=v;
        }
      }
    }
    assert.ok(D.blocked(...node.pos));assert.ok(D.blocked(...m.cart));
    assert.ok(F.skullWeatherRange(m.center[0],m.center[2])[1]>=m.center[1]+m.crest);
  }
});
test('mine openings clear the camera and all decorative veins render',async()=>{
  const T=await import('three');
  const {createLowerGallery}=await import('../js/island/skullVault.js');
  const pt=([x,y,z])=>new T.Vector3(O.x-x,O.y+y+1.48,O.z-z);
  for(const low of [true,false]){
    const lower=createLowerGallery(D,low,{value:0},[]);
    assert.equal(lower.sites,undefined,'no registered gather sites');
    lower.update(pt(D.hub),true);lower.root.updateMatrixWorld(true);
    const meshes=[];
    lower.root.traverse(o=>{if(o.name.startsWith('skull_lower_'))meshes.push(o)});
    for(const m of D.mines){
      const path=[D.routes.spine[m.station],...m.path];
      for(let i=1;i<path.length;i++){
        const a=pt(path[i-1]),v=pt(path[i]).sub(a);
        const ray=new T.Raycaster(a,v.clone().normalize(),0,v.length());
        assert.equal(ray.intersectObjects(meshes).length,0,m.title+' eye height');
      }
      for (const node of m.nodes) {
        const ore=lower.root.getObjectByName('skull_ore_'+node.id)?.geometry;
        assert.ok(ore && ore.index.count>0,'decorative ore geometry');
        assert.ok(ore.attributes.position.array.every(Number.isFinite));
      }
    }
  }
});
