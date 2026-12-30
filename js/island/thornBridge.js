// One clear span. All coordinates inside the kit transform are across,
// up and down the bridge, in metres from the Crimson end.
import * as THREE from 'three';
import { M } from './kit.js';
import { THORN_BRIDGE as B } from './thornTrail.js';

const oak=0x795134,tar=0x493326,iron=0x393432,brass=0xc29454,hemp=0xc4a370;
const boards=[0x926341,0xa6744b,0x996944,0xad7c53,0xa37350,0x895b3c,0xa47249];
const stones=[0x817970,0xa09788,0x8a857e,0x938d80,0x797875];
const sides=[-1,1];

export function buildThornBridge(k,lights,low){
  const {ax,az,L,yaw}=B,top=z=>B.yAt(z/L)+.12;
  const add=(geo,c,mat,x,y,z,pitch=0,bucket='toon')=>
    k.add(geo,c,{bucket,mat,m:M(x,y,z,0,pitch),outline:false});
  const box=(x,y,z,w,h,d,c,mat=2,pitch=0)=>
    add(new THREE.BoxGeometry(w,h,d),c,mat,x,y,z,pitch);
  const beam=(x,z,y,end,h,w,thick,c,mat=2)=>{
    const angle=-Math.atan2(h-y,end-z);
    box(x,(y+h)/2,(z+end)/2,w,thick,Math.hypot(h-y,end-z)+.03,c,mat,angle);
  };
  const span=16,rail=2.72;
  k.at(M(ax,0,az,yaw),()=>{
    // Each plank is tangent to the same crown used for feet. Fine seams
    // reveal continuous dark oak backing between the lighter boards.
    const n=low?88:124;
    for(let i=0;i<n;i++){
      const a=L*i/n,b=L*(i+1)/n,dy=top(b)-top(a);
      const angle=-Math.atan2(dy,b-a),h=.18;
      box(0,(top(a)+top(b)-h/Math.cos(angle))/2,(a+b)/2,5.91,h,
        Math.hypot(b-a,dy)-.008,boards[(i*3+(i>>2))%boards.length],2,angle);
    }
    for(let i=0;i<span;i++){
      const z=L*i/span,e=L*(i+1)/span,y=top(z),v=top(e);
      beam(0,z,y-.245,e,v-.245,5.72,.17,tar);
      for(const s of sides){
        beam(2.46*s,z,y-.49,e,v-.49,.41,.45,oak);
        beam(rail*s,z,y+.095,e,v+.095,.21,.2,tar);
        beam(rail*s,z,y+1.13,e,v+1.13,.17,.15,oak);
        // Two interrupted rope runs between the mortised posts.
        const m=(z+e)/2,q=(v+y)/2+.49;
        beam(rail*s,z,y+.63,m,q,.061,.061,hemp,12);
        beam(rail*s,m,q,e,v+.63,.061,.061,hemp,12);
      }
    }
    for(let i=0;i<=span;i++){
      const z=L*i/span,y=top(z),end=i===0||i===span;
      box(0,y-.73,z,6.16,.26,.27,tar);
      for(const s of sides){
        const x=rail*s,w=end?.36:.22;
        box(x,y+(end?.59:.3),z,w,end?2.73:2.12,w,oak);
        box(x,y+1.29,z,w+.068,.118,w+.068,iron,0);
        if(!low){
          box(x,y+.22,z,w+.044,.125,w+.044,iron,0);
          box(x,y+1.365,z,w+.034,.047,w+.034,brass,0);
          for(const h of [.57,.65])box(x,y+h,z,w+.024,.068,w+.024,hemp,12);
        }
        if(!end)continue;
        // Matched lantern pairs mark both approaches at night. They use
        // the island light pool, never a separate light per fixture.
        box(x,y+1.99,z,.54,.12,.54,iron,0);
        add(new THREE.CylinderGeometry(.218,.175,.5,6),0xffcd73,1,x,y+2.28,z,0,'glow');
        add(new THREE.CylinderGeometry(.077,.38,.23,6),0x75503b,0,x,y+2.64,z);
        for(const dx of sides)for(const dz of sides)
          box(x+.158*dx,y+2.28,z+.158*dz,.032,.54,.032,iron,0);
        if(!low)k.detail('thorn_span_lens_'+i+'_'+s,()=>{
          add(new THREE.CylinderGeometry(.39,.352,.044,6),0xb4894b,0,x,y+2.527,z);
          add(new THREE.CylinderGeometry(.212,.197,.063,6),0xb4894b,0,x,y+2.064,z);
          add(new THREE.CylinderGeometry(.051,.076,.08,6),iron,0,x,y+2.781,z);
          add(new THREE.TorusGeometry(.084,.016,5,12),0xba8b45,0,x,y+2.874,z);
        });
        lights.push({x:ax+Math.cos(yaw)*x+Math.sin(yaw)*z,y:y+2.28,
          z:az-Math.sin(yaw)*x+Math.cos(yaw)*z,lamp:true,flameGain:.52,spill:'thorn'});
      }
    }
    // Key the masonry back into the dry banks. The arched ribs and their
    // diagonal knees carry the floor from above the waterline.
    const start=5.85,end=L-start,arch=z=>B.landing-1.08-6.2*((2*z-L)/(end-start))**2;
    for(const z of [start,end]){
      for(let i=0;i<14;i++){
        const y=B.landing-10.75+i*.735,w=6.446-i*.043;
        box(0,y,z,w,.73,2.16,stones[i%5],3);
        if(!low)for(const s of sides)
          box(s*(w/2-.47),y,z,.98,.708,2.34,stones[(i+3)%5],3);
      }
      box(0,B.landing-.72,z,6.52,.37,2.52,0xb0a491,3);
    }
    const bays=12;
    for(let i=0;i<=bays;i++){
      const a=start+(end-start)*i/bays,v=arch(a);
      if(i%2===0)box(0,v,a,5.15,.35,.34,tar);
      for(const s of sides){
        const x=s*2.21;
        if(top(a)-v>1.25)box(x,(top(a)-.44+v)/2,a,.32,top(a)-.44-v,.33,oak);
        if(i===bays)continue;
        const b=start+(end-start)*(i+1)/bays;
        beam(x,a,v,b,arch(b),.6,.66,tar);
        if(i<4)beam(x,a,v,b,top(b)-.59,.26,.29,oak);
        if(i>=8)beam(x,a,top(a)-.59,b,arch(b),.26,.29,oak);
        if(!low)beam(x+s*.307,a,v,b,arch(b),.035,.19,oak);
      }
    }
  });
}
