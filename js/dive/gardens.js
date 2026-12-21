import * as T from 'three';
import {createShoals} from './shoals.js';
import {seeded} from './mesh.js';
import {reefLight,upwell} from './lighting.js';
import {bake,dives} from './bake.js';
function unpack(data){
 const geo=new T.BufferGeometry();
 for(const [a,k,n] of [['position','pos',3],['color','color',3],['reef','reef',2]])geo.setAttribute(a,new T.BufferAttribute(data[k],n));
 geo.setIndex(new T.BufferAttribute(data.idx,1));geo.computeBoundingSphere();return geo;
}
export function buildDiveSite(q,low=false,data=bake(q,low)){
 const [mode,variant]=dives[q.id],root=new T.Group();
 root.name='dive_'+q.id;root.userData.noMerge=true;

 const geo=unpack(data.staticPart),light=new T.DataTexture(data.tex,data.width,data.width);
 light.minFilter=light.magFilter=T.LinearFilter;light.wrapS=light.wrapT=T.RepeatWrapping;light.needsUpdate=true;
 const uniforms={tide:{value:0},loot:{value:1}};
 const m=reefLight(light,uniforms),area=new T.Mesh(geo,m),top=new T.Mesh(unpack(data.lid),m);
 top.position.set(0,.76,-.51);top.name='Strongbox lid';area.name=mode+' and adjacent reef';
 root.add(area,top);
 const solids=data.solids,fish=createShoals(root,variant,low,mode,solids);
 upwell(root,seeded(q.seed*43),low,uniforms);
 let rise=0,last=-1;
 function update(t,eye,recovered=false){
  const dt=last<0||last>t?1:Math.min(.18,t-last);last=t;
  rise+=((recovered?1:0)-rise)*Math.min(1,dt*3.8);
  top.rotation.x=-1.68*rise;uniforms.tide.value=t%8192;uniforms.loot.value=1-rise;
  fish(t,eye);
 }
 function blocked(x,y,z,camera=false){
   const r=camera?.085:.285,h=camera?.1:1.12;
   for(const b of solids)if(y+h>b[1]&&y-.085<b[4]&&x>b[0]-r&&x<b[3]+r&&z>b[2]-r&&z<b[5]+r)return true;
   return false;
 }
 function dispose(){
   root.removeFromParent();const materials=new Set(),geos=new Set();
   root.traverse(x=>{if(x.geometry)geos.add(x.geometry);if(x.material)materials.add(x.material);if(x.isInstancedMesh)x.dispose()});
   for(const x of geos)x.dispose();for(const x of materials)x.dispose();light.dispose();root.clear();
 }
 return {mode,variant,root,solids,update,blocked,dispose};
}
