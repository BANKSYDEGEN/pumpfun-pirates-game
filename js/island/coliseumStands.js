// A station is distance along the existing superellipse, increasing from
// the west wall towards the castle. Offset grows inward, towards the sand.
// Keep the 4 gate mouths vacant and the 8 reserved groups on the third row.
import * as THREE from 'three';
import { M } from './kit.js';
import { t2w } from './coast.js';

export const STAND_BANKS = [
  { start: 296.4, end: 354, stairs: [299, 321, 338, 351], boxes: [[302, 308], [323, 328]] },
  { start: 57, end: 166, stairs: [63, 90, 111, 128, 144, 162], boxes: [[69, 77], [96, 104], [155.8, 160]] },
  { start: 177, end: 211, stairs: [182, 199, 209], boxes: [[201.5, 206.5]] },
  { start: 229, end: 282.6, stairs: [232, 259, 280], boxes: [[237, 245]] },
];
const FRONT = 6.16, REAR = 2.8, TOP = 2.30, BACK = .8, APRON = .05;
const ROW = (FRONT - REAR) / 3, RISE = [.595, 1.185, 1.78];
const STAIR_HALF = 1.52, STEPS = 12, PLANK = .095;
const ASHLAR = 11, CUT = 3, TIMBER = 2, TRIM = 0;
const BRASS = 0xd2a65b, IRON = 0x453e36, OAK = 0x804c2d;
const stone = [0xc6b8a1, 0xcfbfa6, 0xbfb09a, 0xd2c4ab];
const boards = [0xac7347, 0x965734, 0xac673e, 0x985e3a, 0xa36440];

