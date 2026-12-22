import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture,params} from './helpers/bridgeFootFixture.mjs';

const fx=fixture(false);
const {floor,F,HB,HR,pt,path,walk,T}=fx;
const {STREET_SIGN_SPOTS}=await import('../js/islandGeography.js');
const {RB}=await import('../js/island/areas/ropeBridge.js');
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');

test('east approach is registered as two real decks; no removed waterfall or street-sign dressing returns',()=>{
  const land=floor.AREA_DECKS.find(d=>d.id==='rb_hb_east_land'),ramp=floor.AREA_DECKS.find(d=>d.id==='rb_hb_east_ramp');
  assert.equal(land.y,HB.yb);assert.equal(ramp.y,land.y);
  assert.equal(STREET_SIGN_SPOTS.length,0);
  assert.doesNotMatch(src('js/islandGeography.js'),/hangman_bridge|boardwalk_market|blades:/);
  assert.doesNotMatch(src('js/island/areas/hillRound.js'),/belvedere_sign|falls\.glb|falls_blender|waterfallCorridor|from ['"].*falls/);
  assert.doesNotMatch(src('js/island/areas/index.js'),/fallsBlender|waterfallCorridor|falls\.glb/);
});

test('real Three stone surface matches native landing support across the cliff shelf',()=>{
  const art=HR.default.build({...params,low:false,H:F.H}); art.near.updateMatrixWorld(true);
  const V=T.Vector3,ray=new T.Raycaster(new V(),new V(0,-1,0),0,1);
  floor.setLayer(HB.yb);
  let n=0,cliff=0;
  try{
    for(let d=.15;d<7.3;d+=.42)for(let o=-4.78;o<=4.79;o+=.42){
      const [x,z]=pt(d,o),body=floor.groundAt(x,z);
      assert.ok(Math.abs(body-HB.yb)<.131,JSON.stringify({d,o,body}));
      ray.ray.origin.set(x,HB.yb+.25,z);
      const surface=ray.intersectObject(art.near,true)[0]?.point.y;
      assert.ok(Number.isFinite(surface)&&Math.abs(surface-HB.yb)<.024,JSON.stringify({d,o,surface,y:HB.yb}));
      if (F.H(x,z)<HB.yb-.5)cliff++;
      n++;
    }
  }finally{floor.setLayer(null);}
  assert.ok(n>350&&cliff>20,'several meters of actual decking carry feet over low cliff samples');
});

test('desktop coast: actual walker stays dry and supported from plaza to Gill dock and back',()=>{
  for(const route of [path,[...path].reverse()]){
    const t=walk(route,60);
    assert.equal(t.marks.length,route.length-1,JSON.stringify(t.marks.at(-1)));
    assert.ok(t.marks.every(m=>Math.hypot(m.goal[0]-m.actual[0],m.goal[1]-m.actual[1])<.15));
    assert.equal(t.count,0,JSON.stringify(t.err));
    assert.ok(t.maxStep<.22);
  }
  const edge=pt(-HB.L*.45,HB.half+.2),center=pt(-HB.L*.45,HB.half-.2);
  floor.setLayer(HB.yAt(.55));
  try{ assert.equal(floor.blocked(...edge,...center),true,'rope guards still block the side'); }
  finally{floor.setLayer(null);}
});

test('D3 south and north stairs remain dry and clear on their original approaches',()=>{
  // Use actual support and blocking, not a copied approximation of deck physics.
  for(const [z0,z1] of [[RB.s1,RB.s0],[RB.n1,RB.n0]])for(const dir of [1,-1]){
    let prev=null;
    for(let i=0;i<=128;i++){
      const t=i/128,z=(dir===1?z0+(z1-z0)*t:z1+(z0-z1)*t),x=RB.x;
      const y=floor.groundAt(x,z);
      assert.ok(y>20&&floor.waterAt(x,z)===null,JSON.stringify({x,z,y}));
      if(prev)assert.ok(Math.abs(y-prev.y)<1.3,JSON.stringify({x,z,y,prev}));
      prev={x,z,y};
    }
  }
});
