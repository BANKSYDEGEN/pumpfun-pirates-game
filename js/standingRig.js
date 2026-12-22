// Each mast gets a pair of channels on the cap rails. Their deadeyes,
// lanyards and shrouds share the same stations. The lines lean aft so
// the canvas can fill forward of the yards without crossing the rig.
import * as THREE from 'three';

// Pack all the short rope spans into one indexed geometry. No individual
// cylinder meshes or material changes per rung. The warmer hemp of the lanyards
// contrasts with the darker tarred shrouds and seizings.
function cordage(parts, K) {
  const pos = [], normals = [], uv = [], tint = [], idx = [];
  const axis = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  const vx = new THREE.Vector3(1,0,0), vz = new THREE.Vector3(0,0,1);
  function span(a,b,r,light,N=5) {
    const base = pos.length/3;
    axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length = axis.length();
    axis.normalize();
    u.crossVectors(axis,Math.abs(axis.x)<0.9 ? vx : vz).normalize();
    v.crossVectors(axis,u);
    for(let i=0;i<N;i++) {
      const theta=2*Math.PI*i/N, c=Math.cos(theta), s=Math.sin(theta);
      const x=c*u.x+s*v.x, y=c*u.y+s*v.y, z=c*u.z+s*v.z;
      for(const p of [a,b]){
        pos.push(p[0]+r*x,p[1]+r*y,p[2]+r*z);
        normals.push(x,y,z);
        uv.push(i/N,p===a?0:length);
        tint.push(light,light,light);
      }
      const p=base+i*2, q=base+((i+1)%N)*2;
      idx.push(p,q,p+1,q,q+1,p+1);
    }
  }
  function finish(){
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    mesh.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    mesh.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    if (K.ropeK) mesh.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
    mesh.setIndex(idx);
    parts.add(K.ropeK || K.dark,mesh);
  }
  return {span,finish};
}
const mix = (a,b,t) => a.map((n,i)=>n+(b[i]-n)*t);

