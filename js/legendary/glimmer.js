// A single streamed ribbon batch for every nearby legendary sword. Samples
// follow the real tip and grip, so hooks, recoil and mirrored cuts just work.
// No draw calls outside a cut, and no simulation or hit-test effects.
import * as T from 'three';

export function createBladeGlimmers(parent,low=false) {
  const limit=low?3:8, samples=low?6:11, life=.093;
  const maxVertices=limit*samples*3;
  const rows=Array.from({length:limit},()=>({
    xyz:new Float32Array(samples*6), time:new Float32Array(samples),
    count:0, token:null, frame:-1, sword:0
  }));
  const p=new T.BufferAttribute(new Float32Array(3*maxVertices),3).setUsage(T.DynamicDrawUsage);
  const c=new T.BufferAttribute(new Float32Array(4*maxVertices),4).setUsage(T.DynamicDrawUsage);
  const g=new T.BufferGeometry();
  g.setAttribute('position',p);g.setAttribute('color',c);
  const indices=[];
  for(let i=0;i<limit;i++)for(let j=1;j<samples;j++){
    const b=(i*samples+j)*3;
    for(let k=b;k<b+2;k++) indices.push(k-3,k-2,k, k,k-2,k+1);
  }
  g.setIndex(indices);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({
    transparent:true,vertexColors:true,side:T.DoubleSide,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false,forceSinglePass:true
  }));
  m.frustumCulled=false;m.visible=false;m.name='legendary-cuts';
  const tip=new T.Vector3(),dir=new T.Vector3(),col=new T.Color();
  let frame=0,used=0;
  function begin(){
    frame++;used=0;m.visible=false;
  }
  function swing(rig,act,dur,camera,bladeTip) {
    const s=act.t/dur;
    if(act.kind!==1||s<.19||s>.86||used>=limit||rig.st.zone!==1||rig.st.down||rig.ba?.[6])return;
    const sword=rig.sword,forge=sword?.userData.forge;
    if(!forge?.tip||!sword.visible||!rig.obj?.visible||!rig.fig?.visible)return;
    if(!bladeTip(rig,tip)||tip.distanceToSquared(camera)>(low?24*24:48*48))return;
    const r=rows[used++],a=r.xyz,t=r.time;
    const restart=r.token!==act||r.sword!==sword.id||r.frame!==frame-1||
      act.t<=t[0]||act.t-t[0]>life||Math.hypot(a[0]-tip.x,a[1]-tip.y,a[2]-tip.z)>1.65;
    r.token=act;r.sword=sword.id;r.frame=frame;
    const length=Math.min(samples,restart?1:r.count+1);
    a.copyWithin(6,0);t.copyWithin(1,0);
    t[0]=act.t;
    tip.toArray(a,0);
    dir.setFromMatrixPosition(sword.matrixWorld).sub(tip).normalize().toArray(a,3);
    col.set(forge.trail);
    const strength=Math.min(1,(s-.19)*8,(.86-s)*8);
    let n=0;
    for(;n<length;n++){
      const f=1-(act.t-t[n])/life;
      if(f<=0)break;
      const b=n*6,k=((used-1)*samples+n)*3;
      const w=f*.145;
      p.setXYZ(k,a[b],a[b+1],a[b+2]);
      p.setXYZ(k+1,a[b]+a[b+3]*w*.22,a[b+1]+a[b+4]*w*.22,a[b+2]+a[b+5]*w*.22);
      p.setXYZ(k+2,a[b]+a[b+3]*w,a[b+1]+a[b+4]*w,a[b+2]+a[b+5]*w);
      c.setXYZW(k,col.r,col.g,col.b,0);
      c.setXYZW(k+1,col.r,col.g,col.b,.71*strength*f*f);
      c.setXYZW(k+2,col.r,col.g,col.b,0);
    }
    r.count=n;
    // Collapse unused rows so all ribbons fit into one indexed draw.
    for(let i=n;i<samples;i++)for(let j=0;j<3;j++){
      const k=((used-1)*samples+i)*3+j;
      p.setXYZ(k,a[(n-1)*6],a[(n-1)*6+1],a[(n-1)*6+2]);c.setXYZW(k,0,0,0,0);
    }
    if(n>1)m.visible=true;
  }
  function finish(){
    if(!m.visible)return;
    if(!m.parent)parent.add(m);
    g.setDrawRange(0,used*(samples-1)*12);
    p.needsUpdate=c.needsUpdate=true;
  }
  function clear(){
    begin();
    for(const r of rows){r.token=null;r.count=0}
  }
  return {begin,swing,finish,clear};
}
