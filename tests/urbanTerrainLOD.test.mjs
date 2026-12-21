import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location={search:'?coast=1'};
const F=await import('../js/island/foot.js'),P=await import('../js/island/paveCover.js');
const {X0,Z0,G,NX,NZ,CH}=F.TERRAIN;
function sampler(g) {
 const pos=g.attributes.position.array,idx=g.index.array,bin=new Map();
 const key=(x,z)=>Math.floor((x-X0)/4)*100003+Math.floor((z-Z0)/4);
 for(let n=0;n<idx.length;n+=3){
  const a=idx[n]*3,b=idx[n+1]*3,c=idx[n+2]*3;
  const ax=pos[a],az=pos[a+2],bx=pos[b],bz=pos[b+2],cx=pos[c],cz=pos[c+2],det=(bx-ax)*(cz-az)-(cx-ax)*(bz-az);
  if(Math.abs(det)<1e-8)continue;
  for(let x=Math.floor((Math.min(ax,bx,cx)-X0)/4);x<=Math.floor((Math.max(ax,bx,cx)-X0)/4);x++)
   for(let z=Math.floor((Math.min(az,bz,cz)-Z0)/4);z<=Math.floor((Math.max(az,bz,cz)-Z0)/4);z++){
    const k=x*100003+z;if(!bin.has(k))bin.set(k,[]);bin.get(k).push([a,b,c,det]);
   }
 }
 return (x,z)=>{
  let h=null;
  for(const [a,b,c,det] of bin.get(key(x,z))||[]){
   const u=((x-pos[a])*(pos[c+2]-pos[a+2])-(z-pos[a+2])*(pos[c]-pos[a]))/det;
   const v=((pos[b]-pos[a])*(z-pos[a+2])-(pos[b+2]-pos[a+2])*(x-pos[a]))/det;
   if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)h=Math.max(h??-Infinity,pos[a+1]*(1-u-v)+pos[b+1]*u+pos[c+1]*v);
  }return h;
 };
}

// Reference v878 rendered a 2m lattice over each urban chunk. Reconstruct
// those exact four triangle vertices from today's unchanged H and floor cut.
function refVertex(x,z) {
 const [lx,lz]=F.worldToTown(x,z);
 const terrain=F.H(x,z);
 return Math.fround(lx>-10&&lx<4&&lz>-68&&lz<-56?terrain:P.paveCover(lx,lz,terrain));
}
function oldSurface(x,z) {
 const i=Math.floor((x-X0)/2),j=Math.floor((z-Z0)/2),a=X0+i*2,b=Z0+j*2,u=(x-a)/2,v=(z-b)/2;
 const h00=refVertex(a,b),h10=refVertex(a+2,b),h01=refVertex(a,b+2),h11=refVertex(a+2,b+2);
 return u+v<=1?h00+u*(h10-h00)+v*(h01-h00):h11+(1-u)*(h01-h11)+(1-v)*(h10-h11);
}
test('urban terrain retains the exact native pavement and bounds nonurban visual changes while cutting geometry',()=>{
 const refs=new Map();let tris=0,vert=0,protectedCount=0,outsideCount=0,insideDiff=0,outsideDiff=0;
 for(let i=0;i<Math.ceil(NX/CH);i++)for(let j=0;j<Math.ceil(NZ/CH);j++){
  const [a,b]=F.worldToTown(X0+i*CH*G,Z0+j*CH*G),[c,d]=F.worldToTown(X0+Math.min(NX,(i+1)*CH)*G,Z0+Math.min(NZ,(j+1)*CH)*G);
  if(!(Math.max(a,c)>=P.PAVE_TOWN_BB.lx0&&Math.min(a,c)<=P.PAVE_TOWN_BB.lx1&&Math.max(b,d)>=P.PAVE_TOWN_BB.lz0&&Math.min(b,d)<=P.PAVE_TOWN_BB.lz1))continue;
  const g=F.chunkGeo(i,j,1),point=sampler(g);refs.set(i+','+j,point);tris+=g.index.count/3;vert+=g.attributes.position.count;
  for(let u=0;u<CH;u++)for(let v=0;v<CH;v++){
   const x=X0+(i*CH+u+.45)*G,z=Z0+(j*CH+v+.55)*G,[lx,lz]=F.worldToTown(x,z),h=point(x,z);
   assert.notEqual(h,null,'missing terrain at '+[x,z]);
   const diff=Math.abs(h-oldSurface(x,z));
   if(lx>=P.PAVE_TOWN_BB.lx0&&lx<=P.PAVE_TOWN_BB.lx1&&lz>=P.PAVE_TOWN_BB.lz0&&lz<=P.PAVE_TOWN_BB.lz1){
    protectedCount++;insideDiff=Math.max(insideDiff,diff);
   }else {outsideCount++;outsideDiff=Math.max(outsideDiff,diff);}
  }
  g.dispose();
 }
 assert.equal(refs.size,4);
 assert.ok(tris<108000,'at least 49% less than the old 215040 triangles');
 assert.ok(vert<56000,'at least 48% fewer vertices');
 assert.ok(protectedCount>=4200&&outsideCount>=21000);
 assert.ok(insideDiff<1e-5,'paved footprint matches the original 2m surface');
 assert.ok(outsideDiff<.091,'coarse regions stay within 9.1cm of original surface');
 let seams=0;
 for(const [key,q] of refs){
  const [i,j]=key.split(',').map(Number);
  for(const [di,dj] of [[1,0],[0,1]]){
   const other=refs.get((i+di)+','+(j+dj));if(!other)continue;
   for(let t=1;t<CH*G;t+=1.5){
    const x=X0+(i+di)*CH*G+(dj?t:0),z=Z0+(j+dj)*CH*G+(di?t:0);
    const h=q(x,z),k=other(x,z);assert.ok(h!==null&&k!==null&&Math.abs(h-k)<1e-5,'shared chunk boundary at '+[x,z]);seams++;
   }
  }
 }
 console.log({tris,vertices:vert,protectedCount,outsideCount,insideDiff,outsideDiff,seams});
});
