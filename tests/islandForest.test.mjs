import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
await import('../tools/roundabout_blender/node/reg.mjs');
const {forestGeometry}=await import('../js/island/forestGeometry.js');
const {shorePalm}=await import('../js/island/shorePalm.js');
const {islandForest,forestPlan}=await import('../js/island/forestCanopy.js');
const {TREE_STYLE,trunkSize,removeTreesIn,rayTrunk}=await import('../js/island/treeCollision.js');
const {TREE_TILE,bakeTreeTiles,collectTreeTiles}=await import('../js/island/coastalBotany.js');

for(const [name,make,maxTris] of [['broadleaf',forestGeometry,[1280,455,110]],['palm',shorePalm,[1660,400,114]]]) {
  test(name+' geometry stays rooted and carries valid layers at all three distances',()=>{
    for(let i=0;i<3;i++){
      const ys=[];
      for(let t=0;t<3;t++){
        const g=make(i,t),a=g.attributes,n=a.position.count;
        g.computeBoundingBox();
        for(const k of ['position','normal','uv','aMat','aSway','color']){
          assert.equal(a[k].count,n);assert.ok(a[k].array.every(Number.isFinite));
        }
        assert.ok(a.aSway.array.every(x=>x>=0&&x<=1));
        assert.ok(g.index.array.every(j=>j<n));
        assert.ok(g.index.count/3<=maxTris[t]);
        assert.ok(g.boundingBox.min.y<-.75);assert.ok(g.boundingBox.max.y>10);
        ys.push(g.boundingBox.max.y);
        let leafCount=0;
        for(let f=0;f<g.index.count;f+=3){
          const layer=a.aMat.getX(g.index.getX(f));
          assert.equal(layer,a.aMat.getX(g.index.getX(f+1)));
          assert.equal(layer,a.aMat.getX(g.index.getX(f+2)));
          assert.ok(layer>=0&&layer<=(name==='palm'?1:4));
          if(layer)leafCount++;
        }
        assert.ok(leafCount>15);
        for(let j=0;j<n;j++)if(a.position.getY(j)<=.25)assert.ok(a.aSway.getX(j)<.02);
        console.log(name,i,t,'triangles',g.index.count/3,'height',ys.at(-1).toFixed(2));
      }
      assert.ok(Math.max(...ys)-Math.min(...ys)<1.2,'height discontinuity '+ys);
    }
  });
}
test('ordinary, ultra and compact batches keep the original reach and spill over safely',()=>{
  for(const [low,ultra]of [[true,false],[false,false],[false,true]]){
    const rows=forestPlan(low,ultra);
    assert.equal(new Set(rows.map(b=>b.id)).size,rows.length);
    for(const kind of ['trees','palms']){
      const batches=rows.filter(b=>b.kind===kind);
      const last=batches.at(-1);
      assert.equal(last.variant,-1);
      assert.equal(last.max,low?210:kind==='trees'?330:360);
      assert.equal(last.cap,low?(kind==='trees'?520:200):(kind==='trees'?1700:600));
      assert.ok(batches.every(b=>!b.shadow||(!low&&b.tier===0)));
      for(let d=0;d<last.max;d+=.25)for(let variant=0;variant<3;variant++){
        const hits=batches.filter(b=>d<b.max&&(b.variant<0||b.variant===variant));
        assert.ok(hits.length);assert.equal(hits.at(-1),last);
        if(d<12)assert.equal(hits[0].tier,low?1:0);
      }
    }
  }
});
test('shared timber, matching cutout depth and shade, no depth pass on compact',()=>{
  for(const low of [true,false]){
    const rig=islandForest({low});
    for(const b of rig.batches){
      const m=rig.mesh(b);
      assert.ok(m.isInstancedMesh);
      assert.equal(m.geometry,rig.mesh(b).geometry);
      assert.equal(m.count,b.cap);
      assert.equal(!!m.customDepthMaterial,b.shadow);
      for(const material of [m.material,m.customDepthMaterial].filter(Boolean)){
        const s={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>\n#include <alphatest_fragment>',uniforms:{}};
        material.onBeforeCompile(s);
        if(!b.palm)assert.match(s.fragmentShader,/spray.a<CUT_EDGE/);
        assert.match(s.vertexShader,/uForestTime/);
        assert.equal(s.uniforms.uForestC,rig.uniforms.uForestC);
      }
    }
    assert.equal(rig.plaza(2,3).count,3);
  }
});
test('cutting an obstacle still clears the same movement and musket cover trunk',()=>{
  const a=[0,1,0,.5],b=[8,1,8,.3],spots={trees:[a],palms:[b]},colliders=new Map();
  for(const [p,kind]of [[a,'trees'],[b,'palms']]){
    const [r,trunk]=trunkSize(kind,p[3],TREE_STYLE.natural);
    colliders.set(p,{x:p[0],z:p[2],r,trunk});
  }
  assert.ok(rayTrunk([-3,1,0],[1,0,0],colliders.get(a),0,0,20)>0);
  assert.equal(removeTreesIn(spots,colliders,x=>x<1),1);
  assert.equal(spots.trees.length,0);
  assert.ok(colliders.get(a).off);assert.equal(spots.palms[0],b);
});
test('far bands use original visible reference spots and respect their caps',()=>{
  const pts=Array.from({length:1500},(_,i)=>[(i%50)*36-900,5,Math.floor(i/50)*37-555,.3]);
  const chunk={mesh:{visible:true}};
  for(const rules of Object.values(TREE_TILE)){
    const tiles=bakeTreeTiles(pts,rules,()=>chunk);
    const outer=collectTreeTiles(tiles,rules,0,0);
    assert.ok(outer.length>=1&&outer.length<=rules.caps.reduce((a,b)=>a+b,0));
    assert.ok(outer.every(p=>tiles.stable.has(p)&&Math.hypot(p[0],p[2])>=rules.starts));
    assert.equal(new Set(outer).size,outer.length);
    chunk.mesh.visible=false;assert.equal(collectTreeTiles(tiles,rules,0,0).length,0);chunk.mesh.visible=true;
  }
});
test('forest integration keeps unrelated plant and cover calls',()=>{
  const src=readFileSync(new URL('../js/island/foot.js',import.meta.url),'utf8');
  for(const key of ['islandForest({','woodland.mesh(g)','PV.PALM_SPOTS.filter','coastalShrub(low)','firstTrunkHit(','removeTreesIn(','bakeTreeTiles(','collectTreeTiles('])assert.ok(src.includes(key),key);
});

test('near palm and canopy share actual color and depth materials with immutable geometry species',()=>{
  const f=islandForest({low:false});
  const a=f.mesh(f.batches.find(b=>!b.palm&&b.tier===0));
  const b=f.mesh(f.batches.find(b=>b.palm&&b.tier===0));
  for(const [x,y] of [[a.material,b.material],[a.customDepthMaterial,b.customDepthMaterial]]){
    assert.equal(x.customProgramCacheKey(),y.customProgramCacheKey());
    assert.equal(x,y);
    const before=()=>({vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>\n#include <alphatest_fragment>\n#include <normal_fragment_maps>',uniforms:{}});
    const p=before(),q=before();x.onBeforeCompile(p);y.onBeforeCompile(q);
    assert.equal(p.vertexShader,q.vertexShader);assert.equal(p.fragmentShader,q.fragmentShader);
    assert.match(p.vertexShader,/vForestPalm=aForestPalm/);assert.match(p.fragmentShader,/varying float vForestPalm/);
    assert.ok(a.geometry.getAttribute('aForestPalm').array.every(x=>x===0));
    assert.ok(b.geometry.getAttribute('aForestPalm').array.every(x=>x===1));
    assert.equal(p.uniforms.uForestC,q.uniforms.uForestC);
  }
  const am=f.mesh(f.batches.find(b=>!b.palm&&b.tier===1)),bm=f.mesh(f.batches.find(b=>b.palm&&b.tier===1));
  assert.notEqual(am.material.customProgramCacheKey(),bm.material.customProgramCacheKey());
});
