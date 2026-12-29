// Build into the ship's existing material batches. The captain's stairways are
// recessed into the quarterdeck, keeping the gun row and broadside clear.
import * as THREE from 'three';
import { buildQuarters } from './captainQuarters.js';

export function buildCaptainDeck(parts, K, route, { body, shadows, lite, art, wallAt, deckY, holdWidth, holdShell }) {
  const { lower, upper, sternZ, door, helm } = route;
  const plank = K.cabin, oak = K.mast, brass = K.gold, lamp = K.winArt || K.window;
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const box = (mat, x, y, z, w, h, d) => parts.add(mat, unit, [x, y, z], [0, 0, 0], [w, h, d]);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, lite ? 5 : 8);
  function rail(mat, a, b, r) {
    const diff = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const l = diff.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    parts.add(mat, cylinder, a.map((v,i) => (v + b[i]) / 2), [e.x, e.y, e.z], [r,l,r]);
  }
  function post(x,y,z) {
    box(oak, x,y+0.43,z, 0.086,0.86,0.086);
    box(brass, x,y+0.86,z, 0.14,0.08,0.14);
    if (!lite) box(brass, x,y+0.12,z, 0.105,0.055,0.105);
  }
  function steps(f, side) {
    const x = f.x * side;
    const { count, tread, riser, width, fromZ, toZ } = f;
    // Lower treads are cut to the curve of the bulwark. The top, riser
    // and nosing share the same station widths, with a grain running across
    // the vessel rather than a stretched UV on the outer wing.
    function board(mat,y,z,h,d) {
      if (!f.stairBounds) { box(mat,x,y,z,width,h,d); return; }
      const g=unit.clone(), pos=g.attributes.position, uv=g.attributes.uv;
      for(let j=0;j<pos.count;j++) {
        const zz=z+pos.getZ(j)*d;
        const [inside,outside]=f.stairBounds(zz);
        const xx=side*(side*pos.getX(j)<0 ? inside : outside);
        pos.setXYZ(j,xx,y+pos.getY(j)*h,zz);
        if(Math.abs(g.attributes.normal.getX(j))>.9) uv.setXY(j,zz/.9,pos.getY(j)*h/.32);
        else uv.setXY(j,xx/1.25,Math.abs(g.attributes.normal.getY(j))>.9 ? zz/.84 : (y+pos.getY(j)*h)/.74);
      }
      g.computeVertexNormals();
      parts.add(mat,g);
    }
    for (let i = 0; i < count; i++) {
      const y = f.y + riser * (i + 1), z = fromZ - tread * i;
      board(K.deck,y-0.043,z-tread/2,0.086,tread+0.006);
      board(plank,y-riser/2-0.044,z-0.037,riser,0.064);
      board(brass,y-0.032,z+0.004,0.038,0.016);
    }
    for (const s of [-1, 1]) {
      const edge = z => f.stairBounds ? side*f.stairBounds(z)[s===side ? 1 : 0] : x+s*width/2;
      const n = Math.ceil(count / (lite ? 5 : 3));
      // The outboard stringer is let into the hull and the existing sheer
      // rail guards that side. Keep the inner handrail beside the passage.
      if (f.stairBounds && s===side) continue;
      rail(oak,[edge(fromZ),f.y-0.05,fromZ],[edge(toZ),f.top-0.05,toZ],0.097);
      rail(brass,[edge(fromZ),f.y+0.88,fromZ],[edge(toZ),f.top+0.88,toZ],0.055);
      for (let i = 0; i <= n; i++) {
        const u = i / n, z=fromZ+(toZ-fromZ)*u;
        const y=f.y+(f.top-f.y)*u,x=edge(z);
        post(x,y,z);
        if(i===0){
          parts.add(brass,new THREE.SphereGeometry(.088,lite?6:10,lite?4:6),[x,y+.96,z]);
          for(const d of [.19,.71])box(brass,x,y+d,z,.129,.046,.129);
        }
      }
    }
  }

  const inner = lower.x - lower.width/2;
  const Q = lower.top, zB = door.z, split = lower.toZ;
  // Also read by deckWalk: all of the new timber is a real tread.
  lower.stairBounds = z => [inner, Math.max(lower.x+lower.width/2,
    wallAt(Math.max(split,Math.min(lower.fromZ,z)))-0.055)];
  // Only the centre bridge reaches the forward wall. Leave both stair
  // wells and their outboard sides open to the lower deck.
  function roof(z0,z1,left,right) {
    const n = Math.ceil((z1-z0) / 0.44);
    const pos = [], tex = [], index = [];
    for (let i = 0; i <= n; i++) {
      const z = z0 + (z1-z0)*i/n, w = wallAt(z);
      for (const x of [right(w),left(w)]) {
        pos.push(x,Q,z);
        tex.push(z/4,x/1.4);
      }
      if (i) { const a = 2*i; index.push(a-2,a-1,a,a-1,a+1,a); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
    g.setIndex(index);
    g.computeVertexNormals();
    parts.add(K.deck,g);
  }
  const aft = sternZ - 0.07;

  roof(split,zB,()=>-inner,()=>inner);
  // Visible overhead planking and the full-height passage between the stairs.
  box(plank,0,Q-0.078,(split+zB)/2,2*inner,0.15,zB-split);
  buildQuarters(body, route, { lite, shadows, wallAt, deckY, holdWidth, holdShell, aft, split });
  for (const s of [-1,1]) {
    box(plank,s*(inner-0.056),(Q+door.y)/2-0.10,(split+zB)/2,0.11,Q-door.y+0.18,zB-split);
    // Interior bulkheads and the solid backs of both stairs are part of the room.
    steps(lower,s);
    box(oak,s*(door.width/2+0.057),(Q+door.y)/2,zB,0.114,Q-door.y,0.17);
    box(brass,s*(door.width/2+0.022),door.y+door.height/2,zB+0.09,0.044,door.height,0.022);
    // Perimeter boards for the procedural cabin, which has no kit walls.
    if (!art) {
      const n = 10;
      for (let i=0; i<n; i++) {
        const a=split+(zB-split)*i/n, b=split+(zB-split)*(i+1)/n;
        const w1=wallAt(a), w2=wallAt(b), base=Math.min(deckY(a),deckY(b))-0.15;
        parts.add(plank,unit,[s*(w1+w2)/2,(Q+base)/2,(a+b)/2],
          [0,s*Math.atan2(w2-w1,b-a),0],[0.09,Q-base,Math.hypot(w2-w1,b-a)+0.02]);
        rail(brass,[s*w1,Q+0.68,a],[s*w2,Q+0.68,b],0.064);
        box(oak,s*w1,Q+0.34,a,0.07,0.68,0.07);
      }
    }
  }
  const lintel = door.y + door.height;
  box(oak,0,(Q+lintel)/2,zB,2*inner,Q-lintel,0.18);
  box(brass,0,lintel+0.035,zB+0.11,2*inner,0.07,0.066);
  // Step the cornice to the height of the individual quarterdeck.
  const rise = Q-lintel;
  if(rise>.635){
    box(plank,0,lintel+.529+(rise-.529)*.5,zB+.105,2*inner-.07,rise-.535,.103);
    for(const s of [-1,1]){
      const h=rise-.604;
      box(oak,s*inner*.45,lintel+.53+(rise-.53)*.5,zB+.162,inner*.78,h,.03);
      if(h>.15)for(let i=0;i<3;i++){
        parts.add(brass,new THREE.OctahedronGeometry(.047),[s*(.20+i*.143),lintel+.53+(rise-.53)*.5,zB+.183],[0,0,0],[1,h*4,.33]);
      }
    }
  }
  box(brass,0,Q-.038,zB+.135,2*inner,.048,.115);
  // Turned frame capitals above the vessel's closed quarters door.
  for (const s of [-1,1]) {
    post(s*0.68,Q,zB);
    const x=s*.68;
    for(const [y,r,h] of [[.96,.145,.06],[1.277,.134,.044],[1.406,.037,.071]])
      parts.add(brass,cylinder,[x,Q+y,zB],[0,0,0],[r,h,r]);
    parts.add(lamp,new THREE.CylinderGeometry(.093,.114,.27,6),[x,Q+1.12,zB]);
    parts.add(oak,new THREE.CylinderGeometry(.035,.143,.093,6),[x,Q+1.34,zB]);
    for(let k=0;k<6;k++){
      const a=k*Math.PI/3;
      rail(oak,[x+.118*Math.sin(a),Q+.98,zB+.118*Math.cos(a)],
        [x+.103*Math.sin(a),Q+1.27,zB+.103*Math.cos(a)],.012);
    }
    const stile=s*(door.width/2+.069);
    parts.add(oak,cylinder,[stile,door.y+door.height/2,zB+.119],[0,0,0],[.059,door.height,.059]);
    for(const dy of [.15,.26,door.height-.23,door.height-.1])
      parts.add(brass,cylinder,[stile,door.y+dy,zB+.119],[0,0,0],[.075,.058,.075]);
  }
  rail(brass,[-0.68,Q+0.87,zB],[0.68,Q+0.87,zB],0.054);
  // Wall lights inside the passage, clear of head and shoulder space.
  for (const s of [-1,1]) {
    box(brass,s*0.65,Q-0.58,zB-1.34,0.10,0.41,0.21);
    box(lamp,s*0.58,Q-0.58,zB-1.34,0.07,0.26,0.15);
  }

  if (upper) {
    // Full-width stair and the raised deck use the same rail-to-rail width.
    // Only the rear face is shortened; the cabin roof is the rear crosswalk.
    steps(upper,1);
    const half=route.upperWidth/2, end=upper.toZ, top=upper.top;
    const plinthAft=route.plinthAft??sternZ;
    const len=end-plinthAft, mid=(end+plinthAft)/2;
    box(plank,0,(top+Q)/2-0.06,mid,2*half,top-Q-0.08,len);
    box(brass,0,top-0.1,mid,2*half+0.06,0.07,len+0.025);
    box(K.deck,0,top-0.035,mid,2*half,0.07,len);
    for (const s of [-1,1]) {
      rail(brass,[s*half,top+0.86,plinthAft],[s*half,top+0.86,end],0.052);
      for (let i=0;i<=4;i++) post(s*half,top,plinthAft+len*i/4);
    }
    rail(brass,[-half,top+0.86,plinthAft],[half,top+0.86,plinthAft],0.052);
    for (const i of [-1,0,1]) {
      const x=i*half*0.61;
      post(x,top,plinthAft);
      // This is a helm plinth, not a second storey of false windows.
      box(oak,x,Q+(top-Q)/2,plinthAft-0.035,0.115,top-Q,0.09);
      box(brass,x,top-0.17,plinthAft-0.079,0.164,0.085,0.045);
    }
  }
  // Level wheel stand. The game's crew rig supplies the working wheel.
  box(oak,helm.x,helm.y+0.018,helm.z-0.23,1.48,0.036,1.26);
  const bx=helm.x+0.69, bz=helm.z+0.38;
  box(plank,bx,helm.y+0.37,bz,0.34,0.74,0.34);
  box(brass,bx,helm.y+0.75,bz,0.4,0.09,0.4);
  parts.add(lamp,new THREE.SphereGeometry(0.13,8,5),[bx,helm.y+0.82,bz]);
}
