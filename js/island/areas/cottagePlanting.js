import * as THREE from 'three';

const green = [0x284934, 0x43643d, 0x527c43, 0x79934a], gold = 0xf9bf54;
const turn = 2.39996323; // golden angle between new leaves

// Per-finish batches. Separate vertices on the underside keep the two sets
// of normals from cancelling out, even with the usual front-face culling.
function garden(emit, seed) {
  const leaves = new Map(), flowers = new Map();
  let n = (seed + 1) * 1217;
  function rand() {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  }
  function face(batch, tone, a, b, c) {
    if (!batch.has(tone)) batch.set(tone, []);
    batch.get(tone).push(...a,...b,...c,...c,...b,...a);
  }
  function blade(base, yaw, reach, rise, width, arch, tone, folded, bloom = false) {
    const [x,y,z] = base, u = Math.cos(yaw), v = Math.sin(yaw);
    const p = (r,h,w) => [x+u*r-v*w, y+h, z+v*r+u*w];
    const mid = rise*.62+arch, s = reach*.57, skew = rand()*.4-.2;
    const a = p(s,mid+width*skew,-width), b = p(s,mid-width*skew,width);
    const tip = p(reach,rise,skew*width*2), batch = bloom ? flowers : leaves;
    if (folded) {
      const rib = p(s,mid+width*.46,0);
      face(batch,tone,base,a,rib); face(batch,tone,base,rib,b);
      face(batch,tone,rib,a,tip); face(batch,tone,rib,tip,b);
    } else {
      face(batch,tone,base,a,b); face(batch,tone,b,a,tip);
    }
  }
  function stem(x,y,z,h,r) {
    emit(new THREE.CylinderGeometry(r*.7,r,h,3,1,true).translate(x,y+h/2,z),green[1],'leaf');
  }
  function finish() {
    for (const [batch, kind] of [[leaves,'leaf'], [flowers,'flower']]) {
      for (const [color, points] of batch) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        geo.computeVertexNormals();
        emit(geo,color,kind);
      }
    }
  }
  return {rand,blade,stem,finish,face:(tone,a,b,c)=>face(flowers,tone,a,b,c)};
}

// A turned foot, slip band, rolled lip and soil. The foot beds into the slope.
function crock(emit, near, seed) {
  if(near){
    const n=12,glaze=[0x97412f,0x246765,0x274e66,0x97501f,0x6f803f][Math.abs(seed)%5|0];
    const profile=[[.205,-.14],[.21,.043,0x83412d],[.181,.071,0xbb6a48],[.242,.139,0x903926],
      [.311,.276,0xb7613b],[.322,.336,0xbc7549],[.318,.35,0xe3b16e],
      [.288,.413,glaze],[.278,.43,0xebc78c],[.282,.463,0x813927],
      [.319,.474,0x894332],[.337,.512,0xc27343],[.337,.53,0xd08457]];
    for(let i=1;i<profile.length;i++){
      const [bottom,y0]=profile[i-1],[top,y1,tint]=profile[i];
      emit(new THREE.CylinderGeometry(top,bottom,y1-y0,n,1,true).translate(0,(y0+y1)*.5,0),tint,i===7?'glaze':'tile');
    }
    emit(new THREE.RingGeometry(.248,.337,n).rotateX(-Math.PI/2).translate(0,.53,0),0xd78c55,'tile');
    emit(new THREE.CylinderGeometry(.248,.239,.048,n,1,true).translate(0,.506,0).scale(-1,1,1),0x663320,'tile');
    emit(new THREE.CircleGeometry(.243,n).rotateX(-Math.PI/2).translate(0,.486,0),0x392820,'stone');
    return;
  }
  const n = near ? 10 : 6;
  const profile = near
    ? [[.21,-.14],[.22,.05,0x98482d],[.194,.073,0xcb774b],[.304,.39,0xb65c38],
       [.31,.421,0xe5b778],[.316,.45,0x823e2c],[.342,.46,0x904228],[.337,.53,0xce7141]]
    : [[.2,-.14],[.306,.44,0xb65c38],[.342,.46,0x904228],[.337,.53,0xce7141]];
  for (let i=1;i<profile.length;i++) {
    const [bottom,y0] = profile[i-1], [top,y1,tint] = profile[i];
    emit(new THREE.CylinderGeometry(top,bottom,y1-y0,n,1,true).translate(0,(y0+y1)/2,0),tint,'tile');
  }
  emit(new THREE.RingGeometry(.289,.337,n).rotateX(-Math.PI/2).translate(0,.53,0),0xd78c55,'tile');
  emit(new THREE.CircleGeometry(.289,n).rotateX(-Math.PI/2).translate(0,.53,0),0x422f21,'stone');
}

