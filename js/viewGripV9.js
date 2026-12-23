// Local first-person accessories. Coordinates are metres in the camera frame.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {sampleDigMotion,DIG_MOTION_END} from './dock/digVisual.js';
const Y=new T.Vector3(0,1,0),X=new T.Vector3(1,0,0);
const smooth=T.MathUtils.smoothstep;
function spade(){
  const parts=[];
  function add(g,base,wood=false){
    if(g.index){const orig=g;g=orig.toNonIndexed();orig.dispose();}
    const p=g.attributes.position,v=new Float32Array(p.count*3),c=new T.Color(base);
    for(let i=0;i<p.count;i++){
      const a=Math.atan2(p.getX(i),p.getZ(i)),y=p.getY(i);
      const f=wood?1+.11*Math.sin(17*a+Math.sin(13*y))+.06*Math.cos(37*a+2*y):1;
      v.set([c.r*f,c.g*f,c.b*f],3*i);
    }
    g.setAttribute('color',new T.BufferAttribute(v,3));g.deleteAttribute('uv');parts.push(g);
  }
  const tube=(a,b,r1,r2,c,wood)=>add(new T.CylinderGeometry(r2,r1,b-a,40).translate(0,(a+b)/2,0),c,wood);
  const plate=new T.Shape();
  plate.moveTo(0,0);plate.quadraticCurveTo(.116,.035,.12,.108);
  plate.lineTo(.127,.237);plate.lineTo(.042,.226);plate.lineTo(0,.27);
  plate.lineTo(-.042,.226);plate.lineTo(-.127,.237);plate.lineTo(-.12,.108);
  plate.quadraticCurveTo(-.116,.035,0,0);
  const blade=new T.ExtrudeGeometry(plate,{depth:.012,steps:1,bevelSegments:3,bevelSize:.006,bevelThickness:.004}).translate(0,0,-.006);
  const p=blade.attributes.position;
  for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)+2.35*p.getX(i)**2-.06*p.getY(i));
  blade.computeVertexNormals();add(blade,0x839298);
  tube(.225,1.132,.024,.021,0x995432,true);
  tube(.123,.34,.011,.033,0x455768);
  for(const y of [.27,.32,.99,1.125])tube(y,y+.011,.034,.034,0xdda14a);
  tube(1,1.125,.031,.03,0x3a2420);
  for(let i=0;i<8;i++)tube(1.008+i*.015,1.013+i*.015,.0315,.0315,0x714030);
  add(new T.CylinderGeometry(.027,.027,.163,32).rotateZ(Math.PI/2).translate(0,1.155,0),0x6b3524,true);
  const geo=mergeGeometries(parts);for(const part of parts)part.dispose();
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.13}));
  mesh.name='View shovel';return mesh;
}
export function createDigGrip(parent){
  const pose=new Float32Array(6),dir=new T.Vector3(),top=new T.Vector3();
  const aim=new T.Quaternion(),twist=new T.Quaternion();
  let mesh,lead=1;
  function prepare(dig,hook,width,camera){
    if(!dig){if(mesh)mesh.visible=false;return;}
    if(!mesh){mesh=spade();parent.add(mesh);}
    mesh.visible=true;
    lead=hook>=0?1-hook:dig.hand==='L'?0:1;
    const sign=lead?1:-1,k=dig.time;
    sampleDigMotion(k,pose);
    const sink=1-smooth(k,0,.18)+smooth(k,1.48,DIG_MOTION_END);
    const hit=Math.max(0,Math.sin(Math.min(1,Math.max(0,(k-.4)/.11))*Math.PI),
      Math.sin(Math.min(1,Math.max(0,(k-1.03)/.11))*Math.PI));
    dir.set(sign*(.49-.13*pose[5])*width,.17+.86*pose[5],.58+.065*pose[0]).normalize();
    top.set(sign*(.143-.25*pose[0])*width,-.178+.262*pose[1]-.082*pose[5]-.37*sink+.013*hit,
      -.46+.12*pose[1]-.092*pose[5]);
    mesh.position.copy(top).addScaledVector(dir,-1.049).applyQuaternion(camera.quaternion).add(camera.position);
    mesh.quaternion.setFromUnitVectors(Y,dir).multiply(twist.setFromAxisAngle(Y,-sign*.39)).premultiply(camera.quaternion);
  }
  function point(root,i){
    root.position.copy(top).addScaledVector(dir,i===lead?0:-.352);
    aim.setFromUnitVectors(X,dir.x<0?topAxis.copy(dir).negate():dir);
    root.quaternion.copy(aim);
  }
  const topAxis=new T.Vector3();
  return {prepare,point};
}
// A contact is the centre of the object in the palm. Move the wrist and
// sleeve together. The root stays on the authored socket at all times.
export function seatGrip(root,side,hook,roll,pitch=0,release=0){
  const [,sleeve,open,tip]=root.children,hand=hook?tip:open.visible?open:root.children[0];
  if(!hand.visible)return;
  hand.rotation.set(pitch,0,roll,'ZXY');
  if(hook)hand.position.copy(hand.geometry.userData.hookFit.aperture);
  else hand.position.set(0,-.036,-.077);
  hand.position.applyQuaternion(hand.quaternion).negate();
  if(release)hand.position.z-=.053*release;
  sleeve.position.copy(hand.position);
}

// Twist the forearm to follow the palm, then blend the remaining bend
// across the wrist. This keeps both cut edges on the same section of the
// real arm even when the elbow pulls sideways past a weapon.
const relative=new T.Quaternion(),roll=new T.Quaternion(),rot=new T.Matrix4();
export function sealWrist(root){
  const style=root.userData.style,[grip,sleeve,open,hook]=root.children;
  const source=sleeve.material;
  if(!style.native||!source.userData.armUniforms||source!==style.skinMat)return;
  const hand=hook.visible?hook:open.visible?open:grip;
  if(!hand.visible)return;
  relative.copy(sleeve.quaternion).invert().multiply(hand.quaternion);
  roll.set(0,0,relative.z,relative.w).normalize();
  sleeve.quaternion.multiply(roll);
  relative.premultiply(roll.invert());
  if(style.seal?.source!==source){
    style.seal?.material.dispose();
    const material=new T.MeshStandardMaterial({vertexColors:true,side:source.side,roughness:source.roughness});
    const uniforms={wristTurn:{value:new T.Matrix3()},wristLength:{value:1},wristCup:{value:0}};
    material.customProgramCacheKey=()=>'wrist-v9/'+source.customProgramCacheKey();
    material.onBeforeCompile=(shader,renderer)=>{
      source.onBeforeCompile(shader,renderer);
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader='uniform mat3 wristTurn; uniform float wristLength; uniform float wristCup;\n'+shader.vertexShader
        .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
          float hinge=1.-smoothstep(.006+wristCup,.137+wristCup,position.z);
          objectNormal=normalize(mix(objectNormal,wristTurn*objectNormal,hinge));`)
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          vec3 edge=wristTurn*vec3(position.xy,0.)+vec3(0.,0.,position.z*wristLength);
          edge.z/=wristLength;
          transformed=mix(transformed,edge,hinge);`);
    };
    style.seal={material,source,uniforms};
  }
  const {material,uniforms}=style.seal;
  uniforms.wristTurn.value.setFromMatrix4(rot.makeRotationFromQuaternion(relative));
  uniforms.wristLength.value=Math.max(.16,sleeve.scale.z);
  uniforms.wristCup.value=hook.visible?.018:0;
  sleeve.material=material;
}
