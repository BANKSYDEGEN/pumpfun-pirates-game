import * as THREE from 'three';

// In the same bind-space as V7_FACE. Separate female profile clears her swept fringe.
// The batched mask rigidly follows the head. Only the external air line needs to flex.
export function addMask(k, female, low) {
  const eye = female ? 1.07055 : 1.0294, mouth = female ? .9655 : .9232;
  const ink = 0x101a25, seal = 0x243846, brass = 0xdda04a, steel = 0xbcd3d5;
  const yellow = 0xf7b434, teal = 0x29c5c7, tau = 2*Math.PI;
  const loop = (n, fn) => Array.from({length:n}, (_, i) => fn(i*tau/n));
  function surface(points, indices, color, finish) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
    g.setIndex(indices);
    g.computeVertexNormals();
    k.add(g,color,finish);
  }
  // Each cross-section is a closed loop. Rings run from the skin out to the lip.
  function loft(rows, col, finish='rubber', reverse=false) {
    const n=rows[0].length, idx=[];
    for (let j=0; j<rows.length-1; j++) for (let i=0; i<n; i++) {
      const a=j*n+i, b=j*n+(i+1)%n;
      if (reverse) idx.push(a,a+n,b, b,a+n,b+n);
      else idx.push(a,b,a+n, b,b+n,a+n);
    }
    surface(rows.flat(),idx,col,finish);
  }
  const block=(x,y,z,w,h,d,color,ry=0,rz=0,finish='rubber') =>
    k.add(new THREE.BoxGeometry(w,h,d).rotateZ(rz).rotateY(ry).translate(x,y,z),color,finish);
  const soft = t => Math.sign(t)*Math.abs(t)**.68;
  const front = x => female ? .249-.91*x*x : .223-1.72*x*x;
  const n=low?16:32;
  for (const side of [-1,1]) {
    // Slightly upswept outer corners and a cutaway beside the nose pocket.
    const cx=female ? .098 : .095;
    const ring=(rim,dz,back=false)=>loop(n,t=>{
      const u=soft(Math.cos(t)), v=soft(Math.sin(t));
      const x=cx+(.070+rim)*u+.021*Math.max(0,-u)*Math.max(0,-v);
      const y=eye+(.055+rim)*v+.006*u+.011*Math.max(0,-u)*Math.max(0,-v);
      return [side*x,y,back ? (female ? .166 : .150)-(female?1.55:2.89)*x*x : front(x)+dz];
    });
    const mirror=side<0;
    loft([ring(.001,0,true),ring(.016,0,true),ring(.018,-.014),ring(.015,-.002),ring(.002,-.002),ring(0,-.006),ring(.001,0,true)],ink,'rubber',mirror);
    // A stepped retaining bezel leaves a narrow rubber gasket visible on both edges.
    loft([ring(.012,-.004),ring(.012,.002),ring(.009,.005),ring(.004,.005),ring(.002,.002),ring(.002,-.003)],brass,'metal',mirror);
    const pane=ring(.001,-.004), half=pane.map(([x,y])=>{
      const p=(x+side*cx)*.5;
      return [p,(eye+y)*.5,front(p)-.001];
    });
    loft([pane,half],0x80dbed,'glass',mirror);
    const idx=[];
    for(let i=0;i<n;i++) idx.push(n,mirror?(i+1)%n:i,mirror?i:(i+1)%n);
    surface([...half,[side*cx,eye,front(cx)]],idx,0x80dbed,'glass');

    // A sprung webbing yoke runs around the temples, over the ears and behind the hair.
    // Radius by azimuth keeps the band on the sculpt instead of intersecting a generic sphere.
    const radial = female
      ? [267,275,283,289,289,279,268,268,268,270,266,263,261,259,257]
      : [214,218,226,238,246,265,268,267,274,279,283,278,271,272,274];
    const path=radial.map((r,i)=>{
      const start=female?46:56, t=start+(180-start)*i/(radial.length-1), a=t*Math.PI/180;
      const earLift=female?0:.009*Math.exp(-(((t-101)/22)**2));
      const y=eye+.002+(female ? .048 : .057)*Math.sin((t-start)*.013)+earLift;
      return [a,r*.001,y];
    });
    const strip=(offset,h,rim,width,color) => loft(path.map(([a,r,y])=>{
      const point=(s,b)=>[side*Math.sin(a)*(r+rim+s),y+offset+b,Math.cos(a)*(r+rim+s)];
      return [point(0,h),point(width,h),point(width,-h),point(0,-h)];
    }),color,'rubber',mirror);
    strip(0,.020,-.012,.014,ink);
    if (!low) {
      strip(.014,.0019,.001,.002,teal);
      strip(-.014,.0019,.001,.002,seal);
    }
    // Rotating strap socket and locking pawl.
    const theta=(female ? .72 : .94)*side;
    const baseZ=female ? .180 : .111;
    const sx=(female ? .206 : .198)*side;
    const plate=(s,t,y,w,h,d,c,mat='rubber')=>block(sx+side*s*Math.cos(theta)+t*Math.sin(theta),eye+y,
      baseZ-s*side*Math.sin(theta)+t*Math.cos(theta),w,h,d,c,theta,0,mat);
    plate(0,-.005,0,.058,.052,.015,seal);
    plate(.013,.007,0,.044,.055,.012,brass,'metal');
    plate(.014,.016,0,.026,.043,.006,ink);
    plate(.012,.020,0,.015,.035,.006,yellow);
    if(!low) for (const y of [-.011,0,.011]) plate(.012,.023,y,.014,.002,.002,brass,'metal');
  }
  // A moulded bridge extends into a squeezable nose pocket.
  const bridge=(w,h,y,z)=>loop(low?10:20,t=>{
    const v=soft(Math.sin(t));
    return [w*soft(Math.cos(t))*(1-.30*v),eye+y+h*v,z-.008*v];
  });
  const b=front(0), nose=bridge(.008,.011,-.046,b+.015);
  loft([bridge(.043,.069,-.012,b-.094),bridge(.029,.064,-.014,b-.011),
        bridge(.022,.056,-.019,b+.005),bridge(.016,.032,-.039,b+.014),nose],seal);
  const cap=[];
  for (let i=0; i<nose.length; i++) cap.push(nose.length,i,(i+1)%nose.length);
  surface([...nose,[0,eye-.046,b+.016]],cap,seal);
  block(0,eye+.035,b-.004,.052,.014,.014,ink);
  block(0,eye+.035,b+.004,.035,.008,.004,brass,0,0,'metal');

  // Second stage with a ribbed swivel fitting, purge button and twin exhaust channels.
  const z = female ? .247 : .236, y=mouth-.014, m=low?14:28;
  const disc = (r,t,offset,c,finish='rubber') =>
    k.add(new THREE.CylinderGeometry(r,r,t,m).rotateX(Math.PI/2).translate(0,y,z+offset),c,finish);
  disc(.032,.083,-.037,ink);
  // Oval bite flange sits flush against the lips, especially in three-quarter view.
  if(female) k.add(new THREE.CylinderGeometry(.043,.043,.022,low?12:18)
    .rotateX(Math.PI/2).scale(1,.52,1).translate(0,mouth,z-.060),ink);
  if(!low) for (const dz of [-.022,-.030,-.038]) disc(.034,.004,dz,seal);
  disc(.049,.030,0,seal);
  disc(.052,.011,.010,ink);
  disc(.046,.007,.018,brass,'metal');
  disc(.041,.005,.022,ink);
  disc(.024,.007,.025,steel,'metal');
  disc(.020,.008,.027,seal);
  // Nautical four-point compass on the purge button.
  const rose=loop(8,t=>{
    const r=Math.cos(4*t)>0 ? .016 : .005;
    return [Math.cos(t)*r,y+Math.sin(t)*r,z+.0315];
  });
  surface([...rose,[0,y,z+.035]],[0,1,8,1,2,8,2,3,8,3,4,8,4,5,8,5,6,8,6,7,8,7,0,8],yellow,'metal');
  for (let i=0; i<(low?8:16); i++){
    const a=(i+.5)*tau/(low?8:16);
    block(.032*Math.cos(a),y+.032*Math.sin(a),z+.025,.012,.003,.003,steel,0,a,'metal');
  }
  for(const side of [-1,1]){
    block(side*.043,y-.032,z-.004,.073,.022,.029,ink,0,.15*side);
    block(side*.070,y-.028,z-.004,.007,.024,.032,seal,0,.15*side);
    if(!low) for(let i=0;i<3;i++)
      block(side*(.051+i*.005),y-.032+i*.0008,z+.011,.002,.014,.002,seal,0,.15*side);
  }
  const swivel=(x,r,w,color,finish='rubber')=>k.add(new THREE.CylinderGeometry(r,r,w,low?8:12)
    .rotateZ(Math.PI/2).translate(-x,y,z),color,finish);
  swivel(.059,.013,.042,ink);
  swivel(.052,.017,.014,steel,'metal');
  swivel(.066,.015,.013,brass,'metal');
  if(!low) for(const x of [.077,.082,.087]) swivel(x,.014,.003,seal);
  return {hose:[-.079,y,z],vent:[.077,y-.027,z-.004]};
}
