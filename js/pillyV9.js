import * as T from 'three';
import {gfxFlags} from './phoneMode.js';
export const pillyUltra=low=>!low&&(gfxFlags.ultra||gfxFlags.nativeTex)&&!gfxFlags.compact&&!gfxFlags.phoneMode;
export const pillyParts={White:0,Green:1,Eye:2,Shine:3,Cheek:4,Mouth:5};
// V9 colors sampled in linear light from the full bare shader below. Static
// instances bake these values into their existing color buffer; the single
// mobile animated marksman uses cached materials with the same palette, never
// the full per-fragment face shader or an additional rig.
const compactPalette=[[[.805,.823,.793],[.96,.96,.93]],[[.009,.22,.109],[.059,.61,.19]],[[.005,.009,.02],[.011,.035,.045]],[[.98,1,1],[.98,1,1]],[[1,.275,.338],[.95,.515,.501]],[[.016,.006,.012],[.016,.006,.012]]];
export function pillyCompactColor(name,y,color){
 const pair=compactPalette[pillyParts[(name||'').split('.')[0]]];
 if(!pair)return color;
 const k=name.split('.')[0],t=T.MathUtils.smoothstep(y,k==='White'?.62:k==='Green'?.06:0,k==='White'?.98:k==='Green'?.62:1);
 return color.setRGB(...pair[0].map((a,i)=>T.MathUtils.lerp(a,pair[1][i],t)));
}
const compactMaterials=new WeakMap();
export function applyPillyCompact(root){
 root.traverse(o=>{
  if(!o.isMesh||!o.material?.color||pillyParts[o.material.name.split('.')[0]]==null)return;
  const src=o.material;let mat=compactMaterials.get(src);
  if(!mat){mat=src.clone();pillyCompactColor(src.name,src.name.startsWith('White')?.85:.4,mat.color);compactMaterials.set(src,mat);}
  o.material=mat;
 });
 root.userData.characterVersion=9;root.userData.pillyVisual='compact-palette';
}
const decoded=new WeakMap();
function decode(root){
 if(decoded.has(root))return decoded.get(root);
 root.updateMatrixWorld(true);
 const p=[],n=[],rgb=[],j=[],w=[],rest=[],ix=[],v=new T.Vector3(),q=v.clone();
 const inv=new T.Matrix4().copy(root.matrixWorld).invert();
 let names,bind;
 root.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  const a=o.geometry.attributes,tag=pillyParts[o.material.name.split('.')[0]];
  if(tag==null)return;
  const bones=o.skeleton.bones,offset=p.length/3;
  if(!names){names=bones.map(b=>b.name);bind=bones.map(b=>new T.Matrix4().multiplyMatrices(inv,b.matrixWorld).invert())}
  const xform=bones.map((b,k)=>new T.Matrix4().multiplyMatrices(inv,b.matrixWorld).multiply(o.skeleton.boneInverses[k]).multiply(o.bindMatrix));
  const normal=xform.map(m=>new T.Matrix3().getNormalMatrix(m));
  for(let i=0;i<a.position.count;i++){
    const s=a.skinIndex.getX(i),c=o.material.color;
    v.fromBufferAttribute(a.position,i).applyMatrix4(xform[s]);q.fromBufferAttribute(a.normal,i).applyMatrix3(normal[s]).normalize();
    p.push(v.x,v.y,v.z);n.push(q.x,q.y,q.z);rest.push(v.x,v.y,v.z,tag);rgb.push(c.r,c.g,c.b);
    j.push(names.indexOf(bones[s].name),0,0,0);w.push(1,0,0,0);
  }
  for(const i of o.geometry.index.array)ix.push(offset+i);
 });
 const g=new T.BufferGeometry();
 for(const [key,array,d] of [['position',p,3],['normal',n,3],['color',rgb,3],['skinWeight',w,4],['pillyRest',rest,4]])g.setAttribute(key,new T.Float32BufferAttribute(array,d));
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(j,4));g.setIndex(ix);g.computeBoundingSphere();
 const data={g,names,bind};decoded.set(root,data);return data;
}

