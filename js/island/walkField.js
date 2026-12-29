// Distances are in the island (foot) frame. R is the stone margin, G the
// earth margin. Half intensity is the edge, with two metres of support on
// each side. Interpolate *before* applying the narrow material transition.
// A path on the diagonal can therefore have the same width as a straight one.
import * as THREE from 'three';
import { THORN_BRIDGE } from './thornTrail.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const byte=d=>Math.round(255*clamp(.5+d*.25));
export function walkField({x0,z0,nx,nz,cell,step,paint,protectRoutes=false}) {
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
  // Old path stamps have a four-metre radius. A chain of those stamps
  // cuts scallops in both verges. Test the brush centre against the
  // pristine field so results are independent of load order and undo.
  const onLane=(x,z)=>{
    const i=Math.round(x*cell/step)*2, j=Math.round(z*cell/step);
    const r=clean.get(j);
    return (r?r[i+1]:pixels[j*width*2+i+1])>0;
  };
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
          if(!brush || (protectRoutes && brush[0]===6 && onLane(x,y)))continue;
          const dx=u-x,dz=v-y;
          const f=clamp(1-dx*dx-dz*dz),influence=clamp(brush[1])*f*f*(3-2*f);
          if(brush[0]===6)stone+=influence;else other+=influence;
        }
        const k=i*2,n=row+k,opacity=protectRoutes && orig[k+1]?0:clamp(other);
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

// The three long walks share the terrain grid. Distances below are metres
// along MAP_PATHS, measured from the gate, Gilly's fork or the foot of the
// ascent. Heights are surveyed landings with gentler intervening grades.
// A second surface on top of the terrain would leave the walker on the old
// bank and introduce LOD seams. Fit the grid once, before editor deltas.
const ease=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u);};

// Round a grade change over the middle of the two adjacent runs. The
// quadratic joins the straight slopes tangentially and never overshoots.
function elevation(knots,s){
  let k=1;
  while(k<knots.length-1 && knots[k][0]<s)k++;
  const [a,y]=knots[k-1],[b,h]=knots[k],g=(h-y)/(b-a);
  let level=y+g*(s-a);
  if(k>1){
    const [u,v]=knots[k-2],r=Math.min(14,(a-u)*.5,(b-a)*.5);
    if(s<a+r)level+=(g-(y-v)/(a-u))*(a+r-s)**2/(4*r);
  }
  if(k+1<knots.length){
    const [u,v]=knots[k+1],r=Math.min(14,(u-b)*.5,(b-a)*.5);
    if(s>b-r)level+=((v-h)/(u-b)-g)*(s-b+r)**2/(4*r);
  }
  return level;
}

