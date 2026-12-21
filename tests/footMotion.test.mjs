import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeFootMotion} from '../js/onfoot/footMotion.js';
import {makeFootSkin,skinCode,skinName} from '../js/onfoot/footSkin.js';
import {readStance,stanceDrop} from '../js/onfoot/stanceMotion.js';
import {v7SwordPose} from '../js/onfoot/v7Sword.js';
const T=await import('three');
function actor(female) {
  const bytes=readFileSync(new URL('../assets/pirates/pirate_'+(female?'female':'male')+'_v7_hi.glb',import.meta.url));
  const gl=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  const bones=gl.nodes.map(n=>{
    const b=new T.Bone(); b.name=n.name.replaceAll('.','');
    if(n.translation)b.position.fromArray(n.translation);
    if(n.rotation)b.quaternion.fromArray(n.rotation);
    return b;
  });
  gl.nodes.forEach((n,i)=>n.children?.forEach(j=>bones[i].add(bones[j])));
  const scene=new T.Group(); scene.add(...bones.filter(b=>!b.parent));
  const root=new T.Group();root.scale.setScalar(1.25);root.add(scene);
  const body=new T.Mesh();scene.add(body);
  return {v7:true,root,scene,bones,atlasMeshes:[body],female};
}
for(const female of [false,true])for(const skin of ['pirate','skeleton','pilly']) {
  test(skin+' '+(female?'female':'male')+' jumps, compresses on landing, crouches, slides and returns to rest without drift',()=>{
    const p=actor(female);p.footSkin=skin;
    const o=new T.Group(), motion=makeFootMotion(p),B=p._swRig.B;
    const q0=p.bones.map(b=>b.quaternion.clone()),y=B.root.position.y;
    function sample(frames,flags={},v=0,st=null) {
      o.userData=flags;
      for(let i=0;i<frames;i++){
        motion.sample(1/60,o,v,st); motion.restore();motion.apply();
        for(const b of p.bones)assert.ok(Math.abs(b.quaternion.length()-1)<.00001);
      }
    }
    sample(30);sample(12,{air:true,airVy:7},6);
    assert.ok(Math.min(B['thigh.L'].rotation.x,B['thigh.R'].rotation.x)<-.8);
    sample(12,{air:true,airVy:-8},6,'fall');
    sample(1,{landImpact:9});sample(3);
    assert.ok(B.root.position.y<y-.015);
    sample(40);sample(15,{crouch:true});
    const low=B.root.position.y;
    assert.ok(low<y-.09);assert.ok(B['shin.R'].rotation.x>1);
    sample(45,{slide:true,crouch:true},8);
    assert.ok(B.root.position.y<low-.08);
    assert.ok(B['thigh.L'].rotation.x<-1.5);
    sample(750,{crouch:true});assert.ok(Math.abs(B.root.position.y-low)<.0001);
    sample(1,{},0,'swim');assert.equal(B.root.position.y,y);
    sample(90);motion.restore();
    for (const [i,b] of p.bones.entries())assert.deepEqual(b.quaternion.toArray(),q0[i].toArray());
    assert.equal(y,B.root.position.y);
  });
}
test('holding a second weapon does not change the shared impact clock or hand symmetry',()=>{
  for(const pill of [false,true])for(const female of [false,true])for(const seq of [1,2]){
    for(const t of [0,.28,.2/.42,.64,.82,1]) {
      const r=v7SwordPose(t,{seq,pill,female}),l=v7SwordPose(t,{seq,pill,female,hand:'L'});
      for(const k of ['u','f','b','of','o']){
        assert.ok(Math.abs(Math.hypot(...r[k])-1)<1e-6);
        assert.ok(Math.abs(l[k][0]+r[k][0])<1e-6);
      }
      if(t===.2/.42)assert.ok(r.b[2]>.90);
    }
    assert.deepEqual(v7SwordPose(0,{seq,pill,female}).f,v7SwordPose(1,{seq,pill,female}).f);
  }
});
test('wire cosmetics are whitelisted and special poses reject crouch or slide',()=>{
  for(const name of ['pirate','skeleton','pilly'])assert.equal(skinName(skinCode(name)),name);
  for(const code of [-1,'1',{},null,3,NaN])assert.equal(skinName(code),'pirate');
  const r={};readStance(r,2);assert.equal(stanceDrop(r),.35);
  readStance(r,1);assert.equal(stanceDrop(r),.18);
  readStance(r,2,false);assert.equal(stanceDrop(r),0);
  readStance(r,'2');assert.equal(stanceDrop(r),0);
});
test('racing skin loads leave no detached mesh, restore gear, and ignore disposed bodies',async()=>{
  const p=actor(false), body=p.atlasMeshes[0], hat=new T.Group();
  p.scene.add(hat);p.items={hat:{obj:hat}};
  let frees=0,loads=0;
  const make=()=>{loads++;const m=new T.Mesh();m.geometry.addEventListener('dispose',()=>frees++);return m};
  const c=makeFootSkin(p,make);
  const wait=c.set('skeleton');await c.set('pilly');await wait;
  assert.equal(frees,1);assert.equal(p.footSkin,'pilly');assert.equal(body.visible,false);assert.equal(hat.visible,false);
  await c.set('pilly');assert.equal(loads,2);
  c.set('pirate');assert.ok(body.visible&&hat.visible);assert.equal(frees,2);
  const next=c.set('skeleton');c.dispose();await next;assert.equal(frees,3);assert.equal(p.footMesh,null);
});

