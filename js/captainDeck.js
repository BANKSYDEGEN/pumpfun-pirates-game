// Build into the ship's existing material batches. The captain's stairways are
// recessed into the quarterdeck, keeping the gun row and broadside clear.
import * as THREE from 'three';

export function buildCaptainDeck(parts, K, route, { lite, art, wallAt, deckY }) {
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
    // A boarded riser under every step, with a narrow brass nosing.
    for (let i = 0; i < count; i++) {
      const y = f.y + riser * (i + 1), z = fromZ - tread * i;
      box(K.deck, x,y-0.043,z-tread/2, width,0.086,tread+0.006);
      box(plank, x,y-riser/2-0.044,z-0.037, width,riser,0.064);
      if (!lite || !(i % 2)) box(brass, x,y-0.033,z+0.004, width,0.035,0.016);
    }
    for (const s of [-1, 1]) {
      const edge = x + s * width / 2;
      rail(oak,[edge,f.y-0.05,fromZ],[edge,f.top-0.05,toZ],0.097);
      rail(brass,[edge,f.y+0.88,fromZ],[edge,f.top+0.88,toZ],0.055);
      const n = Math.ceil(count / (lite ? 5 : 3));
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        post(edge,f.y+(f.top-f.y)*u,fromZ+(toZ-fromZ)*u);
      }
    }
  }

  const inner = lower.x - lower.width/2, outer = lower.x + lower.width/2;
  const Q = lower.top, zB = door.z, split = lower.toZ;
  // Cross-sections of the roof. Only the centre bridge and the two short
  // outboard strips reach the forward wall. Nothing spans the open stairwells.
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
  roof(aft,split,w=>-w,w=>w);
  roof(split,zB,()=>-inner,()=>inner);
  roof(split,zB,()=>outer,w=>Math.max(outer+0.01,w));
  roof(split,zB,w=>-Math.max(outer+0.01,w),()=>-outer);
  // Visible overhead planking and the full-height passage between the stairs.
  box(plank,0,Q-0.078,(split+zB)/2,2*inner,0.15,zB-split);
  box(plank,0,Q-0.078,(split+aft)/2,2*wallAt(aft),0.15,split-aft);
  for (const s of [-1,1]) {
    box(plank,s*(inner-0.056),(Q+door.y)/2-0.10,(split+zB)/2,0.11,Q-door.y+0.18,zB-split);
    // End wall closes the underside of each stair against the cabin.
    const backY = deckY(split)-0.08;
    box(plank,s*lower.x,(Q+backY)/2,split,lower.width, Q-backY,0.075);
    steps(lower,s);
    box(oak,s*(door.width/2+0.057),(Q+door.y)/2,zB,0.114,Q-door.y,0.17);
    box(brass,s*(door.width/2+0.022),door.y+door.height/2,zB+0.09,0.044,door.height,0.022);
    // Recessed door leaves are folded back against the jambs.
    if (!lite) {
      box(oak,s*0.68,door.y+1.18,zB-0.44,0.05,2.18,0.68);
      for (const v of [0.48,1.87]) box(brass,s*0.65,door.y+v,zB-0.44,0.025,0.062,0.62);
    }
    // Perimeter boards for the procedural cabin, which has no kit walls.
    if (!art) {
      const n = 10;
      for (let i=0; i<n; i++) {
        const a=aft+(zB-aft)*i/n, b=aft+(zB-aft)*(i+1)/n;
        const w1=wallAt(a), w2=wallAt(b), base=Math.min(deckY(a),deckY(b))-0.15;
        parts.add(plank,unit,[s*(w1+w2)/2,(Q+base)/2,(a+b)/2],
          [0,s*Math.atan2(w2-w1,b-a),0],[0.09,Q-base,Math.hypot(w2-w1,b-a)+0.02]);
        rail(brass,[s*w1,Q+0.68,a],[s*w2,Q+0.68,b],0.064);
        box(oak,s*w1,Q+0.34,a,0.07,0.68,0.07);
      }
    }
  }
  if (!art) {
    const base=deckY(aft)-0.18;
    box(plank,0,(Q+base)/2,aft,2*wallAt(aft),Q-base,0.12);
  }
  const lintel = door.y + door.height;
  box(oak,0,(Q+lintel)/2,zB,2*inner,Q-lintel,0.18);
  box(brass,0,lintel+0.035,zB+0.11,2*inner,0.07,0.066);
  // A fanlight and glazed navigation lamps make the doorway easy to spot.
  const h = Math.min(0.28, (Q-lintel)*0.43);
  box(K.dark,0,lintel+0.27,zB+0.105,1.14,h+0.085,0.06);
  for (let i=-2;i<=2;i++) box(lamp,i*0.205,lintel+0.27,zB+0.14,0.165,h,0.025);
  for (const s of [-1,1]) {
    post(s*0.68,Q,zB);
    box(brass,s*0.68,Q+0.96,zB,0.23,0.09,0.23);
    box(lamp,s*0.68,Q+1.12,zB,0.15,0.25,0.15);
    box(oak,s*0.68,Q+1.28,zB,0.24,0.085,0.24);
  }
  rail(brass,[-0.68,Q+0.87,zB],[0.68,Q+0.87,zB],0.054);
  // Wall lights inside the passage, clear of head and shoulder space.
  for (const s of [-1,1]) {
    box(brass,s*0.65,Q-0.58,zB-1.34,0.10,0.41,0.21);
    box(lamp,s*0.58,Q-0.58,zB-1.34,0.07,0.26,0.15);
  }

  if (upper) {
    // A second stair joins the quarterdeck to the raised helm. Its offset
    // keeps both the centreline and the wheel's working side clear.
    steps(upper,1);
    const half=route.upperWidth/2, end=upper.toZ, top=upper.top;
    const len=end-sternZ, mid=(end+sternZ)/2;
    box(plank,0,(top+Q)/2-0.06,mid,2*half,top-Q-0.08,len);
    box(brass,0,top-0.1,mid,2*half+0.06,0.07,len+0.025);
    box(K.deck,0,top-0.035,mid,2*half,0.07,len);
    for (const s of [-1,1]) {
      rail(brass,[s*half,top+0.86,sternZ],[s*half,top+0.86,end],0.052);
      for (let i=0;i<=4;i++) post(s*half,top,sternZ+len*i/4);
    }
    rail(brass,[-half,top+0.86,sternZ],[half,top+0.86,sternZ],0.052);
    for (const i of [-1,0,1]) {
      const x=i*half*0.61;
      post(x,top,sternZ);
      box(oak,x,Q+0.68,sternZ-0.02,0.76,0.76,0.065);
      box(lamp,x,Q+0.68,sternZ-0.06,0.62,0.59,0.035);
      box(brass,x,Q+0.68,sternZ-0.088,0.043,0.61,0.026);
    }
  }
  // Level wheel stand. The game's crew rig supplies the working wheel.
  box(oak,helm.x,helm.y+0.018,helm.z-0.23,1.48,0.036,1.26);
  const bx=helm.x+0.69, bz=helm.z+0.38;
  box(plank,bx,helm.y+0.37,bz,0.34,0.74,0.34);
  box(brass,bx,helm.y+0.75,bz,0.4,0.09,0.4);
  parts.add(lamp,new THREE.SphereGeometry(0.13,8,5),[bx,helm.y+0.82,bz]);
}
