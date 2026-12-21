import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeDom } from './helpers/fakeDom.mjs';
fakeDom();
const T=await import('three');
const { walkSlab, Kit }=await import('../js/island/areas/common.js');
const { default: gorge, RB }=await import('../js/island/areas/ropeBridge.js');
const { registerSummit, buildSummitBridge }=await import('../js/island/areas/summitDetails.js');
const { buildCastleApron }=await import('../js/island/castleAscent.js');
const close=(a,b,tol=1e-4)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);

test('chamfered and compact slabs fit grades, angled abutments and straight footings',()=>{
  for(const bevel of [0,.008])for(const skew of [0,-.10])for(const rise of [-.18,.04]){
    const g=walkSlab(5.4,.131,.60,rise,bevel,skew,.145);
    const {position:p,normal:n}=g.attributes;
    for(let i=0;i<p.count;i++)close(new T.Vector3().fromBufferAttribute(n,i).length(),1);
    for(const x of [-2.7,2.7])for(const end of [false,true]){
      const heights=[];
      for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i)-x)<1e-5 &&
        Math.abs(p.getZ(i)-(end?.3:-.3+skew*x))<1e-5)heights.push(p.getY(i));
      const top=.131/2+(end?.5:-.5)*rise;
      close(Math.max(...heights),top-bevel);
      close(Math.min(...heights),top-(end?.131:.145));
    }
  }
});

for(const low of [false,true]){
  const H=()=>42;
  test(`D3 approach treads cover both walk profiles, compact=${low}`,()=>{
    const decks=[];
    gorge.register({H,addDeck:d=>decks.push(d),poi(){},addCirc(){}});
    const {near}=gorge.build({H,low,MATS:{},OUT:{}});
    const pieces=[...near.children[0].userData.kitItems.values()];
    let count=0;
    for(const d of decks)for(const [i,height] of d.prof.entries()){
      const z=d.z-d.hl+i*.5;
      const p=pieces.find(({box:b})=>Math.abs(b.min.z-z)<1e-4 && Math.abs(b.max.z-z-.5)<1e-4 &&
        Math.abs(b.min.x-(RB.x-d.hw))<1e-4 && Math.abs(b.max.x-(RB.x+d.hw))<1e-4);
      assert.ok(p,`missing full tread at ${z}`);
      close(p.box.max.y,height);
      count++;
    }
    assert.equal(count,128);
  });

  test(`Waterfall Hill bridge has timber under every joint, compact=${low}`,()=>{
    let deck;
    registerSummit({H,addDeck:d=>deck=d,addBox(){},poi(){}});
    const root=buildSummitBridge(H,low);
    root.updateMatrixWorld(true);
    const n=low?32:63, ray=new T.Raycaster();
    for(let i=1;i<n;i++){
      const z=deck.hl*(2*i/n-1)+.001;
      ray.set(root.localToWorld(new T.Vector3(0,.5,z)),new T.Vector3(0,-1,0));
      const [hit]=ray.intersectObject(root,true);
      assert.ok(hit,`daylight at joint ${i}`);
      close(hit.point.y,deck.y,.012);
    }
  });

  test(`castle apron is fully tiled, with one surface under every runner, compact=${low}`,()=>{
    const k=new Kit(),y=20.1,rect={x0:-436,x1:-431,z0:-72.1,z1:-63.6};
    buildCastleApron(k,low,rect,y);
    const group=k.build({},{});
    let area=0;
    const a=new T.Vector3(),b=a.clone(),c=a.clone();
    for(const mesh of group.children){
      const p=mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i+=3){
        a.fromBufferAttribute(p,i); b.fromBufferAttribute(p,i+1); c.fromBufferAttribute(p,i+2);
        if([a,b,c].every(v=>Math.abs(v.y-y-.016)<1e-4))area+=b.sub(a).cross(c.sub(a)).y/2;
      }
    }
    close(area,(rect.x1-rect.x0)*(rect.z1-rect.z0-.1),.001);
  });
}
