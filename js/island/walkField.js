// Distances are in the island (foot) frame. R is the stone margin, G the
// earth margin. Half intensity is the edge, with two metres of support on
// each side. Interpolate *before* applying the narrow material transition.
// A path on the diagonal can therefore have the same width as a straight one.
import * as THREE from 'three';

const clamp=x=>Math.min(1,Math.max(0,x));
const byte=d=>Math.round(255*clamp(.5+d*.25));
export function walkField({x0,z0,nx,nz,cell,step,paint}) {
  const width=Math.ceil(nx*cell/step)+1,height=Math.ceil(nz*cell/step)+1;
  const pixels=new Uint8Array(width*height*2);
  const bounds=(x,z,X,Z)=>[Math.max(0,Math.ceil((x-x0)/step)),Math.max(0,Math.ceil((z-z0)/step)),
    Math.min(width-1,Math.floor((X-x0)/step)),Math.min(height-1,Math.floor((Z-z0)/step))];

  // Round end caps, exact cross-track distance and a max union at every fork.
  // Read the existing Catmull stations, never resample grade or move a waypoint.
  function strip(path,radius,stone=true,widthAt=null) {
    const reach=radius+2;
    for(let k=1;k<path.length;k++) {
      const [a,b]=path[k-1],[c,d]=path[k],dx=c-a,dz=d-b;
      const len2=dx*dx+dz*dz;
      if(len2<1e-10)continue;
      const [i0,j0,i1,j1]=bounds(Math.min(a,c)-reach,Math.min(b,d)-reach,Math.max(a,c)+reach,Math.max(b,d)+reach);
      for(let j=j0;j<=j1;j++){
        const z=z0+j*step,v=z-b;
        for(let i=i0;i<=i1;i++){
          const n=2*(i+j*width);
          if(pixels[n+(stone?0:1)]===255)continue;
          const x=x0+i*step,u=x-a,t=clamp((dx*u+dz*v)/len2);
          const px=u-dx*t,pz=v-dz*t,r2=px*px+pz*pz;
          if(r2>=reach*reach)continue;
          const edge=(widthAt?widthAt(x,z,radius):radius)-Math.sqrt(r2);
          if(stone)pixels[n]=Math.max(pixels[n],byte(edge));
          // Beneath dressed paving a smaller amount of exposed gravel keys
          // stone into earth. It remains where sand and dig clearings win.
          pixels[n+1]=Math.max(pixels[n+1],byte(edge+(stone ? .17 : 0)));
        }
      }
    }
  }

  function preserve(allowed) {
    for(let j=0;j<height;j++) for(let i=0,n=2*j*width;i<width;i++,n+=2){
      if(!pixels[n])continue;
      const a=allowed(x0+i*step,z0+j*step);
      if(a<1)pixels[n]=Math.min(pixels[n],Math.round(255*clamp(a)));
    }
  }
  function clear(x,z,X,Z,exclude){
    const [a,b,c,d]=bounds(x,z,X,Z);
    for(let j=b;j<=d;j++)for(let i=a;i<=c;i++){
      const n=(j*width+i)*2;
      if((pixels[n]||pixels[n+1])&&exclude(x0+i*step,z0+j*step))pixels[n]=pixels[n+1]=0;
    }
  }
  function apron(x,z,X,Z,weight){
    const [a,b,c,d]=bounds(x,z,X,Z);
    for(let j=b;j<=d;j++)for(let i=a;i<=c;i++){
      const n=(j*width+i)*2;
      pixels[n]=Math.max(pixels[n],Math.round(255*weight(x0+i*step,z0+j*step)));
    }
  }

  const tex=new THREE.DataTexture(pixels,width,height,THREE.RGFormat);
  tex.name='Island paths • stone and earth';
  tex.magFilter=tex.minFilter=THREE.LinearFilter;
  tex.unpackAlignment=1;
  tex.needsUpdate=true;
  const uv=new THREE.Vector4(x0-step*.5,z0-step*.5,1/(width*step),1/(height*step));

  // In Build Mode only touched rows need a pristine copy. Vertex-colour edits
  // can cover a generated road, and removing the brush restores it exactly.
  // Sample the same map at each graphic tier, even if no LOD vertex hit it.
  const clean=new Map();
  function repaint(changed){
    const rows=new Map();
    for(const q of changed){
      const i=q%(nx+1),j=(q-i)/(nx+1),x=x0+i*cell,z=z0+j*cell;
      const [l,t,r,b]=bounds(x-cell,z-cell,x+cell,z+cell);
      for(let k=t;k<=b;k++){
        const row=rows.get(k);
        if(row){row[0]=Math.min(row[0],l);row[1]=Math.max(row[1],r)}
        else rows.set(k,[l,r]);
      }
    }
    for(const [j,[left,right]] of rows){
      const row=j*width*2;
      if(!clean.has(j))clean.set(j,pixels.slice(row,row+width*2));
      const orig=clean.get(j),v=j*step/cell,b=Math.floor(v);
      for(let i=left;i<=right;i++){
        const u=i*step/cell,a=Math.floor(u);
        let stone=0,other=0;
        for(let y=b;y<=Math.min(nz,b+1);y++)for(let x=a;x<=Math.min(nx,a+1);x++){
          const brush=paint.get(y*(nx+1)+x);
          if(!brush)continue;
          const dx=u-x,dz=v-y;
          const f=clamp(1-dx*dx-dz*dz),influence=clamp(brush[1])*f*f*(3-2*f);
          if(brush[0]===6)stone+=influence;else other+=influence;
        }
        const k=i*2,n=row+k,opacity=clamp(other);
        pixels[n]=Math.round(Math.max(orig[k],255*clamp(stone))*(1-opacity));
        pixels[n+1]=Math.round(orig[k+1]*(1-opacity));
      }
    }
    if(rows.size)tex.needsUpdate=true;
  }
  return {strip,apron,clear,preserve,finish(){
    if(paint.size)repaint(paint.keys());
    return {tex,uv,repaint};
  }};
}

// The support height is the exact sinusoid used by bridgeAt. The board
// follows the chord between successive half-stations and has a 4 mm joint.
export function plankPose(t,count,length,sag,top,thickness){
  const half=.5/count,fall=u=>-Math.sin(Math.PI*u)*sag;
  const dz=length/count,dy=fall(t+half)-fall(t-half);
  const pitch=-Math.atan2(dy,dz),c=Math.cos(pitch);
  return {pitch,depth:(dz-.004)/c,center:top-thickness*.5/c};
}

// The timber is 50 cm deep and the two lashings are 56 cm. Once boards
// span the full station interval, shorten just the ties so adjacent tops
// cannot Z-fight. Run once on each decoded template, before placement.
export function seatBridgeTies(geo){
  const p=geo.getAttribute('position');
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i));
    if(x>1.20 && x<1.435)p.setZ(i,p.getZ(i)*(.49/.56));
  }
  return geo;
}