// In the ship frame, +Z is forward. Keep the chocks outboard of the crew,
// the channel above the ports and all chain plates above the cabin windows.
export function fitShrouds(parts,K,kit,{lite,shape,tAt,art,route,aboveCabin,mz,my,mh,topWidth,boarding}) {
  const normal=mz-.63;
  let cz=normal;
  if(boarding&&Math.abs(cz-boarding.z)<boarding.half+.83){
    const margin=boarding.half+.86, before=boarding.z-margin,after=boarding.z+margin;
    const aftRake=before<mz-.22,foreRake=after<mz-.22;
    cz=foreRake&&Math.abs(after-normal)<Math.abs(before-normal)?after:aftRake?before:after;
  }
  const aft=cz-.51,fore=cz+.51;
  const t = tAt(cz);
  const rail = art ? art.railY(t) : aboveCabin ? route.lower.top+0.68 : shape.top(t)+0.62;

  const at = z => {
    const q=tAt(z);
    return art ? shape.halfW(q)*0.92-0.06*(art.railY(q)-shape.top(q)) : shape.halfW(q)*0.90;
  };
  const side = at(cz), slope = (at(fore)-at(aft))/(fore-aft);
  const eyeX = z => side+0.32+slope*(z-cz);
  const y = rail+0.16, topY = my+mh*0.74+0.18;
  const topX = art ? 0.34 : 0.14;
  const rope = cordage(parts,K);
  const kitEyes = kit('channel_dark');
  const box = new THREE.BoxGeometry(1,1,1);
  const gap = lite ? 0.27 : 0.36;
  const eye = kitEyes ? null : new THREE.CylinderGeometry(0.094,0.094,0.078,lite?5:9);
  for (const sx of [-1,1]) {
    const angle = sx*Math.atan(slope), run = 1.42*Math.hypot(1,slope);
    parts.add(K.mast,box,[sx*(side+0.13),rail+0.015,cz],[0,angle,0],[0.55,0.115,run]);
    parts.add(K.iron,box,[sx*(side+0.402),rail+0.01,cz],[0,angle,0],[0.036,0.085,run]);
    // On the existing baked channel mesh the wheel centres sit 0.40 m
    // apart at x = 0.24. Scale about that datum to match this rail.
    if (kitEyes) {
      const scale = (fore-aft)*0.5/0.40;
      const g = kitEyes.clone();
      // Reverse the two local horizontal axes together on starboard
      // to preserve the winding and normal orientation of the baked mesh.
      const shear = new THREE.Matrix4().set(
        sx,0,slope*scale,sx*(eyeX(cz)-0.24),
        0,1,0,0,
        0,0,sx*scale,cz,
        0,0,0,1);
      g.applyMatrix4(shear);
      parts.add(K.darkK,g,[0,y,0]);
      parts.add(K.darkK,g,[0,y+gap,0]);
    }
    const lower=[],upper=[];
    for(let i=0;i<3;i++){
      const z=aft+(fore-aft)*i/2, x=sx*eyeX(z);
      const a=[x,y+gap,z], b=[sx*topX,topY,mz+(art ? -0.195+i*0.115 : (i-1)*0.089)];
      lower.push(a); upper.push(b);
      if (!kitEyes) for (const h of [y,y+gap]) parts.add(K.dark,eye,[x,h,z],[0,0,Math.PI/2]);
      parts.add(K.iron,box,[x,rail+0.076,z],[0,angle,0],[0.106,0.14,0.06]);
      // Iron knees fastened to the outside of the rail, clear of the port lids.
      const end=[sx*at(z),rail-(aboveCabin?0.58:0.078),z];
      if (!lite) {
        const diff=new THREE.Vector3(x-end[0],rail-end[1],0);
        parts.add(K.iron,box,[(x+end[0])*0.5,(rail+end[1])*0.5,z],
          [0,0,-Math.atan2(diff.x,diff.y)],[0.059,diff.length()+0.05,0.075]);
        parts.add(K.iron,box,end,[0,angle,0],[0.14,0.09,0.12]);
      }
      for(const dz of lite ? [0] : [-0.047,0,0.047]) {
        rope.span([x+sx*0.017,y+0.047,z+dz],[x+sx*0.017,a[1]-0.047,z+dz],lite?0.027:0.014,1.28,4);
      }
      rope.span(a,b,0.031,0.42,lite?4:6);
      if (!lite) {
        // Strop around the upper deadeye and a short served throat.
        for (const ds of [-1,1]) {
          const e=[x,y+gap,z+ds*0.097];
          rope.span([x,y+gap-0.078,z],e,0.018,0.39);
          rope.span(e,mix(a,b,0.17/(topY-a[1])),0.019,0.39);
        }
        rope.span(mix(a,b,0.16/(topY-a[1])),mix(a,b,0.25/(topY-a[1])),0.044,0.90);
      }
    }
    if (lite && K.ratline) {
      // One masked web on phones. The heavier standing ropes stay round.
      const web = new THREE.BufferGeometry();
      web.setAttribute('position',new THREE.Float32BufferAttribute([...lower[0],...lower[2],...upper[2],...upper[0]],3));
      web.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
      web.setIndex([0,1,2,0,2,3]); web.computeVertexNormals(); parts.add(K.ratline,web);
    } else {
      const n=Math.ceil((topY-y-gap)/0.34);
      for(let j=1;j<n;j++){
        const a=mix(lower[0],upper[0],j/n), b=mix(lower[2],upper[2],j/n);
        // A pair of short tails beyond the outer hitches.
        a[2]-=0.04; b[2]+=0.04;
        rope.span(a,b,0.016,1.03,lite?3:4);
      }
    }
    if (art && !lite) {
      // Short upper shrouds belay on the crosstree, aft of the sails.
      const w=topWidth;
      for(const z of [mz-0.172,mz+0.05]) {
        rope.span([sx*w*0.44,topY+0.23,z],[sx*0.13,my+mh*0.985,mz],0.021,0.50);
      }
    }
  }
  rope.finish();
  return {x:eyeX(aft),y:y+gap,z:aft};
}
