import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const {walkField,plankPose,seatBridgeTies}=await import('../js/island/walkField.js');
const T=await import('three');

const cfg={x0:-40,z0:-40,nx:20,nz:20,cell:4};
function sample({tex,uv},x,z,ch=0){
  const {width,height,data}=tex.image;
  const u=(x-uv.x)*uv.z*width-.5,v=(z-uv.y)*uv.w*height-.5;
  const i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j;
  const at=(x,y)=>data[(x+y*width)*2+ch]/255;
  return (at(i,j)*(1-s)+at(i+1,j)*s)*(1-t)+(at(i,j+1)*(1-s)+at(i+1,j+1)*s)*t;
}
for(const step of [1,1.5,2]){
  test('metric path edge at '+step+' m per sample',()=>{
    const f=walkField({...cfg,step,paint:new Map()});
    f.strip([[-39,-39],[0,0],[0,0],[39,39]],3.3);
    const m=f.finish();
    assert.equal(m.tex.format,T.RGFormat);
    assert.equal(m.tex.generateMipmaps,false);
    for(let t=-30;t<30;t+=.17){
      const q=d=>sample(m,t+d/Math.SQRT2,t-d/Math.SQRT2);
      assert.ok(q(0)>.92);
      for(const sign of [-1,1]) {
        assert.ok(q(3.12*sign)>.5);
        assert.ok(q(3.48*sign)<.5);
      }
    }
  });
}
test('dirt beyond a paved fork, sand clearings and unpainted cave',()=>{
  const f=walkField({...cfg,step:1,paint:new Map()});
  f.strip([[-30,0],[30,0]],3.3);
  f.strip([[0,0],[0,24]],2.2,false);
  f.preserve((x,z)=>Math.hypot(x+20,z)>6 ? 1 : 0);
  f.clear(16,-4,26,4,x=>x>18);
  const m=f.finish();
  assert.equal(sample(m,0,0),1);
  assert.equal(sample(m,-20,0),0);
  assert.equal(sample(m,0,15),0);
  assert.equal(sample(m,0,15,1),1);
  assert.equal(sample(m,21,0,1),0);
  assert.equal(sample(m,21,0),0);
});
test('eraser restores the pristine mask including adjacent changed cells',()=>{
  for(const step of [1,1.5,2]){
    const paint=new Map(),f=walkField({...cfg,step,paint});
    f.strip([[-30,0],[30,0]],3.3);
    const m=f.finish(),orig=m.tex.image.data.slice();
    const q=10*21+10,p=q+4*21;
    paint.set(q,[2,1]);paint.set(p,[6,1]);m.repaint([q,p]);
    assert.ok(sample(m,0,0)<.1);
    assert.ok(sample(m,0,16)>.9);
    const g=walkField({...cfg,step,paint});
    g.strip([[-30,0],[30,0]],3.3);
    assert.deepEqual(g.finish().tex.image.data,m.tex.image.data);
    paint.delete(q);m.repaint([q]);
    assert.ok(sample(m,0,16)>.9);
    paint.delete(p);m.repaint([p]);
    assert.deepEqual(m.tex.image.data,orig);
  }
});
test('bridge plank pitch and thickness follow the deck on both art paths',()=>{
  const L=41,n=66,sag=2.1;
  for(const thick of [.12,.13])for(let i=0;i<=n;i++){
    const t=i/n,y=35.24-sag*Math.sin(t*Math.PI);
    const {center,pitch,depth}=plankPose(t,n,L,sag,y,thick);
    assert.ok(Math.abs(center+thick*.5/Math.cos(pitch)-y)<1e-7);
    assert.ok(Math.abs(depth*Math.cos(pitch)-(L/n-.004))<1e-7);
    assert.ok(Math.abs(Math.tan(pitch)-sag*Math.PI/L*Math.cos(t*Math.PI))<.0001);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([1.5,.065,.25,-1.32,.1,-.28,1.32,.1,.28],3));
  const a=seatBridgeTies(g).attributes.position;
  assert.equal(a.getZ(0),.25);
  assert.ok(Math.abs(a.getZ(1)+.245)<1e-6&&Math.abs(a.getZ(2)-.245)<1e-6);
});
