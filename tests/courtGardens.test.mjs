import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
await import('../tools/roundabout_blender/node/reg.mjs');
const T=await import('three');
const {default:hill, CLIMB, WISH_AT}=await import('../js/island/areas/hillRound.js');
const {default:homes,WELL,COTTAGE_WALKS,LANE}=await import('../js/island/areas/cottages.js');
const {palms}=await import('../js/island/areas/cottagePlanting.js');
const {hillGardens,villageGarden,treeBases,plantBox}=await import('../js/island/courtGarden.js');
const {FINISH,coat,projectFinish}=await import('../js/island/courtFinish.js');

const H=(x,z)=>6.33+.015*(x+413)+.021*(z+123);
const noop=()=>{};
function registry(H){
  const circles=[];
  const ctx={H,AREA_DECKS:[],INTERACT:[],addDeck:noop,addBox:noop,addHighBridge:noop,
    addCirc:(x,z,r)=>circles.push({x,z,r}),poi:noop,collidersOff:()=>0};
  hill.register(ctx);homes.register(ctx);
  return circles;
}

test('palm trunks register once on land and leave the stair and cottage approaches open',()=>{
  const bases=treeBases();
  assert.ok(bases.length>0&&palms.length>0);
  const circles=registry(H);
  const trunks=[...bases,...palms].map(([x,z])=>{
    const hits=circles.filter(o=>o.x===x&&o.z===z);
    assert.equal(hits.length,1,'trunk at '+[x,z]);
    assert.ok(hits[0].r>.1&&hits[0].r<.5);
    return hits[0];
  });
  function clear(x,z,offset){
    for(const p of trunks)assert.ok(Math.hypot(p.x-x,p.z-z)>offset+p.r,'trunk near '+[x,z]);
  }
  for(let i=0;i<=200;i++)clear(...CLIMB.at(i*CLIMB.L/200),CLIMB.hw+.45);
  for(const pts of [LANE,...COTTAGE_WALKS.map(w=>w.pts)]){
    for(let i=1;i<pts.length;i++){
      const [x,z]=pts[i-1],[u,v]=pts[i];
      for(let j=0;j<=16;j++)clear(x+(u-x)*j/16,z+(v-z)*j/16,.55);
    }
  }
  clear(WELL.x,WELL.z,3);
  clear(WISH_AT.rim.x,WISH_AT.rim.z,WISH_AT.radius);
});

function plant(low){
  const root=new T.Group();
  for(const _ of hillGardens(root,H,low,CLIMB)){}
  villageGarden(root,H,low,palms);
  const k={build:noop};
  const frame=new T.Matrix4().makeRotationY(.57).setPosition(-410,11,-108);
  assert.ok(plantBox(k,frame,low,0,0,1,-1,51));
  assert.ok(plantBox(k,frame,low,1.8,0,1,1,61));
  k.finishBeds(root);
  return root;
}

test('flower boxes, hillside palms and village beds share batched geometry with finite atlas coordinates',()=>{
  const counts=[];
  for(const low of [false,true]){
    const a=plant(low),b=plant(low),layers=new Set();
    assert.ok(a.children.length>0&&a.children.length<=6);
    assert.equal(a.children.length,b.children.length);
    assert.equal(new Set(a.children.map(o=>o.material)).size,1);
    let faces=0;
    for(const mesh of a.children){
      const g=mesh.geometry,q=b.getObjectByName(mesh.name).geometry;
      assert.ok(mesh.userData.botany&&g.boundingSphere.radius>0);
      const {position:p,aCourt:u}=g.attributes;
      assert.equal(u.count,p.count);
      assert.equal(u.itemSize,3);
      assert.equal(p.count%3,0);
      faces+=p.count/3;
      for(const key of ['position','normal','color','aCourt']){
        const f=g.attributes[key].array,h=q.attributes[key].array;
        assert.ok(f.every(Number.isFinite),mesh.name+' '+key);
        assert.ok(Buffer.from(f.buffer).equals(Buffer.from(h.buffer)),mesh.name+' unstable '+key);
      }
      for(let j=0;j<u.count;j+=3){
        const v=u.getZ(j);
        if(!Number.isInteger(v)||v<0||v>15||u.getZ(j+1)!==v||u.getZ(j+2)!==v)assert.fail('mixed layer on '+mesh.name);
        layers.add(v);
      }
    }
    for(const layer of ['palm','bark','leaf','bloom'])assert.ok(layers.has(FINISH[layer]),layer);
    counts.push(faces);
  }
  assert.ok(counts[1]>0&&counts[1]<counts[0]*.65,'Low vs High '+counts);
  console.log('Garden triangles',counts);
});

test('submerged banks produce neither new hill trunks nor their invisible colliders',()=>{
  const wet=()=>0, circles=registry(wet),root=new T.Group();
  for(const _ of hillGardens(root,wet,true,CLIMB)){}
  assert.equal(root.children.length,0);
  for(const [x,z] of treeBases())assert.ok(!circles.some(o=>o.x===x&&o.z===z));
});

test('the arena keeps its material outside the Crown Stair ranges and vertex positions remain fixed',()=>{
  const g=new T.BoxGeometry().toNonIndexed(),n=g.attributes.position.count;
  g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(n*3).fill(.42),3));
  const pos=g.attributes.position.array.slice(),base=new T.MeshStandardMaterial({vertexColors:true});
  const o=new T.Mesh(g,base);
  coat(o,false,'crown',[[6,6]]);
  assert.notEqual(o.material,base);
  const {aCourt:a}=g.attributes;
  for(let i=0;i<n;i++)assert.equal(a.getZ(i)===FINISH.plain,i<6||i>=12);
  assert.deepEqual(g.attributes.position.array,pos);
  const lane=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2);
  lane.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(12).fill(.6),3));
  projectFinish(lane,'lane');
  for(let i=0;i<4;i++)assert.equal(lane.attributes.aCourt.getZ(i),FINISH.cobble);
});

test('the mobile, desktop and normal atlases ship as complete WebP files',()=>{
  for(const name of ['court','court-low','court-normal']){
    const data=readFileSync(new URL('../assets/island/tex/'+name+'.webp',import.meta.url));
    assert.equal(data.toString('ascii',0,4),'RIFF');
    assert.equal(data.toString('ascii',8,12),'WEBP');
    assert.equal(data.readUInt32LE(4)+8,data.length);
  }
});