function controls(){return {eye:{value:new T.Vector4()},mouth:{value:new T.Vector4()}};}
function finish(control){
 const m=new T.MeshPhongMaterial({name:'V9 Pilly',vertexColors:true,side:T.FrontSide,shininess:28,specular:0x202529});
 m.customProgramCacheKey=()=> 'p9-bare-npc-v1';
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{p9Eye:control.eye,p9Mouth:control.mouth});
  const vars='varying vec4 vP9; uniform vec4 p9Eye, p9Mouth;\n';
  s.vertexShader=vars+'attribute vec4 pillyRest;\n'+s.vertexShader.replace('#include <morphtarget_vertex>','').replace('#include <begin_vertex>',`#include <begin_vertex>
    vP9=pillyRest;
    {
      vec3 b=pillyRest.xyz;
      float k=pillyRest.w;
      float side9=sign(b.x);
      if(k==2. || k==3.){
        float closed=clamp(side9>0.?p9Eye.x:p9Eye.y,0.,1.);
        vec2 d=b.xy-vec2(side9*.15,.725);
        if(k==2.)d*=1.047;
        float dx=d.x/.078;
        float lean=p9Eye.z;
        float y=.725+d.y*(1.-.245*abs(lean)+.068*p9Eye.w)+dx*side9*.024*lean;
        y=mix(y,.716+.026*(1.-dx*dx)+d.y*.051,closed);
        float x=side9*.15+d.x+.007*p9Mouth.w;
        transformed+=vec3(x-b.x,y-b.y,.0025-(x*x-b.x*b.x)*1.7+(k==3.?-.035*closed*closed:0.));
      }else if(k==4.){
        vec2 d=b.xy-vec2(side9*.205,.64);
        transformed+=vec3(d.x*.12*p9Mouth.z,.006*p9Mouth.z+d.y*.085*p9Mouth.z,.0016);
      }else if(k==5.){
        float u=b.x/.061, curve=u*u;
        float line=.635+.0318*curve;
        float open=clamp(p9Mouth.x,0.,1.);
        float width=1.+p9Mouth.y*.32;
        float x=b.x*width;
        float edge=clamp((b.y-line)/(.0085+.0038*curve),-1.,1.);
        float closed=b.y+.009*curve*p9Mouth.z+.005*p9Mouth.z;
        float y=mix(closed,.651+.008*curve+.031*edge*sqrt(max(0.,1.-curve))+.005*p9Mouth.z,open);
        transformed+=vec3(x-b.x,y-b.y,.004+(b.x*b.x-x*x)*1.65);
      }
    }`);
  s.fragmentShader=vars+s.fragmentShader.replace('#include <opaque_fragment>',`
    {
      vec3 b=vP9.xyz;
      float k=floor(vP9.w+.5);
      vec3 V=normalize(vViewPosition);
      float facing=clamp(dot(normal,V),0.,1.);
      float rim=(1.-facing)*(1.-facing);
      float light9=clamp(dot(normal,normalize(vec3(-.4,.8,.5))),0.,1.);
      vec2 uv=vec2(b.x+.54*b.z,b.y);
      float aa=1.-smoothstep(.002,.007,length(fwidth(uv)));
      if(k<1.5){
        float seam=exp(-abs(b.y-.62)*130.);
        float pore=.007*aa*sin(714.*uv.x+cos(170.*b.y))*sin(604.*uv.y);
        vec3 ivory=mix(vec3(.805,.823,.793),vec3(.96,.96,.93),smoothstep(.62,.98,b.y));
        vec3 mint=mix(vec3(.009,.22,.109),vec3(.059,.61,.19),smoothstep(.06,.62,b.y));
        vec3 dye=k<.5?ivory:mint;
        float l=clamp(dot(outgoingLight,vec3(.2,.68,.12))/(dot(diffuseColor.rgb,vec3(.2,.68,.12))+.0002),.13,1.61);
        outgoingLight=dye*(l*(.89-.18*seam+pore)+.07);
        outgoingLight*=1.-.113*exp(-abs(b.y-.847)*24.);
        outgoingLight+=vec3(.033,.032,.024)*pow(light9,8.);
        outgoingLight+=vec3(.122,.14,.135)*rim*(.38+.62*light9);

      }else if(k==2.){
        vec2 d=vec2((abs(b.x)-.15)/.077,(b.y-.725)/.095);
        float r=length(d)*1.047;
        if(r>.992)discard;
        float crescent=smoothstep(.34,.82,r)*(1.-smoothstep(.77,.995,r))*smoothstep(.015,.79,-d.y);
        vec3 eye=vec3(.003,.006,.015)+vec3(.008,.025,.036)*smoothstep(.17,.78,d.y);
        eye+=vec3(.008,.106,.102)*crescent;
        eye+=vec3(.06,.078,.085)*exp(-40.*pow(abs(d.y-.63+.17*d.x),2.))*smoothstep(.05,.57,d.y);
        outgoingLight=eye*(1.-.82*max(p9Eye.x,p9Eye.y));
      }else if(k==3.){
        if((b.x>0.?p9Eye.x:p9Eye.y)>.6)discard;
        outgoingLight=vec3(.98,1.,1.);
      }else if(k==4.){
        vec2 d=(vec2(abs(b.x),b.y)-vec2(.205,.64))/vec2(.038,.034);
        outgoingLight=mix(vec3(1.,.275,.338),vec3(.95,.515,.501),smoothstep(.05,.98,length(d)))*(.81+.18*light9);
      }else if(k==5.){
        float u=b.x/.061;
        float y=(b.y-.635-.0318*u*u)/.008;
        outgoingLight=mix(vec3(.016,.006,.012),vec3(.78,.121,.14),smoothstep(.23,.68,p9Mouth.x)*(1.-smoothstep(-.68,-.24,y+.51*u*u)));
      }
    }
    #include <opaque_fragment>`);
 };
 return m;
}
const moods={
 idle:[0,0,0,0,0,0],neutral:[0,0,0,0,0,0],blink:[1,1,0,0,0,0],wink:[1,0,0,.12,.42,.82],
 happy:[.21,.21,-.28,.47,.54,1],smile:[.13,.13,-.14,.12,.43,.95],
 laugh:[.95,.95,-.26,.97,.53,1],surprised:[0,0,0,.88,-.93,.02],surprise:[0,0,0,.88,-.93,.02],
 focus:[0,0,.88,.03,-.04,-.69],hurt:[.82,.82,.22,.48,-.42,-.91],shout:[0,0,.62,1,.39,-.08]
};
const clamp=T.MathUtils.clamp;
function face(c,mood,time,dt,auto,voice){
 const m=moods[mood]||moods.idle,b=auto?Math.max(0,1-Math.abs((time%3.71)-2.91)/.091):0;
 const eye=c.eye.value,lip=c.mouth.value,q=1-Math.exp(-dt*24);
 const x=voice?(.22+.59*Math.abs(Math.sin(10*time))*Math.abs(Math.cos(6.6*time))):m[3];
 eye.x+=q*(Math.max(m[0],b)-eye.x);eye.y+=q*(Math.max(m[1],b)-eye.y);eye.z+=q*(m[2]-eye.z);eye.w+=q*(mood==='surprised'||mood==='surprise'?1:0)-q*eye.w;
 lip.x+=q*(x-lip.x);lip.y+=q*((voice?.68*Math.sin(time*13):m[4])-lip.y);lip.z+=q*(m[5]-lip.z);
 lip.w+=q*(.64*Math.sin(time*1.34)+.22*Math.cos(time*2.1)-lip.w);
}

