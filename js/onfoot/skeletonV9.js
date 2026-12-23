// Detailed Prestige only. Preserve the authored eye cavities, skull/UV
// silhouette and existing tooth ownership cues. _s9 contains ambient
// visibility and jaw/lining weights; it is not an eye or light texture.
import * as T from 'three';

export function prestigeFinish(mat,p) {
  const mouth=p._performance?.mouth??{value:new T.Vector4()};
  const face=p._performance?.face??{value:new T.Vector4()};
  const before=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.name='V9 Prestige | Ivory';
  mat.roughness=.88;mat.metalness=0;
  mat.normalScale?.set(.76,.76);
  mat.customProgramCacheKey=()=>key+'|prestige-v9-hollow-ivory';
  mat.onBeforeCompile=function(s,r) {
    before.call(this,s,r); // preserve original equipped-only gold/diamond teeth shader
    Object.assign(s.uniforms,{skFace:face,skMouth:mouth});
    const common='varying vec3 vSkP; varying vec4 vSkData; uniform vec4 skFace, skMouth;\n';
    s.vertexShader=common+'attribute vec4 _s9;\n'+s.vertexShader
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vSkP=skeletonBind;
        vSkData=_s9;
        if(skeletonBind.y>1.07){
          vec3 b=skeletonBind;
          float hinge=_s9.y;
          float opening=clamp(skMouth.x,0.,1.);
          float bend=.277*opening+.014*max(0.,-skFace.z);
          float c=cos(bend),t=sin(bend);
          vec2 lever=b.yz-vec2(1.326,.077);
          vec2 swung=mat2(c,t,-t,c)*lever;
          transformed.yz+=.94*(swung-lever)*hinge;
          float grin=(1.-smoothstep(.026,.085,abs(b.y-1.248)))*smoothstep(.108,.18,b.z);
          transformed.y+=grin*skFace.z*.012*smoothstep(.022,.092,abs(b.x));
          transformed.x+=grin*skMouth.y*.037*b.x;
        }`);
    s.fragmentShader=common+s.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        // The original texture defines the bone and socket darkness.
        // Restrained contact shading and band-limited ivory grain.
        float skAo=clamp(vSkData.x,.0,1.);
        float skAA=1.-smoothstep(.002,.009,length(fwidth(vSkP)));
        float skGrain=.026*sin(vSkP.x*704.+cos(vSkP.z*113.))*sin(vSkP.y*623.)*skAA;
        diffuseColor.rgb*=.60+.40*skAo+skGrain;
      `)
      .replace('#include <opaque_fragment>',`
        // Retain a shaded empty socket. The tagged recess is darkened by
        // depth only; no circular pupil/light or emissive color is drawn.
        float skX=abs(vSkP.x);
        vec2 skSocket=(vec2(skX,vSkP.y)-vec2(.101,1.431))/vec2(.081,.080);
        float skRecess=smoothstep(.14,.62,vSkData.w)*smoothstep(.067,.104,vSkP.z)
          *(1.-smoothstep(.89,1.055,length(skSocket)))*smoothstep(.008,.033,.244-.455*skX-vSkP.z);
        outgoingLight*=mix(1.,.18+.18*clamp(length(skSocket),0.,1.),skRecess);
        // Real internal jaw lining; never add emission, pupils, eye lights
        // or opaque geometry over either empty cavity.
        if(vSkData.z>.5)outgoingLight=vec3(.014,.012,.010)*(1.+.3*(1.-sin(vSkData.y*3.14159)));
        #include <opaque_fragment>
      `);
  };
}

// Skin-specific fit changes only for privately owned mesh wrappers.
// Hair padding belongs to the living scalp, not a hollow skeleton.
export function hideLivingCrownPad(g) {
  let pad=null,visible=true;
  function restore(){if(pad)pad.visible=visible;pad=null;}
  g.addEventListener('dispose',restore);
  return p=>{
    const next=p.items?.head?.hairPad;
    if(next===pad)return;
    restore();
    if(next){pad=next;visible=pad.visible;pad.visible=false;}
  };
}

// Conservative coverage for bones behind actual garments. The nearest
// fitted cloth sample must be close and away from an opening/hem; do not
// hide limbs, the skull or any whole bone merely by item ID.
export function skeletonClothMask(g){
 const cache=new WeakMap(),P=g.attributes.position,I=g.userData.baseIndex;
 const cell=.05, hash=(x,y,z)=>x+':'+y+':'+z;
 return (item,lower)=>{
   if(!item?.obj?.visible||!item.obj.geometry?.attributes.position)return null;
   const mesh=item.obj.geometry, cloth=mesh.userData?.fitPattern||mesh,
     C=cloth.attributes.position,H=cloth.attributes._hem;
   let masks=cache.get(C);if(!masks)cache.set(C,(masks=new Map()));
   if(masks.has(lower))return masks.get(lower);
   const cells=new Map();
   for(let i=0;i<C.count;i++){
     if(H&&H.getX(i)<.012)continue;
     const x=C.getX(i),y=C.getY(i),z=C.getZ(i);
     const k=hash(Math.floor(x/cell),Math.floor(y/cell),Math.floor(z/cell));
     if(!cells.has(k))cells.set(k,[]);cells.get(k).push(i);
   }
   const covered=new Uint8Array(P.count),dist=.038**2;
   for(let i=0;i<P.count;i++){
     const x=P.getX(i),y=P.getY(i),z=P.getZ(i);
     if(Math.abs(x)>.195||y<.12||y>(lower?.65:.85)||(!lower&&y<.36))continue;
     const X=Math.floor(x/cell),Y=Math.floor(y/cell),Z=Math.floor(z/cell);
     let best=dist;
     for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
       const list=cells.get(hash(X+a,Y+b,Z+c));if(!list)continue;
       for(const j of list){const d=(x-C.getX(j))**2+(y-C.getY(j))**2+(z-C.getZ(j))**2;if(d<best)best=d;}
     }
     if(best<dist)covered[i]=1;
   }
   const mask=new Uint8Array(I.count/3);
   for(let i=0;i<I.count;i+=3)if(covered[I.getX(i)]&&covered[I.getX(i+1)]&&covered[I.getX(i+2)])mask[i/3]=1;
   masks.set(lower,mask);return mask;
 };
}
