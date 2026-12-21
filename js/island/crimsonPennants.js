import * as THREE from 'three';

// Local +Z faces the walker. The mast, rigging, canvas and lantern share one
// indexed mesh. No texture downloads, separate flame sprites or point lights.
function markerGeometry(low) {
  const positions=[], colors=[], tags=[], indices=[];
  const c=new THREE.Color(), axis=new THREE.Vector3(0,1,0);
  const iron=0x313934, brass=0xc28b46, bright=0xf4c775, oak=0x76513a, cord=0xb28a55;
  function vertex(x,y,z,hex,tag=0,shade=1) {
    c.setHex(hex).multiplyScalar(shade);
    positions.push(x,y,z);
    colors.push(c.r,c.g,c.b);
    return tags.push(tag)-1;
  }
  function spar(a,b,r0,r1,color,n=low?5:8,cap=false,tag=0) {
    const d=new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
    const rot=new THREE.Quaternion().setFromUnitVectors(axis,d.normalize());
    const v=new THREE.Vector3(), first=tags.length;
    for(let j=0;j<n;j++) {
      const t=2*Math.PI*j/n;
      v.set(Math.cos(t),0,-Math.sin(t)).applyQuaternion(rot);
      const shade=1-.13*(j%3);
      vertex(a[0]+v.x*r0,a[1]+v.y*r0,a[2]+v.z*r0,color,tag,shade*.85);
      vertex(b[0]+v.x*r1,b[1]+v.y*r1,b[2]+v.z*r1,color,tag,shade);
      const i=first+2*j,k=first+2*((j+1)%n);
      indices.push(i,k,i+1,i+1,k,k+1);
      if(cap && j>0 && j<n-1) indices.push(first,k,i,first+1,i+1,k+1);
    }
  }
  const ring=(y,r,h,color)=>spar([0,y,0],[0,y+h,0],r,r,color);
  spar([0,-.55,0],[0,3.32,0],.084,.052,oak,low?7:11,true,-2);
  ring(-.14,.093,.36,iron);
  ring(.207,.099,.035,brass);
  ring(3.22,.062,.115,iron);
  spar([0,3.32,0],[0,3.366,0],.064,.084,brass);
  spar([0,3.366,0],[0,3.46,0],.084,.003,bright);
  spar([-.61,3.08,.099],[.61,3.08,.099],.036,.036,oak,low?5:8,true,-2);
  for(const s of [-1,1]) {
    spar([0,3.30,0],[s*.52,3.08,.099],.011,.011,iron,4);
    spar([s*.50,3.08,.099],[s*.56,3.08,.099],.044,.044,cord);
    spar([s*.582,3.08,.099],[s*.615,3.08,.099],.041,.041,brass,6,true);
    spar([s*.34,3.117,.125],[s*.34,2.93,.148],.023,.023,cord,4);
    if (!low) {
      spar([s*.08,3.117,.132],[-s*.08,3.036,.138],.011,.011,cord,4);
      spar([s*.20,3.117,.125],[s*.20,2.93,.148],.014,.014,cord,4);
    }
  }
  // Keep the top stitched to the yard. The bottom row forms two worn tails.
  const nx=low?8:16,ny=low?5:10;
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=2*i/nx-1,t=j/ny;
    const split=.335*(1-Math.abs(u)), nick=i%7===3?.079:(i%3===1?.023:0);
    const x=.41*u+t*t*(.043+.009*Math.sin(j*2.1));
    const y=2.98-t*(1.53-(split+nick)*t*t);
    const z=.145+t*(.083+.038*Math.sin(8.5*u+t*2.8)+.021*Math.sin(15*u-t));
    const k=vertex(x,y,z,0xaf172e,1,(.82+.16*Math.cos(7*u+t*2))*(1-.13*t));
    if(j<ny && i<nx)indices.push(k,k+nx+1,k+1,k+1,k+nx+1,k+nx+2);
  }
  // A hooded brass ship lamp hangs from an iron crook below the swallowtail.
  ring(1.30,.084,.052,iron);
  spar([0,1.32,0],[0,1.32,.294],.023,.023,iron,5,true);
  spar([0,1.321,.264],[0,1.238,.264],.019,.019,brass);
  const lamp=(lo,hi,r0,r1,col,tag=0)=>spar([0,lo,.264],[0,hi,.264],r0,r1,col,6,true,tag);
  lamp(1.194,1.255,.155,.055,brass);
  lamp(1.17,1.20,.147,.157,iron);
  lamp(.959,1.171,.087,.108,0xffbc51,-1);
  lamp(.918,.962,.076,.125,brass);
  for(let i=0;i<6;i++){
    const angle=i*Math.PI/3, x=Math.cos(angle),z=Math.sin(angle);
    spar([x*.094,.951,.264+z*.094],[x*.114,1.18,.264+z*.114],.01,.01,iron,3);
  }
  if(!low) {
    for(const y of [.26,1.36,3.185])for(let i=0;i<3;i++)
      ring(y+i*.021,y<2?.086:.066,.019,i===1?0x866744:cord);
    ring(.825,.081,.026,brass);
    ring(2.907,.074,.033,iron);
    lamp(.86,.921,.005,.059,bright);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setAttribute('aMarker',new THREE.Float32BufferAttribute(tags,1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.boundingSphere.radius+=.15;
  return geo;
}

// Paint the compass rose in undeformed local canvas coordinates. Its two
// alternating faces and gilded hem travel with each fold, even in gusts.
function sailMaterial(uTime) {
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  mat.customProgramCacheKey=()=> 'crimson-marker-1';
  mat.onBeforeCompile=s=>{
    s.uniforms.uPennantTime=uTime||{value:0};
    s.vertexShader='attribute float aMarker; uniform float uPennantTime; varying vec3 vMarker;\n'+
      s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vMarker=vec3(position.xy,aMarker);
        if(aMarker>.5) {
          float wave=uPennantTime*2.26;
          #ifdef USE_INSTANCING
            wave+=dot(instanceMatrix[3].xz,vec2(.089,.051));
          #endif
          float t=clamp((2.98-position.y)/1.53,0.,1.);
          float sailWave=wave+position.x*3.-t*5.;
          transformed.z+=t*(.088*sin(sailWave)+.027*sin(sailWave*1.79));
          transformed.x+=t*t*.067*sin(wave*.73-t);
          transformed.y+=t*t*.026*cos(sailWave);
        }`);
    s.fragmentShader='varying vec3 vMarker;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 sailP=vMarker.xy-vec2(.007,2.345);
        float edge=min(.058,max(.001,fwidth(sailP.y)+fwidth(sailP.x))*.52);
        if(vMarker.z>.5) {
          vec2 p=abs(sailP);
          vec2 q=abs(vec2(sailP.x+sailP.y,sailP.x-sailP.y))*.7071;
          float star=max(p.x,p.y)+3.54*min(p.x,p.y)-.305;
          float points=max(q.x,q.y)+3.6*min(q.x,q.y)-.234;
          float hoop=abs(length(p)-.198)-.009;
          float hem=abs(p.x-.377)-.008;
          float pin=1.-smoothstep(-edge,edge,length(p)-.044);
          float gilt=1.-smoothstep(-edge,edge,min(min(hoop,hem),points));
          float ivory=1.-smoothstep(-edge*2.,edge*2.,star);
          vec3 sailGold=vec3(.77,.393,.072);
          vec3 face=mix(vec3(.91,.761,.446),sailGold,step(0.,sailP.x*sailP.y*(p.x-p.y)));
          vec3 paint=mix(mix(diffuseColor.rgb,sailGold,gilt),face,ivory);
          diffuseColor.rgb=mix(paint,vec3(.23,.012,.009),pin);
        } else if(vMarker.z< -1.5) {
          diffuseColor.rgb*=.94+.13*sin(sailP.x*289.+sin(sailP.y*8.));
        }`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        if(abs(vMarker.z+1.)<.1) totalEmissiveRadiance+=vec3(1.55,.59,.086);`);
  };
  return mat;
}

export function buildCrimsonPennants({sites,low,uTime}) {
  const group=new THREE.Group();
  group.name='crimson_pennants';
  if(!sites.length)return group;
  const row=new THREE.InstancedMesh(markerGeometry(low),sailMaterial(uTime),sites.length);
  const m=new THREE.Matrix4();
  for(let i=0;i<sites.length;i++){
    const {x,y,z,yaw}=sites[i];
    row.setMatrixAt(i,m.makeRotationY(yaw).setPosition(x,y,z));
  }
  row.name='crimson_compass_lanterns';
  row.receiveShadow=!low;
  group.add(row);
  return group;
}