export function addPlanter(emit,tier,style,seed=0) {
  const near = tier==='near', {rand,blade,stem,finish} = garden(emit,seed);
  const angle = rand()*Math.PI*2, count = near ? 13 : 7;
  crock(emit,near,seed);
  for (let i=0;i<count;i++) {
    const t = i/(count-1), yaw = angle+turn*i;
    const base = [.061*Math.cos(yaw),near?.482:.513,.061*Math.sin(yaw)];
    blade(base,yaw,.54-.34*t+rand()*.04,.02+.74*t+rand()*.09,
      .115-.04*t+rand()*.038,.265-.18*t,green[(i+Math.floor(t*2))%4],near && i%2===0);
  }
  // Heliconia spike. Alternate warm and cool sides of the flower head.
  stem(0,.51,0,.82,.023);
  const bracts = near ? 5 : 4;
  for (let i=0;i<bracts;i++) {
    const t = i/(bracts-1);
    blade([0,.98+.342*t,0],angle+Math.PI*i+.17*i,.216-.136*t,.177-.027*t,
      .079-.041*t,-.033,i===bracts-1 ? gold : style.flower,near,true);
  }
  finish();
}

export function addBorder(emit,tier,style,seed=0) {
  const near = tier==='near', {rand,blade,stem,finish,face} = garden(emit,seed);
  for (let k=0;k<4;k++) {
    const x = (k-1.5)*.4+(rand()-.5)*.065, z = (k%2 ? -.07 : .07);
    const yaw = rand()*Math.PI*2, count = near ? 6 : 3;
    for (let i=0;i<count;i++) {
      const t = i/(count-1);
      blade([x,-.065,z],yaw+i*turn,.37-.22*t,.13+.31*t+rand()*.055,
        .127-.03*t,.152-.07*t,green[(k+i)%4],near && i%2===0);
    }
    const y = .42+rand()*.125, hub = [x,y,z];
    stem(x,-.06,z,y+.06,.012);
    const petals = 4;
    for (let p=0;p<petals;p++) {
      const a = yaw+2*Math.PI*p/petals, u = Math.cos(a), v = Math.sin(a);
      if (near) blade(hub,a,.133,.028+rand()*.062,.06,-.014,style.flower,false,true);
      else face(style.flower,hub,[x+.13*u-.074*v,y+.045,z+.13*v+.074*u],
        [x+.13*u+.074*v,y+.045,z+.13*v-.074*u]);
    }
    if (near) face(gold,[x-.026,y+.016,z-.02],[x,y+.034,z+.031],[x+.026,y+.016,z-.02]);
  }
  finish();
}

// Short bends, tapered stems and open notches between the leaflet groups.
// The trunks are the only new obstacles, placed outside all routes.
export const palms=[
  [-393.7,-144.2,7.35,1.96],[-379,-111.4,8.62,1.52],
  [-360.3,-123.3,9.7,3.62],[-363.8,-151.7,7.45,.43],
  [-352.2,-146.9,9.65,4.33],[-396.3,-107.9,6.16,2.1]
];
export function palm(e,tier,h,seed){
  const far=tier==='far',near=tier==='near';
  const tones=[0x426635,0x5c7837,0x314d2a,0x809143,0x4b6a35];
  const pieces=new Map();
  function tri(col,a,b,c,double=true){
    if(!pieces.has(col))pieces.set(col,[]);
    const p=pieces.get(col);p.push(...a,...b,...c);if(double)p.push(...c,...b,...a);
  }
  const sides=far?3:near?6:5, rings=far?1:near?7:4;
  const bow=h*.112;
  function trunk(i,j){
    const t=i/rings,r=.144+.055*(1-t)+.099*(i===0),a=Math.PI*2*j/sides;
    return [bow*t*t+r*Math.sin(a),(h+.44)*t-.44,r*Math.cos(a)];
  }
  for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){
    const a=trunk(i,j),b=trunk(i,j+1),c=trunk(i+1,j+1),d=trunk(i+1,j);
    const col=[0x6d5241,0x624534,0x85604b][i%3];
    tri(col,a,b,c,false);tri(col,c,d,a,false);
  }
  const count=far?5:near?10:6,steps=near?5:3;
  for(let i=0;i<count;i++){
    const a=i*turn+seed,dx=Math.sin(a),dz=Math.cos(a);
    const reach=(2.99+.54*Math.sin(a*4.178))*Math.min(1,h/7.8);
    const lift=.75+(i%4)*.59;
    function point(t,width){
      const y=lift*t*(2-t)-t*t*1.97;
      const u=reach*t+.16*Math.sin(t*3);
      return [bow+dx*u+dz*width,h+y-Math.abs(width)*.72,dz*u-dx*width];
    }
    const color=tones[(i+seed)%tones.length];
    if(far){tri(color,point(-.04,0),point(.6,.75),point(1,0));continue;}
    for(let j=0;j<steps;j++){
      const a=j/steps,b=(j+1)/steps;
      for(const side of [-1,1]){
        const width=(.109+.356*Math.sin((a+b)*1.54))*side;
        const p=point(a,0), q=point(b,0);
        const r=point(Math.min(1.025,a+.136),width),s=point(Math.min(1.03,b+.092),width*.96);
        const shade=(i+j*3)%5===0?tones[(i+seed+1)%5]:color;
        tri(shade,p,r,s);tri(shade,p,s,q);
      }
    }
  }
  for(const [c,p] of pieces){
    const g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.computeVertexNormals();e(g,c,tones.includes(c)?'leaf':'wood');
  }
}
