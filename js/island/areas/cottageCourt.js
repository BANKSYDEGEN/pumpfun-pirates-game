import { COURT_DETAIL } from '../courtFinish.js';
import * as T from 'three';
import { assembly } from './cottageBatch.js';
import { addWell } from './cottageWell.js';
import { seats } from './cottageWalks.js';
import { addBorder,palms,palm } from './cottagePlanting.js';

// Inset compass and two thin limestone rings, sampled at both edges. The
// actual plaza, including its collision, is the island terrain underneath.
function inlay(e,H,x,z,tier){
  const count=tier==='near'?56:32, groups=new Map();
  function vertex(r,a){
    const u=x+r*Math.sin(a),v=z+r*Math.cos(a);
    return [u,H(u,v)+.045,v];
  }
  function face(a,b,c,color){
    if(!groups.has(color))groups.set(color,[]);
    groups.get(color).push(...a,...b,...c);
  }
  const slate=0x605951,bone=0xd7c098;
  for(const [r,w] of [[1.59,.21],[4.26,.19],[4.55,.065]]){
    for(let j=0;j<count;j++){
      const a=2*Math.PI*j/count,b=2*Math.PI*(j+.978)/count;
      const A=vertex(r,a),B=vertex(r+w,a),C=vertex(r+w,b),D=vertex(r,b);
      const c=j%5?bone:slate;
      face(A,B,C,c);face(C,D,A,c);
    }
  }
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8+.04,h=vertex(1.85,a),p=vertex(i%2===0?4.12:3.08,a);
    face(h,vertex(2.27,a-.118),p,slate);
    face(p,vertex(2.27,a+.118),h,bone);
  }
  for(const [c,xyz] of groups){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.computeVertexNormals();
    e(g,c,'stone');
  }
}
export function* dressCourt(k,H,w,tier){
  const y=H(w.x,w.z);
  assembly(k,'well',out=>{
    const e=out.at(w.x,y,w.z);
    if(tier!=='far')addWell(e,tier);
    else{
      e(new T.CylinderGeometry(1.2,1.23,1.39,8).translate(0,.55,0),0xb5a585,'stone');
      for(const s of [-1,1])e.box(.18,2.18,.18,.52*s,2.18,-.86*s,0x664635,'wood');
      e(new T.ConeGeometry(1.8,1.08,6).translate(0,3.67,0),0xb95636,'tile');
    }
  });
  for(const [j,[x,z,h,yaw]] of palms.entries()){
    assembly(k,'palm-'+j,out=>{
      const tree=out.at(x,H(x,z),z,yaw);
      if(tier==='far'||!COURT_DETAIL)palm(tree,tier,h,j);
      if(tier!=='far')addBorder(tree,'low',{flower:0xd78236},j+4);
    });
    if(tier!=='far')yield;
  }
  if(tier==='far')return;
  // The four green wedges stay open at player eye height.
  for(const [j,[x,z,yaw]] of [[-379,-142,-.09],[-376,-130,1.34],[-385,-125,-.96],[-398,-125,1.07]].entries()){
    assembly(k,'border-'+j,out=>{
      for(let i=-1;i<=1;i++){
        const u=x+Math.cos(yaw)*i*1.39,v=z-Math.sin(yaw)*i*1.39;
        addBorder(out.at(u,H(u,v),v,yaw+i*.36),'low',{flower:j%2?0xf6b748:0xe85459},j*4+9+i);
      }
    });
  }
  yield;
  assembly(k,'mariner-rose',e=>inlay(e,H,w.x,w.z,tier));
  for(const [i,[x,z]] of seats.entries()){
    yield;
    const yaw=Math.atan2(w.x-x,w.z-z);
    assembly(k,'bench-'+i,out=>{
      const seat=out.at(x,H(x,z),z,yaw);
      for(const s of [-1,1]){
        if(tier==='near')seat.box(.269,.093,.539,.61*s,.011,0,0x705e4c,'stone');
        seat.box(.226,.66,.51,.61*s,.123,0,0xa49a8a,'stone');
        seat.box(.096,.66,.099,.61*s,.665,-.224,0x3b3026,'metal',0,-.135);
      }
      for(let n=-1;n<=1;n++){
        seat.box(1.73,.088,.151,0,.488,n*.17,tier==='near'?[0x784629,0x975b30,0x885531][n+1]:0x835435,'wood');
        seat.box(1.71,.123,.055,0,.804+n*.14,(tier==='near'?-.246:-.213)-n*.017,0x88563b,'wood',0,-.135);
        if(tier==='near')for(const s of [-1,1]){
          seat(new T.CircleGeometry(.02,6).rotateX(-Math.PI/2).translate(s*.61,.534,n*.17),0x352e28,'metal');
          seat(new T.CircleGeometry(.021,6).rotateX(-.135).translate(s*.61,.804+n*.14,-.214-n*.017),0xcca468,'brass');
        }
      }
      if(tier==='near')for(const s of [-1,1]){
        seat.box(.061,.203,.065,.75*s,.623,.133,0x373533,'metal',0,-.33);
        seat.box(.069,.052,.432,.75*s,.714,-.026,0x403b36,'metal');
        seat.box(.106,.045,.467,.75*s,.758,-.026,0x8e582e,'wood');
        seat.box(.084,.064,.08,.75*s,.689,.189,0xb17b41,'brass');
      }
      for(let n=-1;n<=1;n++){
        const a=yaw+n*.314;
        const u=w.x-6*Math.sin(a),v=w.z-6*Math.cos(a);
        addBorder(out.at(u,H(u,v),v,a),'low',{flower:i?0xf59048:0xe65b7b},n+6+i*3);
      }
    });
  }
}