export function gradeWalks({crimson,doubloon,wharf,thorn,ascent,connector,lake,grid,x0,z0,nx,nz,cell,shore}){
  const previous=new Map(), blend=new Map(),stride=nx+1;
  // A projection is computed only inside the expanded segment box. At a
  // crossing each road supplies one height, regardless of station spacing.
  function bed(path,knots,weight,flat=8.35,outer=17){
    if(!path?.length)return;
    const near=new Map();
    let start=0;
    for(let i=1;i<path.length;i++){
      const [a,b]=path[i-1],[c,d]=path[i],u=c-a,v=d-b,len=Math.hypot(u,v);
      const end=start+len;
      if(len>.0001 && end>=knots[0][0] && start<=knots.at(-1)[0]){
        const left=Math.max(0,Math.ceil((Math.min(a,c)-outer-x0)/cell));
        const right=Math.min(nx,Math.floor((Math.max(a,c)+outer-x0)/cell));
        const top=Math.max(0,Math.ceil((Math.min(b,d)-outer-z0)/cell));
        const bottom=Math.min(nz,Math.floor((Math.max(b,d)+outer-z0)/cell));
        for(let j=top;j<=bottom;j++)for(let l=left;l<=right;l++){
          const x=x0+l*cell,z=z0+j*cell,q=j*stride+l;
          const t=clamp(((x-a)*u+(z-b)*v)/(len*len));
          const r2=(x-a-u*t)**2+(z-b-v*t)**2;
          if(r2>=outer*outer || r2>=(near.get(q)?.r2??Infinity))continue;
          near.set(q,{x,z,r2,s:start+len*t});
        }
      }
      start=end;
    }
    for(const [q,{x,z,s,r2}] of near){
      const d=Math.sqrt(r2),w=(1-ease(flat,outer,d))*weight(x,z,s,d);
      if(w<=.0001)continue;
      const y=elevation(knots,s),influence=w/(1+.003*d**4);
      const p=blend.get(q)??{y:0,mass:0,w:0};
      p.y+=y*influence;p.mass+=influence;p.w=Math.max(p.w,w);
      blend.set(q,p);
    }
  }
  // Do not fill the gorge, the slots occupied by the flights, or the
  // valley beneath the high bridge. Pin the two turns next to the stairs.
  const atSlot=(x,z)=>x>=12&&x<=20&&z>=-144&&z<=-48;
  bed(crimson,[
    [48,6.3],[64,6.05],[85,7.3],[106,8.9],[144,15],[180,16.6],
    [224,19.8],[267,28.4],[289,29.7],[330,30.1],[374,40.6],
    [404,43.4],[422,42],[467,32.7],[526,24.5],[550,25.1],
    [566,25.5],[584,26.7],[611,26.1],[624,25.4],[651,20],[731,20],
    [763,15.9],[791,16.2],[823,18.5],[851,17.4],[883,18.8],
    [950,14.45],[966,14.65],[991,16.1],[1029,20],[1070,19.6],
    [1118,22.5],[1147,26.7],[1190,39.7],[1234,55.2],[1260,60.22],[1275,60.22]
  ],(x,z,s)=>atSlot(x,z)?0:ease(50,75,s)*(x< -375?ease(-410,-384,x):1));
  bed(crimson,[
    [1379,46.3],[1386,46.3],[1399,47.1],[1421,46.25],
    [1474,28.7],[1499,23.9],[1517,22.65],[1534,21.8],
    [1565,25.4],[1596,23.85],[1621,23.78],[1655,25.15],[1666,25.92]
  ],(x,z,s)=>atSlot(x,z)?0:(1-ease(1651,1666,s))*
      (x< -180&&x> -221?ease(-59,-54,z):1));
  // Low coastal edge, Cape Ember saddle and the Skull Cave junction.
  // Spread the old one-in-one ridge over both approaches; the east beach
  // and the very tight turn at the cape stay low and dry.
  bed(doubloon,[
    [0,22.65],[14,20.9],[40,16.7],[85,14.8],[109,13.2],[157,6.35],
    [220,3.8],[267,3.15],[321,1.88],[387,1.88],[452,3.14],[501,3.52],
    [577,2.52],[618,2.05],[638,2.25],[652,6.5],[713,32.7],[729,34],
    [786,21.4],[812,18.8],[851,9.6],[881,9],[915,4],[965,2.04],
    [989,2.04],[1008,3.75],[1033,11.8],
    // Ease across the fork and absorb the remaining climb on either side.
    ...(thorn?[[1062,26.35],[1076,28.25]]:[]),[1120,49.3],[1189,78.95],
    [1214,87.2],[1248,98.7],[1269,98.5],[1298,90.7],[1340,76.7],
    [1373,64.1],[1434,37.8],[1461,27.5],[1486,23.45],[1503,22.65]
  ],()=>1,8,19);
  bed(wharf,[[0,14.65],[21,14.02],[52,14.7],[70,13.15],[107,7.1],
    [140,4.73],[180,3.2],[192,2.74]],(x,z,s)=>1-ease(171,185,s));
  if(thorn){
    // Pin both ends one grid row into each dry bank. Water and the river
    // floor between those rows retain their original samples.
    const {ax,az,bx,bz,landing}=THORN_BRIDGE,bank=landing-.035;
    // Only the three vertices supporting the deck extend towards the water.
    // Keep the slanted shoreline beside the abutments untouched.
    bed(thorn.north,[[0,17.1],[16,18.45],[34,bank],[48,bank]],
      (x,z,s)=>(z<=az || z===az+cell&&Math.abs(x-ax)<=cell)?ease(1,10,s):0);
    bed(thorn.south,[[0,bank],[9,bank],[26,23.3],[68,24.5],[92,24.2],
      [124,21.06],[151,19.42],[171,19.1],[205,24.9],[218,27.55],[227,27.25]],
      (x,z,s)=>(z>=bz || z===bz-cell&&Math.abs(x-bx)<=cell)?1-ease(218,227,s):0,8,19);
    bed(thorn.link,[[0,21.06],[14,20.6],[35,19.17],[48,17.8]],()=>1);
    // Keep the magazine and the bottom riser on their original level pad.
    bed(thorn.loop,[[0,17.8],[17,19.1],[39,20.3],[57,18.2],[74,16.25],
      [97,15.2],[113,15.6],[123,16.25],[142,16.25],[162.81,17.8]],
      (x,z)=>ease(12,17,Math.hypot(x-304,z-68)));
    bed(thorn.gate,[[0,16.25],[8,16.25]],()=>1,6,10);
  }
  // Leave the hub ramp and the reservoir's outlet to their deck builders.
  // Both dry banks reach the same level before the trestle takes over.
  bed(ascent,[[0,25.9],[14,28.62],[36,33],[129,52.36],[163,59.3],
    [196,67.23],[205,68.3],[211,68.3]],(x,z,s)=>ease(7,19,s)*
    (x>=-244&&z>=-212?ease(-204,-208,z):1)*(1-ease(-226,-220,x)));
  bed(connector,[[0,8.9],[23,11.72],[48,12.3],[103,23.85],[126,30.55],
    [141,33]],(x,z,s)=>ease(0,8,s)*(1-ease(131,141,s)));
  bed(lake,[[0,68.3],[36,68.5],[74,68.65],[111,68.36],[139,68.3]],
    (x,z)=>ease(.35,3.25,shore(x,z))*ease(-208,-213,z),6.4,10.5);
  // A short, nearly level apron between the high bridge ramp and the
  // Waterfall fork. Both edges of the ramp land on the same contour.
  for(const [q,p] of blend){
    const x=x0+q%stride*cell,z=z0+Math.floor(q/stride)*cell,original=grid[q];
    let height=original+(p.y/p.mass-original)*p.w;
    if(x>=-280&&x<=-264&&z>=-80&&z<=-64){
      const blendToRamp=ease(-280,-275,x)*(1-ease(-272,-265,x))*
        ease(-79,-74,z)*(1-ease(-68,-63,z));
      height+=(27.42+.093*(x+273)-height)*blendToRamp;
    }
    if(Math.abs(height-original)<.0001)continue;
    previous.set(q,original);grid[q]=height;
  }
  return previous;
}
