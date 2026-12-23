import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../js/pirateGLB.js',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('function capTex(gl,url)'),source.indexOf('// [v364 BANKSY'));
function fixture(itemCap=512,texCap=1024){
  const canvases=[];
  class Bitmap {constructor(w,h){this.width=w;this.height=h;this.closed=0;}close(){this.closed++;}}
  const ctx={ImageBitmap:Bitmap,document:{createElement(tag){assert.equal(tag,'canvas');const canvas={width:0,height:0,gets:[],draws:[],getContext(kind,opts){this.gets.push([kind,opts]);return {drawImage:(...args)=>this.draws.push(args)};}};canvases.push(canvas);return canvas;}},ITEM_CAP:itemCap,TEX_CAP:texCap,V7_CAP:1024};
  vm.createContext(ctx);const cap=vm.runInContext('const _capped=new WeakMap();\n'+fn+'\ncapTex',ctx);
  const tex=(img)=>({image:img,needsUpdate:false});const gl=(material)=>({scene:{traverse(cb){cb({material});}}});
  return {cap,canvases,Bitmap,tex,gl};
}
test('all four trouser base-colour families use CPU backing at their existing cap, not normal/other maps',()=>{
 for(const limit of [512,1024])for(const name of ['classic_pants','canvas_pants','sailor_trousers','leather_breeches'])for(const rig of ['male','female'])for(const lod of ['hi','lo']){
  const f=fixture(limit),a=new f.Bitmap(2048,2048),b=new f.Bitmap(2048,2048),c=new f.Bitmap(2048,1024),map=f.tex(a),normalMap=f.tex(b),roughnessMap=f.tex(c),g=f.gl({map,normalMap,roughnessMap});
  assert.equal(f.cap(g,`assets/pirates/items/v7m_fit/${name}_${rig}_${lod}.glb`),g);
  assert.equal(f.canvases.length,3);
  assert.deepEqual(JSON.parse(JSON.stringify(map.image.gets)),[['2d',{willReadFrequently:true}]]);
  assert.equal(normalMap.image.gets[0][1],undefined);assert.equal(roughnessMap.image.gets[0][1],undefined);
  assert.deepEqual([map.image.width,map.image.height,normalMap.image.width,normalMap.image.height,roughnessMap.image.width,roughnessMap.image.height],[limit,limit,limit,limit,limit,limit/2]);
  assert.deepEqual([a.closed,b.closed,c.closed],[1,1,1]);assert.equal(map.needsUpdate,true);assert.equal(normalMap.needsUpdate,true);
 }
});
test('no canvas allocation for uncapped maps or new residency outside the existing source-image cache',()=>{
 const f=fixture(512),small=new f.Bitmap(512,512),large=new f.Bitmap(2048,2048),map=f.tex(small),normalMap=f.tex(large),g=f.gl({map,normalMap});
 f.cap(g,'assets/pirates/items/v5/classic_pants_male_lo.glb');assert.equal(map.image,small);assert.equal(small.closed,0);assert.equal(f.canvases.length,1);assert.equal(normalMap.image.gets[0][1],undefined);
 const shared=new f.Bitmap(2048,2048),a=f.tex(shared),b=f.tex(shared),gg=f.gl([{map:a},{map:b}]);
 f.cap(gg,'assets/pirates/items/v5/canvas_pants_male_hi.glb');assert.equal(a.image,b.image);assert.equal(shared.closed,1);assert.equal(f.canvases.length,2);
 const others=fixture(1024),x=others.tex(new others.Bitmap(2048,2048));others.cap(others.gl({map:x}),'assets/pirates/items/v5/shirt_male_hi.glb');assert.equal(x.image.gets[0][1],undefined);
 const max=fixture(4096,4096),uncapped=max.tex(new max.Bitmap(2048,2048));max.cap(max.gl({map:uncapped}),'assets/pirates/items/v5/classic_pants_male_hi.glb');assert.equal(max.canvases.length,0);
 assert.match(source,/\.then\(gl=>capTex\(gl,url\)\)/);
});
