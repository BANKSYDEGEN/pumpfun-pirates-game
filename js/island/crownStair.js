import { plantBox } from './courtGarden.js';
// The Crown Stair. The landing and each flight share a station measured
// in metres along the route. Coordinates in the plan are town local.
import * as THREE from 'three';

const clamp = v => Math.max(0, Math.min(1,v));
export function crownPlan(gate, join, base, hw) {
  const start = [gate.lx, gate.lz];
  // End the last rise clear of the existing castle parapet. All turning
  // happens on the level, never on tapered or overlapping steps.
  const top = [26.35, -200.6];
  const crest = Math.hypot(top[0]-start[0],top[1]-start[1]);
  const u = (top[0]-start[0])/crest, v = (top[1]-start[1])/crest;
  const toe=2.65, rest=1.38, count=20;
  const run=(crest-toe-2*rest)/3, rise=(join.y-base)/3;
  const flights=[0,1,2].map(i=>{
    const a=toe+i*(run+rest);
    return [a,a+run];
  });
  const yAt = s => base+rise*(clamp((s-toe)/run)+clamp((s-flights[1][0])/run)+clamp((s-flights[2][0])/run));
  // Follow the gap between the last Hill Street lot and the first
  // castle post, then take a quarter turn onto the fountain approach.
  const path=[start,top,[24.98,-202.2]];
  const radius=2.445;
  for(let i=0;i<=16;i++){
    const a=i*Math.PI/32;
    path.push([24.98-radius*(1-Math.cos(a)),join.lz+radius*(1-Math.sin(a))]);
  }
  // Trim the top fan against the existing apron and the house behind it.
  const east=-204.08-top[1], south=23.2-top[0];
  const edge=o=>crest+Math.min((east-u*o)/v,(south+v*o)/u);
  const hinge=east*u-south*v;
  path.push([join.lx,join.lz]);
  const ps=[0];
  for(let i=1;i<path.length;i++)ps.push(ps[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
  return {path,ps,length:ps.at(-1),flights,count,toe,crest,hw,yAt,base,edge,hinge};
}

// Keep both halves of the castle walk on one cut-limestone palette.
const flags=[0xcfc2a9,0xc6b89f,0xd2c6ac,0xcbbfa9,0xcebea3,0xc9bca3];
export const castleStone = i => flags[(i*17+Math.floor(i/3)*7)%flags.length];

// Clip the grout AND stone to the same rectangular panels. Seams are part
// of the surface, so oblique views never expose the supporting slab.
export function castlePaving(top,l,r,a,b,y,rows,columns,panels){
  const dx=(r-l)/rows,dz=(b-a)/columns,grout=.007,mortar=0x998973;
  function course(s,t,u,v,c) {
    for(const [x0,x1,z0,z1] of panels){
      const x=Math.max(x0,s),xEnd=Math.min(x1,t),z=Math.max(z0,u),zEnd=Math.min(z1,v);
      if(xEnd-x>.00001 && zEnd-z>.00001)top(x,xEnd,z,zEnd,y,c);
    }
  }
  for(let i=0;i<rows;i++){
    const s=l+dx*i,t=s+dx,p=s+(i?grout:0),q=t-(i<rows-1?grout:0);
    if(i)course(s-grout,p,a,b,mortar);
    for(let j=0;j<columns+i%2;j++){
      const z=a+(j-.5*(i%2))*dz;
      const u=Math.max(a,z),v=Math.min(b,z+dz);
      if(j)course(p,q,u-grout,u+grout,mortar);
      course(p,q,u+(j?grout:0),v-(v<b-.00001?grout:0),castleStone(i*11+j*7));
    }
  }
}

// A static vertex-colour stream per existing surface layer. Local axes are
// uphill, vertical and across. All shared joints use the same transform.
export function masonry(k, matrix, low=false) {
  const stone=11, gold=0xd4a355, ivory=0xf6e5bd;
  const batches=new Map(), palette=new Map();
  function tri(a,b,c,hex,mat=0){
    let g=batches.get(mat);
    if(!g){g={p:[],c:[]};batches.set(mat,g);}
    const color=palette.get(hex)||new THREE.Color(hex);
    palette.set(hex,color);
    g.p.push(...a,...b,...c);
    for(let i=0;i<3;i++)g.c.push(color.r,color.g,color.b);
  }
  function quad(a,b,c,d,hex,mat=0){
    tri(a,b,c,hex,mat);tri(a,c,d,hex,mat);
  }
  function flush(){
    for(const [mat,data] of batches){
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(data.p,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(data.c,3));
      g.computeVertexNormals();
      k.add(g,0xffffff,{mat,m:matrix,outline:false,keepPaint:true});
    }
  }
  function top(a,b,l,r,h,c,m=stone){
    quad([a,h,l],[a,h,r],[b,h,r],[b,h,l],c,m);
  }
  // Continuous chamfered coping, plinth and pier courses. No hidden boxes
  // under the risers or pairs of intersecting corners up the incline.
  function band(a,b,l,r,ya,yb,h,c,m=stone,caps=true,lid=true){
    const p=[a,ya,l],q=[a,ya,r],v=[b,yb,r],w=[b,yb,l];
    const A=[a,ya+h,l],B=[a,ya+h,r],C=[b,yb+h,r],D=[b,yb+h,l];
    if(lid)quad(A,B,C,D,c,m);
    quad(p,A,D,w,c,m);quad(q,v,C,B,c,m);
    if(caps){quad(p,q,B,A,c,m);quad(w,D,C,v,c,m);}
  }
  function rose(s,o,h,r){
    const p=(i,d)=>[s+Math.cos(i*Math.PI/16)*d,h,o+Math.sin(i*Math.PI/16)*d];
    const ring=(a,b,c)=>{
      const step=low || r<1 ? 2 : 1;
      for(let j=0;j<32;j+=step){
        const k=j+step;quad(p(j,a),p(k,a),p(k,b),p(j,b),c);
      }
    };
    ring(r*.91,r,gold);ring(r*.71,r*.755,ivory);
    for(let i=0;i<32;i+=4){
      const tip=p(i,r*(i%8?.68:.9)),center=[s,h,o];
      tri(center,p(i+2,.24*r),tip,ivory);
      tri(center,tip,p(i-2,.24*r),gold);
    }
  }
  function vines(s,o,y,sign,seed,localYaw=0){
    const m=matrix.clone().multiply(new THREE.Matrix4().makeTranslation(s,0,o))
      .multiply(new THREE.Matrix4().makeRotationY(localYaw));
    return plantBox(k,m,low,0,0,y,sign,seed);
  }
  return {tri,quad,flush,top,band,rose,vines};
}

export function buildCrownStair({k,T,H,addBox,addDeck,low=false},stair) {
  const {flights,crest,hw,toe,count,yAt}=stair;
  const path=stair.path.map(p=>T(...p)), xs=path.map(p=>p[0]), zs=path.map(p=>p[1]);
  const [x0,z0]=path[0], dx=(path[1][0]-x0)/crest, dz=(path[1][1]-z0)/crest;
  const yaw=Math.atan2(-dz,dx), at=(s,o)=>[x0+s*dx-o*dz,z0+s*dz+o*dx];
  const matrix=new THREE.Matrix4().makeRotationY(yaw).setPosition(x0,0,z0);
  const deck={id:'coli_castle',path,ps:stair.ps,hw,yAt,bb:[Math.min(...xs)-hw,Math.max(...xs)+hw,Math.min(...zs)-hw,Math.max(...zs)+hw]};
  addDeck?.(deck);
  // Stop the stone fan just inside the existing apron at x=-436. The
  // original plaza remains the only visible floor beyond this join.
  const {edge,hinge}=stair;
  const wing=edge(hinge)-crest;
  const [wx,wz]=at(crest+wing/2,0);
  addDeck?.({id:'coli_castle_turn',x:wx,z:wz,hw:wing/2,hl:hw,yaw,y:yAt(crest)});
  // Use the same rail height and lantern positions as the masonry below.
  const places=[toe-.04,flights[0][1]+.69,flights[1][1]+.69,crest-.32];
  const copingY=(x,z)=>{
    const s=(x-x0)*dx+(z-z0)*dz;
    for(const p of places)if(Math.abs(s-p)<.4)return yAt(p)+2.309;
    return yAt(s)+1.066;
  };
  for(const sign of [-1,1]){
    const start=toe-.46,end=crest+.05;
    const [x,z]=at((start+end)/2,sign*(hw+.295));
    addBox(x,z,end-start,.66,yaw,{walkTop:true,y0:-100,y1:yAt(crest)+2.31,copingY});
  }
  const art=masonry(k,matrix,low), {quad,tri,top,band,rose}=art;
  const stone=11, pale=0xe5d6b8, gold=0xd4a355, ivory=0xf6e5bd;
  const teal=0x154851, blue=0x183c48, iron=0x283a41;
  const swatch=castleStone;
  function landing(a,b,h,index){
    // The level breaks have staggered flags, a bordered blue inset and
    // a compass star facing the next flight.
    const rows=index?3:5, unit=(b-a)/rows, border=.905,grout=.007;
    for(let i=0;i<rows;i++)for(const side of [-1,1]){
      const cut=side*(i%2?1.48:1.96), l=side<0?-hw:border,r=side<0?-border:hw;
      const x=a+i*unit, u=x+(i?grout:0), v=x+unit-(i<rows-1?grout:0);
      if(i)top(x-grout,u,l,r,h,0x998973);
      top(u,v,l,cut-grout,h,swatch(index+i+3));
      top(u,v,cut-grout,cut+grout,h,0x998973);
      top(u,v,cut+grout,r,h,swatch(index+i+5));
    }
    // Brass and ivory inlays partition the runner, including on compact meshes.
    top(a,b,-.728,.728,h,teal,0);
    for(const side of [-1,1]){
      for(const [p,q,c] of [[.728,.752,ivory],[.752,.815,teal],[.815,.865,gold],[.865,border,blue]])
        top(a,b,side<0?-q:p,side<0?-p:q,h,c,0);
    }
    rose((a+b)/2,0,h+.009,Math.min(.64,(b-a)*.39));
  }
  landing(0,toe,stair.base+.017,0);
  for(let j=0;j<3;j++){
    const [a,b]=flights[j],d=(b-a)/count;
    if(j)landing(flights[j-1][1],a,yAt(a)+.006,j);
    let last=yAt(a)+(j ? .006 : .017);
    for(let i=0;i<count;i++){
      const s=a+i*d,t=a+(i+1)*d, y=yAt((s+t)/2),v=i+count*j;
      const lip=low?0:.027;
      const face=(l,r,c,m=stone)=>quad([s,last,l],[s,last,r],[s,y-.041,r],[s,y-.041,l],c,m);
      const warm=v%3?0xa89a80:0xb3a58c;
      face(-hw,-.905,warm);face(.905,hw,warm);face(-.905,.905,blue,0);
      quad([s,y-.041,-hw],[s,y-.041,hw],[s+lip,y,hw],[s+lip,y,-hw],pale,stone);
      // Stagger the long joints so the stone reads as individual flags.
      const cut=i%2?1.49:1.92;
      for(const side of [-1,1]){
        const l=side<0?-hw:.905, r=side<0?-.905:hw;
        if(low)top(s+lip,t,l,r,y,swatch(v+2));
        else {
          const m=side*cut;
          top(s+lip,t,l,m-.008,y,swatch(v+2));
          top(s+lip,t,m-.008,m+.008,y,0x998973);
          top(s+lip,t,m+.008,r,y,swatch(v+4));
        }
      }
      // Partition the flat top, including the brass fillets. No paint
      // layer shares a plane with the riser, even at long view distance.
      const tile=v%2?teal:blue;
      if(low) top(s+lip,t,-.905,.905,y,tile,0);
      else {
        for(const f of [-.865,.815])top(s+lip,t,f,f+.05,y,gold,0);
        top(s+lip,t,-.815,.815,y,tile,0);
        top(s+lip,t,-.905,-.865,y,tile,0);
        top(s+lip,t,.865,.905,y,tile,0);
      }
      if(v%4===1){
        const mid=(s+t+lip)*.5;
        quad([mid-.105,y+.01,0],[mid,y+.01,.129],[mid+.105,y+.01,0],[mid,y+.01,-.129],gold);
      }
      last=y;
    }
    quad([b,last,-hw],[b,last,hw],[b,yAt(b)+.006,hw],[b,yAt(b)+.006,-hw],pale,stone);
  }
  const yTop=yAt(crest)+.006;
  // Trapezoidal lookout, cut against the actual castle apron instead of
  // spanning the corner with a rectangular chord. The road forks here.
  const cuts=Array.from({length:9},(_,i)=>-hw+i*hw/4);
  cuts.push(hinge);
  cuts.sort((a,b)=>a-b);
  for(let row=0;row<cuts.length-1;row++){
    const a=cuts[row],b=cuts[row+1];
    const p=(o,u)=>[crest+(edge(o)-crest)*u,yTop,o];
    const n=Math.max(1,Math.round((edge((a+b)/2)-crest)/1.13));
    const left=p(a,1),right=p(b,1);
    quad(left,right,[right[0],yTop-3,b],[left[0],yTop-3,a],0x978670,stone);
    for(let j=0;j<n;j++)quad(p(a,j/n),p(b,j/n),p(b,(j+1)/n),p(a,(j+1)/n),swatch(row+j),stone);
  }
  for(const side of [-1,1]){
    const o=side*hw, l=side>0?crest:edge(o), r=side>0?edge(o):crest;
    quad([l,yTop-3,o],[r,yTop-3,o],[r,yTop,o],[l,yTop,o],0x988b75,stone);
  }
  // An inlaid compass at the fork. Both the design and the border are flush.
  const center=crest+1.48;
  for(let i=0;i<32;i++){
    const pt=k=>[center+Math.cos(k*Math.PI/16)*1.27,yTop+.006,-.39+Math.sin(k*Math.PI/16)*1.27];
    tri([center,yTop+.006,-.39],pt(i+1),pt(i),teal);
  }
  rose(center,-.39,yTop+.012,1.23);
  // Continuous retaining walls are cut deep enough to meet the real
  // hillside even where the terrain slopes away from the outside edge.
  const floor=(s,o)=>Math.min(yAt(s)-1.15,H(...at(s,o))-.48);
  for(const sign of [-1,1]){
    const off=sign*(hw+.297);
    const stops=[toe-.44,toe,...flights.flat().slice(1)];
    for(let j=1;j<stops.length;j++){
      const a=stops[j-1],b=stops[j], ya=yAt(a),yb=yAt(b);
      const n=Math.ceil((b-a)/1.3);
      const X=(w)=>off-w,Z=(w)=>off+w;
      const o=off+sign*.27;
      for(let i=0;i<n;i++){
        const s=a+(b-a)*i/n,t=a+(b-a)*(i+1)/n;
        const f=Math.min(floor(s,o),floor(t,o),floor((s+t)/2,o))-1.2;
        const p=[s,f,o],q=[t,f,o],r=[t,yAt(t)-.33,o],u=[s,yAt(s)-.33,o];
        if(sign<0)quad(p,u,r,q,0x716959,stone);
        else quad(p,q,r,u,0x716959,stone);
      }
      band(a,b,X(.27),Z(.27),ya-.33,yb-.33,.64,0x827767,stone,false,false);
      band(a,b,X(.31),Z(.31),ya+.16,yb+.16,.129,0xb1a08a,stone,false);
      band(a,b,X(.245),Z(.245),ya+.289,yb+.289,.51,j%2?0xa5967e:0xb0a289,stone,false,false);
      band(a,b,X(.3),Z(.3),ya+.798,yb+.798,.078,iron,0,false,false);
      band(a,b,X(.307),Z(.307),ya+.876,yb+.876,.032,gold,0,false,false);
      band(a,b,X(.345),Z(.345),ya+.908,yb+.908,.158,pale,stone,false);
      if(!low){
        for(let i=1;i<n;i++){
          const s=a+(b-a)*i/n;
          const mark=off-sign*.25, l=s-sign*.012, r=s+sign*.012;
          quad([l,yAt(l)+.289,mark],[l,yAt(l)+.789,mark],
            [r,yAt(r)+.789,mark],[r,yAt(r)+.289,mark],0x756955,stone);
        }
      }
    }
    for(const [i,s] of places.entries()){
      const y=yAt(s), flag=i===1||i===2;
      const block=(w,a,h,c,m=stone)=>band(s-w/2,s+w/2,off-w/2,off+w/2,y+a,y+a,h,c,m);
      block(.77,-.69,.98,0x867763); block(.79,.29,.112,0xd4c4a4);
      block(.668,.402,.82,0xb8aa8d); block(.712,1.222,.092,iron,0);
      block(.73,1.314,.039,gold,0);block(.8,1.353,.15,pale);
      marker(art,s,off,y+1.503,sign,flag,low);
    }
  }
  // The cut through the hill exposes two very steep banks. A low series
  // of planted retaining courses follows the local change in elevation.
  // All solids are outside the stair rails and end short of the fork.
  const bays=[
    [-1, 2.58, 5.86,15.52],[-1,5.86,11.26,17.73],[-1,11.26,17.04,18.79],
    [1,7.42,9.04,15.75],[1,9.04,13.17,17.97],[1,13.17,17.9,19.09],
  ];
  for(const [i,[side,a,b,h]] of bays.entries()){
    const inner=4.08,outer=5.26;
    const wall=(s,t,l,r,base,high,c,m=stone)=>
      band(s,t,side<0?-r:l,side<0?-l:r,base,base,high-base,c,m);
    const base=Math.min(yAt(a)-2.6,floor(a,side*inner),floor(b,side*inner));
    wall(a+.003,b-.003,inner+.095,outer,base,h-.31,0xa79982);
    wall(a,b-.004,inner+.04,outer,h-.31,h-.183,0x756956);
    wall(a,b,inner,inner+.35,h-.183,h,0xdecfb0);
    wall(a,b,inner+.35,outer,h-.183,h-.105,0x45502e,0);
    // Inset masonry courses and recessed buttress faces.
    if(!low){
      for(let row=0;row<7;row++){
        const y=h-.81-row*.52;
        if(y<yAt(a)-.42)break;
        const o=side*(inner+.084);
        const [l,r]=side>0?[a,b]:[b,a];
        quad([l,y,o],[l,y+.022,o],[r,y+.022,o],[r,y,o],0x847764,stone);
      }
      for(const s of [a+.25,b-.25]){
        wall(s-.205,s+.205,inner-.079,inner+.104,base,h-.375,0xbcac8e);
        wall(s-.235,s+.235,inner-.099,inner+.125,h-.375,h-.26,0xd9c9a8);
      }
    }
    const s=(a+b)/2;
    flowers(art,s+(i%2?.13:-.17),side*inner,h,side,low,37+i*11);
    // The first left bay meets the gate shoulder. Its base is buried
    // outside the opening. Upper courses still stop jumps from the bank.
    const [x,z]=at(s,side*(inner+outer)/2);
    addBox(x,z,b-a,outer-inner,yaw,{y0:base,y1:h+.02,walkTop:true});
  }
  art.flush();
  return deck;
}
// Pier-top ship lantern. Split the octagonal panes at the rib rather than
// layering dark strips on glass. The bright panes need no per-pier light.
export function marker(art, s, o, y, sign, flag, low) {
  const iron = 0x24343c, brass = 0xcd964b, gilt = 0xf2cb79;
  const at = (x, h, z) => [s + x, y + h, o + z];
  const corners = (r, h, z = 0, n = low ? 5 : 6) => Array.from({ length:n }, (_, i) => {
    const a = Math.PI * (2 * i + 1) / n;
    return at(r * Math.cos(a), h, z + r * Math.sin(a));
  });
  function course(a, b, c, panes = false) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      if (panes) {
        const edge = v => v[i].map((x, k) => x + .13 * (v[j][k] - x));
        const l = edge(a), u = edge(b);
        art.quad(a[i], b[i], u, l, iron);
        art.quad(l, u, b[j], a[j], i % 2 ? 0xffdc84 : c);
      } else art.quad(a[i], b[i], b[j], a[j], c);
    }
  }
  function point(base, tip, c) {
    for (let i = 0; i < base.length; i++)
      art.tri(base[i], tip, base[(i + 1) % base.length], c);
  }
  const foot = corners(.235, 0), sill = corners(.164, .162), eaves = corners(.219, .575);
  const lip = corners(.257, .629), crown = corners(.069, .762);
  if (low) course(foot, sill, iron);
  else {
    const shoe = corners(.209, .055), collar = corners(.15, .092);
    course(foot, shoe, iron);
    course(shoe, collar, brass);
    course(collar, sill, iron);
  }
  course(sill, eaves, 0xffedb1, true);
  course(eaves, lip, brass);
  course(lip, crown, iron);
  if (low) point(crown, at(0, .948, 0), gilt);
  else {
    const cap = corners(.081, .806);
    course(crown, cap, brass);
    point(cap, at(0, .948, 0), gilt);
  }
  if (!flag) return;
  const post = sign * .303, head = corners(.055, 3.004, post, 4);
  course(corners(.073, 0, post, 4), head, iron);
  point(head, at(0, 3.16, post), gilt);
  // Square brass yard socketed in the staff, with a closed outer end.
  const end = z => [[-.028, 2.948], [.028, 2.948], [.028, 3.004], [-.028, 3.004]]
    .map(([x,h]) => at(x,h,sign*z));
  const p = end(.303), q = end(1.282);
  for (let i = 0; i < 4; i++) {
    const j = (i + sign + 4) % 4;
    art.quad(p[i], p[j], q[j], q[i], brass);
  }
  art.quad(q[0], q[2 - sign], q[2], q[2 + sign], gilt);

  // The yard holds the mark flat so the fine cutouts never disappear
  // behind a fold. Trim and swallowtail share the same inclined plane.
  const crease = u => 1 - Math.abs(2 * u - 1);
  const fabric = (u, h, d = 0) => at(sign * .093 * u + d, h, post + sign * .931 * u);
  const cols = low ? [0, .5, 1] : [0, .044, .5, .956, 1];
  const levels = u => {
    const a = .884 + .517 * crease(u), b = 2.972 - .058 * crease(u);
    return low ? [a, b] : [a, a + .069, b - .055, b];
  };
  for (let i = 1; i < cols.length; i++) {
    const l = cols[i - 1], r = cols[i], a = levels(l), b = levels(r);
    for (let j = 1; j < a.length; j++) {
      const trim = !low && (j !== 2 || i === 1 || i === cols.length - 1);
      const c = trim ? gilt : r <= .5 ? 0x0c4951 : 0x17636a;
      const A = fabric(l, a[j-1]), B = fabric(l, a[j]), C = fabric(r, b[j]), D = fabric(r, b[j-1]);
      art.quad(A,B,C,D,c);
      art.quad(D,C,B,A,c);
    }
  }
  for (const face of [-1,1]) {
    pirateSkull(art,(u,v)=>fabric(.5 - face*sign*u*.79, 2.16+v*.736, face*.012));
  }
}