test('run and walk preserve stride, cap cadence and resist threshold jitter', async()=>{
  const {gait,playLocomotion}=await import('../js/onfoot/locomotion.js');
  assert.equal(gait(4.4,'walk'),'walk');
  assert.equal(gait(4.4,'run'),'run');
  assert.equal(gait(4.2,'run'),'walk');
  assert.equal(gait(9.6,'walk'),'run');
  const clip=(duration,time=0)=>({getClip:()=>({duration}),time,setEffectiveTimeScale(v){this.rate=v}});
  const p={clip:'walk',action:clip(.875,.21875),play(name){this.clip=name;this.action=clip(.58)}};
  playLocomotion(p,'run',9.6);
  assert.equal(p.action.time,.145);
  assert.ok(p.action.rate>1.25&&p.action.rate<1.38);
  playLocomotion(p,'run',150);
  assert.equal(p.action.rate,1.38);
  for (const female of [false,true]) for(const skin of ['pirate','skeleton','pilly']){
    const avatar=actor(female);avatar.footSkin=skin;
    const motion=makeFootMotion(avatar), B=avatar._swRig.B;
    B['thigh.L'].rotation.x=-.6;B['thigh.R'].rotation.x=.65;
    const leg=B['thigh.L'].quaternion.clone();
    const running = new T.Group();
    motion.sample(1/60,running,9.6,'run');motion.apply();
    const start = B.spine.rotation.x;
    for(let i=0;i<12;i++){
      motion.sample(1/60,running,9.6,'run');motion.restore();motion.apply();
    }
    assert.ok(B.spine.rotation.x > start + .02);
    assert.ok(B['thigh.L'].rotation.x<-.64);
    assert.ok(B.spine.rotation.x>.10);
    motion.restore();assert.deepEqual(B['thigh.L'].quaternion.toArray(),leg.toArray());
  }
});

test('both palms follow a moving musket stock through recoil, crouch, slide and reload',()=>{
  const src=readFileSync(new URL('../js/onfoot/battle.js',import.meta.url),'utf8');
  const defs=src.slice(src.indexOf('  const _q ='),src.indexOf('  const ringGeo2'));
  const gun=new Function('THREE','v3','weaponEmpty',`const Z_PIT=1,Z_RANGE=2;
    ${src.match(/^const P_MUSKET = .+;$/m)[0]}
    ${defs}
    return {pose,gr:_gripRight,gl:_gripLeft};
  `)(T,(...v)=>new T.Vector3(...v).normalize(),()=>null);
  for(const sex of [false,true])for(const skin of ['pirate','skeleton','pilly']){
    const p=actor(sex);p.footSkin=skin;
    const motion=makeFootMotion(p),B=p._swRig.B;
    const bones={uL:B['upperarm.L'],uR:B['upperarm.R'],fL:B['forearm.L'],fR:B['forearm.R'],spine:B.spine,head:B.head};
    const fig=new T.Group(),musket=new T.Group(),st={zone:2,w:1,recoil:0};
    fig.add(p.root);p.root.add(musket);fig.rotation.y=-.87;
    for(const flags of [{},{crouch:true},{crouch:true,slide:true}])for(const rc of [0,1])for(const settle of [0,1]){
      fig.userData=flags;st.recoil=rc;
      musket.rotation.set(-.04-rc*.22+.34*settle,.04+.12*settle,-.21*settle);
      for(let i=0;i<4;i++){motion.restore();motion.sample(.05,fig,flags.slide?7:0,null);motion.apply()}
      gun.pose({v4:p,fig,bones,st,musket});
      for(const sign of [-1,1]){
        const palm=(sign===-1?bones.fR:bones.fL).localToWorld(new T.Vector3(sign*.15/p.root.scale.x,0,0));
        const target=musket.localToWorld((sign===-1?gun.gr:gun.gl).clone());
        assert.ok(palm.distanceTo(target)<.02,`sex=${sex}, skin=${skin}, arm=${sign}, miss=${palm.distanceTo(target)}`);
      }
    }
  }
});
