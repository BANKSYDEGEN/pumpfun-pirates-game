import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const T=await import('three'),{createMeadow,meadowBlades,meadowTier}=await import('../js/island/meadow.js');

function fixture(ultra=false,height=()=>0,allow=()=>true){
 const root=new T.Group(),material=new T.MeshToonMaterial({vertexColors:true,side:T.DoubleSide});
 const m=createMeadow({root,material,ultra,allow,height}),w=new T.Vector3(.26,.0,.26);let t=0;
 const tick=(n,opts={},rev=0,xr=false)=>{for(let i=0;i<n;i++)m.update(w,t+=1/60,opts,rev,xr);};
 return {m,w,tick,root,material};
}

test('settled stationary body does not rewrite GPU buffers; weather, movement and revision remain responsive',()=>{
 const {m,w,tick,root,material}=fixture();
 tick(95);
 const mesh=m.mesh,mat=mesh.instanceMatrix,col=mesh.instanceColor;
 assert.ok(mesh.visible&&mesh.count>50&&mesh.count<=meadowTier(false,false,false)**2);
 const settled=[mat.version,col.version], old=Float32Array.from(mat.array), color=Float32Array.from(col.array);
 tick(1800);assert.deepEqual([mat.version,col.version],settled);
 assert.deepEqual(mat.array,old);assert.deepEqual(col.array,color);
 tick(15,{storm:.8,winter:true});assert.ok(mat.version>settled[0]);assert.notDeepEqual(mat.array,old);assert.notDeepEqual(col.array,color);
 const cold=[mat.version,col.version];tick(240,{storm:.8,winter:true});assert.deepEqual([mat.version,col.version],cold);
 w.x+=.2;tick(15,{storm:.8,winter:true});assert.ok(mat.version>cold[0]);
 tick(95,{storm:.8,winter:true},2);assert.ok(mesh.visible&&mesh.count>0);
 tick(95,{storm:.8,winter:true},2,true);assert.ok(mesh.count<=121);
 m.hide();assert.equal(mesh.count,0);assert.equal(mesh.visible,false);
 tick(95);assert.ok(mesh.visible);m.dispose();assert.equal(root.children.length,0);assert.equal(mesh.material,material);
});

test('stable grid probes, exclusions, no new geometry budget or resources, exact shared material',()=>{
 let probes=0,heights=0;
 const {m,w,tick,material}=fixture(true,(x,z)=>{heights++;return .05*x+.03*z;},(x,z)=>{probes++;return x>.1;});
 tick(1);assert.ok(probes<=10&&heights<=30);
 tick(100);assert.equal(probes,361);
 const mesh=m.mesh;assert.equal(mesh.material,material);assert.equal(mesh.geometry.index.count,63);
 assert.equal(mesh.geometry.attributes.position.count,35);assert.equal(mesh.geometry.attributes.color.count,35);
 assert.ok(mesh.count<=361&&mesh.count>75);assert.equal(mesh.castShadow,false);assert.equal(mesh.receiveShadow,false);
 const p=new T.Vector3(),M=new T.Matrix4();let roots=[];
 function capture(){return Array.from({length:mesh.count},(_,i)=>{mesh.getMatrixAt(i,M);p.setFromMatrixPosition(M);assert.ok(p.x>.1);assert.ok(Math.abs(p.y-(.05*p.x+.03*p.z-.018))<.0001);return [p.x,p.z];});}
 roots=capture();let prev=probes;tick(600);assert.equal(probes,prev);assert.deepEqual(capture(),roots);
 w.x+=.53;tick(100);assert.ok(probes>prev&&probes-prev<=19);
 let n=capture(),overlap=roots.filter(a=>n.some(b=>a.every((x,j)=>x===b[j]))).length;assert.ok(overlap>roots.length*.7);
 m.hide();assert.equal(mesh.visible,false);m.dispose();
});

test('wind height uses existing shader without adding triangles, physical height is compensated',()=>{
 const g=meadowBlades();const pos=g.attributes.position, max=Math.max(...Array.from({length:pos.count},(_,i)=>pos.getY(i)));
 assert.ok(max>.9&&max<1);assert.equal(g.index.count/3,21);
 const {m,w,tick}=fixture();tick(95);
 const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),M=new T.Matrix4();
 for(let i=0;i<m.mesh.count;i++){m.mesh.getMatrixAt(i,M);M.decompose(p,q,s);assert.ok(M.elements[5]<=s.x/1.65+1e-6);assert.ok(Math.abs(s.x-s.z)<1e-6);}
 m.dispose();g.dispose();
});

test('storm bends the blade column without lifting or twisting planted roots',()=>{
 const {m,w,tick}=fixture(false,(x,z)=>.12*x-.18*z);
 tick(95);const mesh=m.mesh,M=new T.Matrix4(),cells=[];
 for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,M);cells.push(M.elements.slice());}
 tick(15,{storm:1});
 let bent=0;
 for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,M);const prior=cells[i],next=M.elements;
  for(const c of [0,1,2,8,9,10,12,13,14])assert.equal(next[c],prior[c]);
  if(next[4]!==prior[4]||next[6]!==prior[6])bent++;
 }
 assert.equal(bent,mesh.count);m.dispose();
});