// Alpha contours of assets/skull_transparent.png (792 × 798), simplified
// for sub-metre brasswork. Keep both eye openings and the stitched jaw.
// Cache the triangulation for all three stairs and the gatehouse.
const mark = [
  [[170,0],[223,8],[227,76],[262,99],[513,99],[610,138],[675,104],[686,36],[750,31],[790,125],[671,176],[635,157],[684,204],[703,300],[703,388],[656,476],[719,558],[759,561],[750,631],[661,655],[665,572],[616,512],[544,578],[518,741],[490,793],[293,798],[269,593],[211,509],[134,571],[124,655],[91,643],[64,587],[12,589],[0,543],[16,511],[109,516],[157,476],[96,408],[72,260],[115,186],[183,125],[94,64],[110,38],[164,38]],
  [[455,244],[427,275],[427,338],[474,380],[541,380],[576,328],[572,278],[529,251]],
  [[219,249],[206,274],[218,366],[248,397],[304,396],[340,355],[338,287],[283,249]],
  [[350,608],[350,680],[321,680],[308,618],[316,680],[299,684],[316,685],[319,720],[321,685],[351,687],[356,727],[356,685],[410,687],[419,744],[415,687],[459,689],[471,738],[472,693],[495,690],[472,684],[469,622],[467,685],[415,682],[413,615],[409,682],[355,680]]
];
let crest;
export function pirateSkull(art,point,color=0xfff7dd) {
  if (!crest) {
    const rings=mark.map(r=>r.map(([x,y])=>new THREE.Vector2((x-396)/798,(399-y)/798)));
    const triangles=THREE.ShapeUtils.triangulateShape(rings[0],rings.slice(1));
    crest={vertices:rings.flat(),triangles};
  }
  const p=crest.vertices.map(v=>point(v.x,v.y));
  for (const [a,b,c] of crest.triangles) art.tri(p[a],p[b],p[c],color);
}

