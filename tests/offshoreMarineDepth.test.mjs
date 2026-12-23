import './helpers/threeRegister.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
globalThis.location={search:'?coast=1'};
const T=await import('three'),F=await import('../js/island/foot.js'),{DEEP_TREASURE_SITES,chestXZ}=await import('../js/dock/deepTreasure.js'),{seaLife,HARBOR_REEFS,COASTAL_WRECKS}=await import('../js/seaLife.js'),{openSeabedGeometry}=await import('../js/dive/seabedLight.js');
const ground=(x,z)=>F.H(...F.CO.fromHarbor(x,z)),land=(x,z)=>ground(x,z)>-6;
const near=(a,b,e=.001)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
test('offshore depth reaches 64 meters, exact surveyed wreck ledges and shore remain shallow',()=>{
 near(F.H(-900,600),-64);near(F.H(-1300,-850),-64);
 const shelf={deep_blackwake:[-17.4,-17.4,-16.919518,-17.4,-17.4,-17.4],deep_northstar:[-17.4,-17.4,-17.4,-17.4,-13.085437,-17.4],deep_siren:[-17.4,-17.4,-17.4,-15.161827,-12.318596,-16.925509]};
 for(const q of DEEP_TREASURE_SITES){const ref=shelf[q.id]||Array(6).fill(-17.4);[[q.x,q.z],chestXZ(q),[q.x+32,q.z],[q.x-32,q.z],[q.x,q.z+32],[q.x,q.z-32]].forEach((p,i)=>near(F.H(...p),ref[i]));}
 for(const q of [...HARBOR_REEFS,...COASTAL_WRECKS])assert.ok(F.H(q.x,q.z)>-18,q.id);
 assert.ok(F.H(-900,-700)<-45);near(F.FOOT_SWIM.seaY,.05);
});
test('saved offshore edit offsets preserve prior baseline; reset returns authored basin with no brush spike',()=>{
 const t=F.TERRAIN,q=t.IDX(...t.cell(-900,600));assert.equal(t.brushDelta(q,-63),0);near(t.brushHeight(q),-64);near(t.base(q),-17.4);
 t.set([[q,1.2]]);try{near(F.H(-900,600),-16.2);assert.equal(t.dump()[q],120);}finally{t.set([[q,0]]);}
 near(F.H(-900,600),-64);
});
test('native rendered offshore seabed matches the collision floor within original mesh precision',()=>{
 const t=F.TERRAIN,[x,z]=[-900,600],ci=Math.floor((x-t.X0)/(t.G*t.CH)),cj=Math.floor((z-t.Z0)/(t.G*t.CH));
 const g=F.chunkGeo(ci,cj,1),p=g.attributes.position;let hits=0;
 for(let i=0;i<p.count;i++)if(p.getX(i)===x&&p.getZ(i)===z){near(p.getY(i),F.H(x,z));hits++;}assert.ok(hits>0);g.dispose();
 const floor=openSeabedGeometry(F,new Set(),-1300,-850,true);assert.ok(floor?.index.count);const v=floor.attributes.position;near(v.getY(0),F.H(v.getX(0),v.getZ(0))-.018,.002);floor.dispose();
});
for(const quality of ['low','high','ultra'])test(`scaled whale pods fit actual deep island height field (${quality})`,()=>{
 const islands={harborZone:{land},isFree:(x,z,r)=>{for(let i=0;i<24;i++){const a=i*Math.PI*2/24;if(land(x+Math.cos(a)*r,z+Math.sin(a)*r))return false;}return !land(x,z);}};
 const root=new T.Group(),update=seaLife(root,islands,()=>0,quality),m=new T.Matrix4(),p=new T.Vector3();let seen={sea_blueWhale:0,sea_whale:0};
 for(const [x,z] of [[1657,177],[2006,204],[1857,192],[1746,587],[-237,28],[892,-937],[904,-1086]])for(let t=0;t<120;t+=8){
  update(t,{x,z},true,{shoreGround:ground,hulls:[],hullCount:0});
  for(const name of Object.keys(seen)){const mesh=root.getObjectByName(name);if(!mesh?.visible||!mesh.count)continue;for(let j=0;j<mesh.count;j++){mesh.getMatrixAt(j,m);assert.ok(m.getMaxScaleOnAxis()<=50.00001,'whale exceeds 50 m');const v=mesh.geometry.attributes.position;for(let k=0;k<v.count;k+=Math.max(1,Math.floor(v.count/180))){p.fromBufferAttribute(v,k).applyMatrix4(m);assert.ok(p.y-ground(p.x,p.z)>1,name+' clipped into real bed');}seen[name]++;}}
 }
 for(const [name,n] of Object.entries(seen))assert.ok(n>8,name+' missing from real deep water');
});
