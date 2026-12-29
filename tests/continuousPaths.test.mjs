import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
import {fakeDom} from './helpers/fakeDom.mjs';
fakeDom({search:'?coast=1&plaza=2'});
const F=await import('../js/island/foot.js');
const {walkField}=await import('../js/island/walkField.js');
const {COURT,courtY,walkY}=await import('../js/tavern/parcel.js');
const paths=F.MAP_PATHS();


const cfg={x0:-40,z0:-40,nx:20,nz:20,cell:4};
function sample({tex,uv},x,z,ch=0){
  const {width,height,data}=tex.image;
  const u=(x-uv.x)*uv.z*width-.5,v=(z-uv.y)*uv.w*height-.5;
  const i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j;
  const at=(x,y)=>data[(x+y*width)*2+ch]/255;
  return (at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t;
}

for(const low of [false,true]){
 test('Cross sections in metres, including the satellite and hill paths, low='+low,()=>{
  const m=F.roadMask(low);
  const sections=[
    [paths.ASegments[1],342,460,0],
    [paths.areas.find(p=>p.id==='cottage_waterfall_connector').pts,-354,-301,0],
    [paths.areas.find(p=>p.id==='wf_hill_trail').pts,-183,-116,0,true],
    [paths.B,-149,-129,0,false,(x,z)=>z>24&&z<180],
    [paths.areas.find(p=>p.id==='yellow_south').pts,321,470,1,true]
  ];
  for(const [pts,lo,hi,ch,vertical,accept] of sections){
    let n=0,total=0,min=100,max=0,slope=0;
    for(let i=1;i<pts.length;i++){
      const [a,b]=pts[i-1],[c,d]=pts[i],l=Math.hypot(c-a,d-b);
      if(l<.00001)continue;
      const nx=(d-b)/l,nz=(a-c)/l;
      for(let k=.5;k<l;k+=1){
        const x=a-nz*k,z=b+nx*k,v=vertical?z:x;
        if(v<lo||v>hi||accept&&!accept(x,z))continue;
        const f=s=>sample(m,x+s*nx,z+s*nz,ch);
        let w=0;
        for(const sign of [-1,1]){
          let r=0;while(r<5 && f(sign*r)>.5)r+=.025;
          w+=r-.0125;
        }
        n++;min=Math.min(min,w);max=Math.max(max,w);total+=w;
        slope+=Math.abs(F.Htri(x+2*nx,z+2*nz)-F.Htri(x-2*nx,z-2*nz))/4;
      }
    }
    console.log('Route',lo,hi,n,'sections, mean width',total/n,'min',min,'max',max,'mean cross slope',slope/n);
    assert.ok(n>24);
    assert.ok(Math.abs(total/n-6.6)<.1);
    assert.ok(min>6.25&&max<6.98);
    assert.ok(slope/n<.05);
  }
 });
 test('Paint dabs cannot scallop either edge, low='+low,()=>{
   const paint=new Map(),q=10*21+10,r=q+21,b=q+84;
   const f=walkField({...cfg,step:low?1.5:1,paint,protectRoutes:true});
   f.strip([[-36,0],[36,0]],F.TRAIL_WIDTH/2);
   const m=f.finish(),copy=m.tex.image.data.slice();
   paint.set(q,[0,1]);paint.set(r,[6,1]);m.repaint([q,r]);
   assert.deepEqual(m.tex.image.data,copy);
   paint.set(b,[6,1]);m.repaint([b]);assert.ok(sample(m,0,16)>.8);
   paint.clear();m.repaint([r,b,q]);assert.deepEqual(m.tex.image.data,copy);
 });
}
test('Every exposed edge of the apron meets its real neighbor',()=>{
 for(let x=103;x<=141;x+=.125)assert.equal(walkY(x,-11),2.90);
 for(let z=-42;z<=0;z+=.125)assert.ok(Math.abs(courtY(99,z)-2.73)<1e-6);
 for(let x=100;x<=118;x+=.125)assert.ok(Math.abs(courtY(x,0)-F.CO.moleJoinY(x,F.PV.bwY(100)))<1e-6);
 for(let z=-4;z<=4;z+=.125)assert.ok(Math.abs(courtY(122,z)-2.60)<1e-6);
 for(const [a,b,c,d] of COURT)for(let x=a+.051;x<b;x+=.26)for(let z=c+.051;z<d;z+=.24){
   const y=courtY(x,z);
   assert.ok(Math.abs(F.areaDeckAt(...F.CO.t2w(x,z))-y)<1e-6,'surface at '+[x,z]);
   assert.ok(F.Htri(...F.CO.t2w(x,z))<=y+.001,'terrain above the court at '+[x,z]);
 }
});

test('Existing Overlook landmark and its three rail editor targets do not move with trail grading',()=>{
 const atlas=new Proxy({},{get:()=>[0,0,1,1]});
 for(const f of [F.buildStreet,F.buildInland,F.buildCoast])f(atlas,true,[]);
 const at=F.INTERACT.find(p=>p.id==='route_overlook');
 assert.ok(at);
 assert.ok(Math.abs(at.x-(-249.60015721862032))<1e-8);
 assert.ok(Math.abs(at.z-(-296.4171991039861))<1e-8);
 const d=F.AREA_DECKS.find(p=>p.id==='route_overlook');
 assert.ok(d&&d.x===at.x&&d.z===at.z);
 const ids=new Map(F.obstacleIds());
 for(const id of ['ob_b_-1xn_-2aw','ob_b_-1wq_-2ap','ob_b_-1xy_-2a0'])assert.ok(ids.has(id),id);
});