// Bougainvillea rooted behind the coping. Mirrored winding keeps both
// cascades facing the steps. The seed only changes this particular bush.
export function flowers(art, s, o, y, sign, low, seed) {
  if(art.vines?.(s,o,y,sign,seed))return;
  let state = (seed * 65537 | 0) ^ 0x62a7c5;
  const rnd = () => ((state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 4294967296);
  const p = (x, h, d) => [s + x, y + h, o + sign * d];
  const face = (a, b, c, color) => sign > 0 ? art.tri(a,b,c,color) : art.tri(a,c,b,color);
  const leaves = [0x70983d, 0x4b8338, 0x8baa49, 0x5a8a32, 0x28593c, 0x143f36];
  const pink = [0xff879b, 0xf94488, 0xff6999, 0xe92471, 0xb21458, 0x9d1852];
  const mirror = rnd() < .5 ? -1 : 1, scale = .88 + rnd() * .12;
  // Four uneven outer points surround the high and low knots of each spray.
  function spray(x, h, d, w, height, depth, colors, root = false) {
    const top = p(x + w * .18, h + height, d + depth * .19);
    const bottom = root ? p(x, -.115, .45) : p(x - w * .14, h - height * .8, d);
    const rim = [p(x-w, h-height*.23, d), p(x, h, d+depth),
                 p(x+w, h+height*.14, d), p(x, h-height*.19, d-depth)];
    for (let i = 0; i < 4; i++) {
      const a = rim[i], b = rim[(i+1)%4];
      face(top,a,b,colors[i]);
      face(bottom,b,a,colors[4 + (i & 1)]);
    }
    // Small, folded papery bracts attached at the forward knot.
    if (!low && !root) {
      const petal = (u,v,z) => p(x + u*w, h + v*height, d-depth-z);
      const l = petal(-.95,.56,.008), r = petal(.77,.29,.016);
      const a = petal(-.13,1.08,.021), b = petal(.24,-.89,.014);
      face(rim[3],l,a,0xff76a5); face(rim[3],a,r,0xffadc7);
      face(rim[3],r,b,0xe83c84); face(rim[3],b,l,0xda226c);
    }
  }
  for (const m of (low ? [-1,1] : [-1,0,1])) {
    const x = (low ? .275 : .396) * m * scale;
    const h = .086 + .075 * rnd();
    spray(x, h, .173, (low ? .48 : .35)*scale, .15+.068*rnd(), .317, leaves, true);
    spray(x-.045, h+.117, -.017, low ? .241 : .195, .118+.036*rnd(), .152, pink);
  }
  // Each vine fans out at the lip and tapers to a different length.
  for (let i = 0; i < (low ? 2 : 3); i++) {
    const start = (low ? [-.255,.278] : [-.356,.021,.421])[i] * scale * mirror;
    const drop = [.91,.49,.69][i] + rnd() * .2;
    const n = low ? 2 : [4,3,3][i];
    let left, mid, right;
    for (let j = 0; j <= n; j++) {
      const t = j/n, x = start + mirror * (.114*t + .052*Math.sin(i+j*1.8));
      const h = .097 - (drop + .097) * t;
      const r = (low ? .274 : .191) * (1 - .965*t);
      const a = p(x-r,h,-.024), b = p(x,h+.014,-.094), c = p(x+r,h,-.024);
      if (j) {
        if (low) {
          face(left,right,c,leaves[1]); face(left,c,a,leaves[4]);
        } else {
          face(left,mid,b,leaves[4]); face(left,b,a,leaves[1]);
          face(mid,right,c,leaves[5]); face(mid,c,b,leaves[4]);
          // Alternating leaf tips break up the silhouette from either approach.
          for (const f of [-1,1]) {
            const tip = p(x + f*(r+.073+.082*rnd()), h+.037-.113*rnd(), -.14-.074*rnd());
            if (f > 0) face(mid,tip,b,leaves[(j+i)%3]);
            else face(mid,b,tip,leaves[(j+2*i+1)%4]);
          }
        }
        if ((j === 1 && (!low || i === 0)) || (!low && j === 3 && i === 0))
          spray(x+.024*mirror,h+.075,-.097,.155*(1-.26*t),.124,.119,pink);
      }
      left = a; mid = b; right = c;
    }
  }
}
