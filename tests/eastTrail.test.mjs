import test from 'node:test';
import assert from 'node:assert/strict';
await import('../tools/roundabout_blender/node/reg.mjs');
const F=await import('../js/island/foot.js');
const {eastTrail}=await import('../js/island/eastTrail.js');
const {crimsonField}=await import('../js/island/crimsonSurface.js');
const {gfxFlags}=await import('../js/phoneMode.js');
const path=eastTrail(), cross=crimsonField([path]);

function* stations(offsets) {
  for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[x,z]=path[i],u=x-a,v=z-b;
    const length=Math.hypot(u,v),steps=Math.ceil(4*length);
    for(let k=0;k<steps;k++)for(const offset of offsets){
      yield [a+u*k/steps-v*offset/length,b+v*k/steps+u*offset/length];
    }
  }
}

test('East spur branches off Crimson, clears the former torch and stays dry across a 6 m swath',()=>{
  const map=F.MAP_PATHS();
  assert(map.A.some(([x,z])=>x===300&&z===-150));
  assert.deepEqual(path[0],[300,-150]);
  assert.deepEqual(map.ASegments.at(-1),path);
  const flames=[];
  F.buildInland(new Proxy({}, {get:()=>[0,0,1,1]}),true,flames);
  assert(flames.some(p=>p.x===305&&p.z===-156));
  assert(flames.every(p=>Math.abs(cross(p.x,p.z))>4));
  for(const [x,z] of stations([-3,-2,-1,0,1,2,3])){
    assert.equal(F.waterAt(x,z),null);
    assert(!F.hitCollider(x,z),'obstruction at '+x+', '+z);
    assert(Math.hypot(F.H(x+.5,z)-F.H(x-.5,z),F.H(x,z+.5)-F.H(x,z-.5))<.30);
  }
});

test('Crimson paving remains continuous in all three texture resolutions',()=>{
  const old=gfxFlags.compact;
  try {
    for(const [low,compact] of [[false,false],[true,false],[true,true]]){
      gfxFlags.compact=compact;
      const {tex,uv}=F.roadMask(low),{width:w,height:h,data}=tex.image;
      for(const [x,z] of stations([0])){
        const tx=(x-uv.x)*uv.z*w-.5,tz=(z-uv.y)*uv.w*h-.5;
        const i=Math.floor(tx),j=Math.floor(tz),a=tx-i,b=tz-j,k=j*w+i;
        // Road coverage is the red channel of the interleaved RG8 mask.
        const ink=(1-b)*((1-a)*data[2*(k)]+a*data[2*(k+1)])+b*((1-a)*data[2*(k+w)]+a*data[2*(k+w+1)]);
        assert(ink>200,'thin road paint at '+x+', '+z);
      }
    }
  } finally {gfxFlags.compact=old;}
});

test('Rendered terrain and foot surface seat flush at the 9 m pier in all four mesh LODs',()=>{
  const x=487,y=2.95;
  for(const lod of [1,2,4,8]){
    const mesh=F.chunkGeo(4,2,lod),p=mesh.attributes.position,id=mesh.index;
    function drawn(z){
      for(let i=0;i<id.count;i+=3){
        const a=id.getX(i),b=id.getX(i+1),c=id.getX(i+2),u=p.getX(a),v=p.getZ(a);
        const dx=p.getX(b)-u,dz=p.getZ(b)-v,ex=p.getX(c)-u,ez=p.getZ(c)-v,det=dx*ez-ex*dz;
        if(Math.abs(det)<1e-8)continue;
        const k=((x-u)*ez-(z-v)*ex)/det,l=(dx*(z-v)-(x-u)*dz)/det,m=1-k-l;
        if(Math.min(k,l,m)>=-1e-6)return k*p.getY(b)+l*p.getY(c)+m*p.getY(a);
      }
      assert.fail('missing terrain at pier mouth');
    }
    for(let j=-18;j<=18;j++){
      const z=-156+j*.25;
      for(const h of [drawn(z),F.H(x,z),F.Htri(x,z)])assert(Math.abs(y-h)<.001);
    }
    mesh.dispose();
  }
});
