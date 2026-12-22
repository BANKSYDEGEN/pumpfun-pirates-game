// Node 24 walk-through. Use the shipped Three.js when available.
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const vendor=new URL('../vendor/three-0.165.0/',import.meta.url);
if(existsSync(new URL('build/three.module.js',vendor))){
 registerHooks({resolve(name,context,next){
   if(name==='three'||name.startsWith('three/addons/')){
     const file=name==='three'?'build/three.module.js':name.replace('three/addons/','examples/jsm/');
     return {url:new URL(file,vendor).href,format:'module',shortCircuit:true};
   }
   return next(name,context);
 }});
}
const THREE=await import('three');
globalThis.location={search:'',href:'https://localhost/'};
const m=await import('../js/island/foot.js');
const mat=new THREE.MeshLambertMaterial(), MATS=new Proxy({},{get:()=>mat});
const atlas={R:new Proxy({},{get:()=>[0,0,1,1]})};
// Only the offscreen shop signs and other paint canvases need a DOM.
const ctx=new Proxy({measureText:s=>({width:10*s.length}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(t,k)=>t[k]??(()=>ctx)});
globalThis.Image=class {};
globalThis.document={createElementNS:()=>({addEventListener(){}}),createElement:()=>({style:{},getContext:()=>ctx})};
const game=m.createFoot({scene:new THREE.Scene(),MATS,OUT:MATS,low:true,atlas,uTime:{value:0},uWaves:{value:0},decorHulls:false});
console.log('Terrain build',m.BUILD_MS,'ms');
const map=m.MAP_PATHS(),paths={Crimson:map.A,Doubloon:map.B,Wharf:map.ASegments[1],...Object.fromEntries(map.areas.filter(p=>['cottage_waterfall_connector','wf_hill_trail','wf_lakeside_walk'].includes(p.id)).map(p=>[p.id,p.pts]))};

const {newBody,stepBody,placeBody}=await import('../js/onfoot/physics.js');
const {groundAt,blocked,whyBlocked}=game;
const {H,areaDeckAt,highBridgeAt,waterAt,setLayer,Htri}=m;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const mask=low=>{
 const {tex,uv}=m.roadMask(low),{data,width,height}=tex.image;
 return (x,z)=>{
   const u=(x-uv.x)*uv.z*width-.5,v=(z-uv.y)*uv.w*height-.5,i=Math.floor(u),j=Math.floor(v);
   const row=k=>data[2*(k*width+i)]*(1-u+i)+data[2*(k*width+i+1)]*(u-i);
   return (row(j)*(1-v+j)+row(j+1)*(v-j))/255;
 };
};
const high=mask(false),low=mask(true);
const round=n=>+n.toFixed(2);
const onDeck=(x,z)=>areaDeckAt(x,z)!=null||highBridgeAt(x,z)||Math.abs(x-16)<1.35&&z>=-104&&z<=-63;
function walk(name,pts,offset=0){
 const samples=[],body=newBody(),world={ground:groundAt,water:waterAt,layer:setLayer};
 let d=0,prev,py;
 for(let i=1;i<pts.length;i++){
   const [x0,z0]=pts[i-1],[x1,z1]=pts[i],L=distance(pts[i-1],pts[i]),n=Math.ceil(L/.125);
   if(L<.00001)continue;
   const ux=(x1-x0)/L,uz=(z1-z0)/L;
   for(let j=0;j<=n;j++){
     if(j===0&&i>1)continue;
     const t=j/n,x=x0+(x1-x0)*t-uz*offset,z=z0+(z1-z0)*t+ux*offset;
     if(!prev)placeBody(body,world,x,z,H(x,z));
     setLayer(body.y);
     const y=groundAt(x,z),deck=!!onDeck(x,z),w=waterAt(x,z);
     let problem=prev&&blocked(x,z,...prev)?whyBlocked(x,z,...prev)||'blocked':null;
     if(prev){
       const dt=distance([x,z],prev)/4.2;
       stepBody(body,world,x,z,dt,4.2);
       if(body.air||body.swim||body.climb||!Number.isFinite(body.y))
         problem??=body.swim?'swim':body.climb?'climb':'fall';
     }
     const side=o=>H(x-uz*o,z+ux*o);
     const span=Math.abs(side(2.5)-side(-2.5)),gap=Math.abs(Htri(x,z)-H(x,z));
     const grade=!prev?0:Math.abs(y-py)/Math.max(.001,distance([x,z],prev));
     const stone=Math.min(low(x,z),high(x,z));
     samples.push({s:d+L*t,i,x,z,y,deck,grade,span,gap,stone,problem,swim:w!==null&&w-y>m.FOOT_SWIM.depth});
     py=y;prev=[x,z];
   }
   d+=L;
 }
 setLayer(null);
 const soil=samples.filter(p=>!p.deck);
 const bad=samples.filter(p=>p.problem||p.swim);
 const gaps=soil.filter(p=>p.stone<.52);
 const groups=arr=>arr.reduce((r,p)=>{if(!r.length||p.s-r.at(-1).end>.26)r.push({at:[round(p.s),round(p.x),round(p.z)],why:p.problem|| (p.swim?'water':'mask')});r.at(-1).end=round(p.s);return r},[]);
 const stats={};
 for(const k of ['grade','span','gap']){
   const a=soil.slice().sort((a,b)=>a[k]-b[k]),p=a.at(-1);
   stats[k]=[round(a[Math.floor(a.length*.95)][k]),round(p[k]),[round(p.x),round(p.z)]];
 }
 console.log(name,round(d),samples.length,'samples',JSON.stringify(stats),'blocked',bad.length,'missing stone',gaps.length);
 if(bad.length)console.log(JSON.stringify(groups(bad).slice(0,16)));
 if(gaps.length&&!offset)console.log(JSON.stringify(groups(gaps).slice(0,12)));
 if(bad.length||gaps.length||stats.grade[1]>.6)process.exitCode=1;
 return {samples,bad,gaps};
}
for(const {id,pts} of map.areas)if(id.startsWith('thornwatch_'))paths[id]=pts;
assert.equal(Object.keys(paths).length,10);
const checks=[];
for(const [name,pts] of Object.entries(paths)){
 assert.ok(pts?.length>2,name);
 const run=walk(name,pts);
 checks.push(...run.samples.filter((p,i)=>!p.deck&&i%4===0));
 walk(name+' return',pts.slice().reverse());
 for(const offset of [-1,1]){
    walk(name+' offset '+offset,pts,offset);
    walk(name+' return offset '+offset,pts.slice().reverse(),offset);
 }
}

// Intersect the actual emitted chunk triangles in XZ. Check every half
// metre against the collision surface, including chunk borders.
function inspectMesh(step,checks){
 const {X0,Z0,G,CH}=m.TERRAIN,bins=new Map();
 for(const p of checks){
   const ci=Math.floor((p.x-X0)/(G*CH)),cj=Math.floor((p.z-Z0)/(G*CH)),key=ci+100*cj;
   if(!bins.has(key))bins.set(key,{ci,cj,points:[]});
   bins.get(key).points.push(p);
 }
 let gaps=0,steep=0,count=0,worst=0,location=[],sum=0,worstSlope=0;
 for(const {ci,cj,points} of bins.values()){
   const geo=m.chunkGeo(ci,cj,step),a=geo.attributes.position.array,indices=geo.index.array;
   const cells=new Map(),key=(x,z)=>Math.floor(x/8)+Math.floor(z/8)*1000;
   for(let i=0;i<indices.length;i+=3){
     const b=indices[i]*3,c=indices[i+1]*3,d=indices[i+2]*3;
     const x=a[b],y=a[b+1],z=a[b+2],u=a[c]-x,v=a[c+2]-z,f=a[d]-x,g=a[d+2]-z;
     const det=u*g-v*f;if(Math.abs(det)<1e-7)continue;
     const h=a[c+1]-y,k=a[d+1]-y;
     const slope=Math.hypot(g*h-v*k,u*k-f*h)/Math.abs(det);
     const tri={x,y,z,u,v,f,g,h,k,det,slope};
     for(let j=Math.floor((x+Math.min(0,u,f))/8);j<=Math.floor((x+Math.max(0,u,f))/8);j++)
       for(let l=Math.floor((z+Math.min(0,v,g))/8);l<=Math.floor((z+Math.max(0,v,g))/8);l++){
         const id=j+1000*l;if(!cells.has(id))cells.set(id,[]);cells.get(id).push(tri);
       }
   }
   for(const p of points){
     let hit=false;
     for(const t of cells.get(key(p.x,p.z))||[]){
       const x=p.x-t.x,z=p.z-t.z,j=(x*t.g-z*t.f)/t.det,l=(z*t.u-x*t.v)/t.det;
       if(j< -1e-6||l< -1e-6||j+l>1.000001)continue;
       const dy=Math.abs(p.y-(t.y+j*t.h+l*t.k));
       if(dy>worst){worst=dy;location=[round(p.x),round(p.z)]}
       if(t.slope>.67)steep++;
       worstSlope=Math.max(t.slope,worstSlope);
       count++;sum+=dy;hit=true;break;
     }
     if(!hit)gaps++;
   }
   geo.dispose();
 }
 console.log('mesh',JSON.stringify({step,count,gaps,steep,worstSlope,meanGap:sum/count,worst,location}));
 if(gaps||steep||!Number.isFinite(sum)||worst>.09||sum/count>.01)process.exitCode=1;
}
for(const step of [1,2])inspectMesh(step,checks);

// Editor persistence: nonzero edits use the original reference and erasing
// an edit restores the finished terrain on both render tiers.
const grid=m.TERRAIN;
const q=grid.IDX(...grid.cell(80,504)),before=H(80,504);
grid.set([[q,.75]]);
assert.ok(Math.abs(H(80,504)-grid.base(q)-.75)<.0001);
grid.set([[q,0]]);
assert.equal(H(80,504),before);
const stone=[low(80,504),high(80,504)];
assert.ok(Math.min(...stone)>.75);
grid.paint([[q,[2,1]]]);
assert.ok(Math.max(low(80,504),high(80,504))<.25);
grid.paint([[q,null]]);
assert.deepEqual([low(80,504),high(80,504)],stone);
console.log('Terrain height and paint round trips passed');
await (await import('./thorn-crossing.mjs')).checkThorn(game);
