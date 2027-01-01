// Local, diffuse chandelier bounce. Keep menu previews and the rest of
// Harbor untouched. The transform is installed only after the gallery loads.
const basis={value:new Float32Array([1e5,1e5,1,0])};
export function setGalleryLight([x,z],[u,v]){
 basis.value.set([x,z,u-x,v-z]);
}
export function galleryBounce(s){
 s.uniforms.galleryBasis=basis;
 s.vertexShader='varying float galleryFill; uniform vec4 galleryBasis;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
  vec3 gp=(modelMatrix*vec4(transformed,1.)).xyz;
  vec2 offset=gp.xz-galleryBasis.xy;
  vec2 lot=vec2(dot(offset,galleryBasis.zw),dot(offset,vec2(-galleryBasis.w,galleryBasis.z)));
  float rear=1.-smoothstep(-21.4,-20.4,lot.y);
  float west=max(-31.45,max(min(-47.6-lot.y,-21.446),min(-21.446-.473*(lot.y+26.157),-17.594)));
  float back=-50.795-.666*(lot.x+17.594);
  float front=mix(7.35,4.7,smoothstep(11.5,12.2,gp.y));
  float edge=min(min(lot.x-west,7.85-lot.x),min(lot.y-back,front-lot.y));
  galleryFill=smoothstep(-.32,1.32,edge)*(1.-smoothstep(2.72+mix(14.18,21.15,rear),2.72+mix(15.34,21.74,rear),gp.y))*smoothstep(2.21,2.72,gp.y);
 `);
 s.fragmentShader='varying float galleryFill;\n'+s.fragmentShader;
}