// Only NPC visuals. Rest-space shading and face reactions never move
// the canonical bones and therefore cannot disturb grip or attack poses.
// The optional Pilly wardrobe is a separate, dormant asset module.
export function makePillyV9(root, source=root, {seed=0, shadows=false}={}){
  const data=decode(source),bones=data.names?.map(n=>root.getObjectByName(n));
  if(!bones?.length||!bones.every(b=>b?.isBone))throw Error('Pilly rig mismatch');
  const originals=[];root.traverse(o=>{if(o.isSkinnedMesh)originals.push(o)});
  if(originals.length!==6||data.g.index.count!==originals.reduce((n,o)=>n+o.geometry.index.count,0))
    throw Error('Pilly source geometry mismatch');
  const rig=new T.Skeleton(bones,data.bind.map(m=>m.clone()));
  const c=controls(),material=finish(c);
  const body=new T.SkinnedMesh(data.g,material);body.name='Pilly V9';body.frustumCulled=false;
  body.castShadow=body.receiveShadow=shadows;
  // Validate everything before removing the original renderers.
  root.add(body);body.bind(rig,new T.Matrix4());
  const retired=new Set();
  for(const old of originals){old.removeFromParent();retired.add(old.skeleton);}
  for(const old of retired)old.dispose();
  root.userData.characterVersion=9;
  let clock=seed*2.87, disposed=false;
  function post(dt,action='idle',mood='auto'){
    if(disposed)return;
    dt=clamp(dt||0,0,.075);clock+=dt;
    if(mood==='auto')mood=action==='run'?'focus':action==='cannon'?'shout':'idle';
    face(c,mood,clock,dt,true,false);
  }
  return {post,body,c,rig,dispose(){
    if(disposed)return;disposed=true;body.removeFromParent();material.dispose();rig.dispose();
  }};
}