export function buildStands(o, { FOOT, contourAt, COLISEUM_CREW_SEATS, CREW_BLOCKS }) {
  const { k, W, box, addBox, addDeck } = o;
  const y = FOOT.y;
  const pt = (s, d) => {
    const p = contourAt(s, d);
    return t2w(p.lx, p.lz);
  };
  const frame = (s, d, h) => {
    const [x,z] = pt(s, d), [ax,az] = pt(s, d + 1);
    return M(x, y + h, z, Math.atan2(ax - x, az - z));
  };
  const solid = (g,c,m,f) => W(k,g,c,m,f,false);
  const block = (s,d,h,w,l,b,c,m) => solid(box(w,l,b),c,m,frame(s,d,h));

  // Sections share the exact corner coordinates of their neighbours,
  // including the tight turn at the short ends of the bowl. No overlapping
  // rectangular slabs or wedges of daylight between pieces.
  function band(a,b,lo,hi,bottom,top,color,mat,cap=true) {
    const n = Math.max(1, Math.ceil((b-a)/1.05)), v = [];
    const quad = (p,q,r,t) => v.push(...p,...q,...r,...p,...r,...t);
    const edge = s => {
      const [x,z] = pt(s,lo), [u,w] = pt(s,hi);
      return [[x,y+top,z],[u,y+top,w],[u,y+bottom,w],[x,y+bottom,z]];
    };
    let prev=edge(a);
    for (let i=1;i<=n;i++) {
      const next = edge(a+(b-a)*i/n);
      quad(prev[0],prev[1],next[1],next[0]); // up
      quad(prev[2],next[2],next[1],prev[1]); // towards sand
      if (cap) {
        if (i===1) quad(prev[0],prev[3],prev[2],prev[1]);
        if (i===n) quad(next[0],next[1],next[2],next[3]);
      }
      prev=next;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
    g.computeVertexNormals();
    solid(g,color,mat,M());
  }
  function rail(a,b,d,h) {
    const n = Math.ceil((b-a)/2.1);
    for (let i=0;i<=n;i++) {
      const s = a+(b-a)*i/n;
      block(s,d,h+.44,.12,.92,.12,IRON,TRIM);
      block(s,d,h+.88,.16,.10,.16,BRASS,TRIM);
      if (!i) continue;
      const [x,z] = pt(a+(b-a)*(i-1)/n,d), [u,w] = pt(s,d);
      const yaw = Math.atan2(z-w,u-x), length = Math.hypot(u-x,w-z);
      for (const [hh,t,c,m] of [[.84,.11,OAK,TIMBER],[.39,.055,IRON,TRIM]])
        solid(box(length,t,t),c,m,M((x+u)/2,y+h+hh,(z+w)/2,yaw));
      addBox((x+u)/2,(z+w)/2,length,.12,yaw);
    }
  }
  function viewing(a,b,bankNo) {
    // Open directly onto the back walk. A low ship's rail supports the
    // player's eye line, with a crest visible from the arena.
    const edge = 4.68;
    band(a,b,edge,FRONT,0,RISE[0]-PLANK,stone[bankNo],ASHLAR);
    band(a,b,edge,FRONT+.015,RISE[0]-PLANK,RISE[0],OAK,TIMBER);
    band(a,b,BACK,edge,.01,TOP-.16,0x968370,ASHLAR);
    band(a,b,BACK,edge+.045,TOP-.16,TOP,0xdac9a8,CUT);
    band(a,b,edge-.12,edge+.04,1.06,1.18,OAK,TIMBER);
    const cloth=bankNo%2?0x145d54:0x8b2424;
    // Framed panels under the reserved rail. Leave the top clear for walking.
    band(a+.19,b-.19,edge+.012,edge+.072,1.21,2.11,cloth,TIMBER);
    for(const h of [1.235,2.067])
      band(a+.18,b-.18,edge+.044,edge+.098,h,h+.039,BRASS,TRIM);
    for(const sign of [-1,1]){
      const s=(a+b)/2+sign*(b-a)*.289;
      solid(new THREE.PlaneGeometry(.323,.323),BRASS,TRIM,frame(s,edge+.102,1.675).multiply(M(0,0,0,0,0,Math.PI/4)));
      solid(new THREE.PlaneGeometry(.224,.224),OAK,TRIM,frame(s,edge+.12,1.675).multiply(M(0,0,0,0,0,Math.PI/4)));
    }
    for(const s of [a+.13,b-.13]){
      block(s,edge,1.57,.20,1.28,.15,OAK,TIMBER);
      block(s,edge,2.08,.23,.095,.18,BRASS,TRIM);
      block(s,3.74,TOP+.42,.09,.09,1.82,OAK,TIMBER);
      block(s,2.88,TOP+.25,.10,.50,.10,IRON,TRIM);
      block(s,2.88,TOP+.50,.14,.07,.14,BRASS,TRIM);
      const f = frame(s,3.74,0), e=f.elements;
      addBox(e[12],e[14],.09,1.82,Math.atan2(e[8],e[10]));
    }
    rail(a+.13,b-.13,edge-.05,TOP);
    o.flag?.(frame((a+b)*.5,edge+.14,1.79),1.28,1.37,bankNo%2?'green':'red');
  }
  function aisle(a,b) {
    band(a,b,BACK,REAR,0,TOP,0xc7bba4,CUT);
    const depth = (FRONT-REAR)/STEPS;
    for(let i=0;i<STEPS;i++){
      const hi=FRONT-depth*i, h=APRON+(TOP-APRON)*(i+1)/STEPS;
      band(a,b,hi-depth,hi,0,h,stone[(i+1)%4],CUT);
      if(!o.low&&i%3===0)for(const d of [a+.14,b-.216]){
        band(d,d+.076,hi-depth+.012,hi-.066,h-.024,h+.009,IRON,TRIM,false);
      }
      if (!o.low || i%4===0)
        band(a,b,hi-.056,hi+.009,h-.045,h+.003,i%4===0?BRASS:0xe6dbbc,TRIM,false);
    }
  }
  function benches(a,b) {
    const n=Math.ceil((b-a)/3.75);
    band(a,b,BACK,REAR,0,TOP-.13,0xa99680,ASHLAR);
    band(a,b,BACK,REAR+.006,TOP-.13,TOP,0xd3c5aa,CUT);
    for(let i=0;i<3;i++){
      const hi=FRONT-i*ROW, lo=hi-ROW, h=RISE[i];
      band(a,b,lo,hi,0,h-PLANK,stone[(i+n)%4],ASHLAR);
      band(a,b,hi-.054,hi+.033,h-.144,h-.082,0x673a26,TIMBER);
      if(!o.low)band(a,b,hi+.015,hi+.043,h-.125,h-.094,BRASS,TRIM,false);
      for(let j=0;j<n;j++) {
        const l=a+(b-a)*j/n, r=a+(b-a)*(j+1)/n;
        const tint=boards[(j+2*i+n)%boards.length];
        band(l+.012,r-.012,lo+(o.low?0:.27),hi+.015,h-PLANK-.003,h,tint,TIMBER);
        if (!o.low) {
          band(l+.012,r-.012,lo,lo+.25,h-PLANK,h,0x825132,TIMBER);
          block(l+.14,hi+.018,h-.14,.068,.23,.035,IRON,TRIM);
          block(l+.14,hi+.051,h-.171,.052,.052,.022,BRASS,TRIM);
        }
      }
    }
  }

  // Reuse the engine's grid of path decks. Each spans at most 10 m of wall;
  // the signed lateral offset gives the row or interpolated stair height.
  // The extra segment on each side covers joins between curved chunks.
  function register(bank) {
    const center=(BACK+FRONT)*.5, hw=(FRONT-BACK)*.5;
    const n=Math.ceil((bank.end-bank.start)/.56), ds=(bank.end-bank.start)/n;
    const path=[], ps=[0];
    for(let i=0;i<=n;i++){
      const v=pt(bank.start+i*ds,center);
      if(i) ps.push(ps[i-1]+Math.hypot(v[0]-path[i-1][0],v[1]-path[i-1][1]));
      path.push(v);
    }
    for(let i=0;i<n;i+=16){
      const j=Math.min(n,i+17), p=path.slice(i,j+1), arc=ps.slice(i,j+1).map(v=>v-ps[i]);
      const xs=p.map(v=>v[0]), zs=p.map(v=>v[1]);
      const stairs=bank.stairs.filter(t=>t>=bank.start+i*ds-2&&t<=bank.start+j*ds+2);
      const boxes=bank.boxes.filter(([a,b])=>a<=bank.start+j*ds&&b>=bank.start+i*ds);
      function height(dist,offset) {
        const d=center-offset;
        if(d<=REAR) return y+TOP;
        let idx=1;
        while(idx<arc.length-1&&dist>arc[idx])idx++;
        const s=bank.start+ds*(i+idx-1+(dist-arc[idx-1])/(arc[idx]-arc[idx-1]));
        for(const t of stairs) if(Math.abs(s-t)<STAIR_HALF)
          return y+APRON+(TOP-APRON)*(FRONT-d)/(FRONT-REAR);
        for(const [a,b] of boxes) if(s>=a&&s<=b) return y+(d<=4.68?TOP:RISE[0]);
        return y+RISE[Math.min(2,Math.max(0,Math.floor((FRONT-d)/ROW)))];
      }
      addDeck?.({id:'coli_stand_'+bank.start+'_'+i,path:p,ps:arc,hw,yAtO:height,yAt:s=>height(s,0),
        bb:[Math.min(...xs)-hw,Math.max(...xs)+hw,Math.min(...zs)-hw,Math.max(...zs)+hw]});
    }
  }

  for(const [index,bank] of STAND_BANKS.entries()){
    register(bank);
    const cuts=bank.stairs.map(s=>[s-STAIR_HALF,s+STAIR_HALF,aisle]);
    for(const [a,b] of bank.boxes) cuts.push([a,b,viewing]);
    let from=bank.start;
    for(const s of [bank.start+.075,bank.end-.075]){
      // Rail across the exposed end of the upper walk at the gate.
      const m=frame(s,1.925,0).elements;
      block(s,1.925,TOP+.78,.13,.11,1.94,OAK,TIMBER);
      block(s,1.925,TOP+.42,.07,.06,1.94,IRON,TRIM);
      block(s,2.78,TOP+.42,.12,.84,.12,IRON,TRIM);
      block(s,2.78,TOP+.85,.15,.08,.15,BRASS,TRIM);
      addBox(m[12],m[14],.13,1.94,Math.atan2(m[8],m[10]));
    }
    for(const [a,b,build] of cuts.sort((a,b)=>a[0]-b[0])){
      if(a>from) benches(from,a);
      build(a,b,index);
      from=b;
    }
    if(bank.end>from) benches(from,bank.end);
  }

  // Keep all twenty-four assigned actors at their original transforms.
  // The third plank reaches the exact seat height. Back rails, caps and
  // individually fitted fronts identify the reserved blocks to walkers.
  for(const [slot,{s}] of CREW_BLOCKS.entries()) {
    const paint=slot%2?0x267064:0x96362c;
    const row=COLISEUM_CREW_SEATS.slice(slot*3,slot*3+3);
    const h=row[1].y-y;
    block(s,3.04,h+.18,3.69,.34,.11,paint,TIMBER);
    block(s,3.04,h+.37,3.73,.055,.14,BRASS,TRIM);
    for(const off of [-1.84,1.84]){
      block(s+off,3.34,h+.10,.10,.23,.60,OAK,TIMBER);
      block(s+off,3.34,h+.225,.11,.045,.64,BRASS,TRIM);
    }
    for(const seat of row){
      const t=s+(seat.crew-1)*1.26;
      block(t,3.994,h-.315,1.11,.302,.056,paint,TIMBER);
      if (seat.crew !== 1) {
        const coin=frame(t,4.041,h-.315);
        coin.multiply(M(0,0,0,0,0,Math.PI/4));
        solid(box(.115,.115,.025),BRASS,TRIM,coin);
        continue;
      }
      // Cast brass bay numbers keep the original I through VIII assignments.
      const digits=['I','II','III','IV','V','VI','VII','VIII'][slot];
      for(let i=0;i<digits.length;i++){
        const dx=.17*(i-(digits.length-1)*.5);
        for(const direction of digits[i]==='V'?[-1,1]:[0]) {
          const letter=frame(t,4.041,h-.315);
          letter.multiply(M(dx+direction*.03,0,0,0,0,-direction*.285));
          solid(box(.035,.215,.024),0xffdc91,TRIM,letter);
        }
      }
    }
    const m=frame(s,3.38,0).elements;
    addBox(m[12],m[14],3.70,.72,Math.atan2(m[8],m[10]));
  }
}
