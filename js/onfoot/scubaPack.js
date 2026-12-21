// V7 bind coordinates. Split the smaller rig around the braid and run the
// crossover behind it. All the parts here follow one bone, the spine.
import * as THREE from 'three';

const shell = 0xf7b434, brass = 0xd99644, steel = 0xbbced0, boot = 0x12202b;
const edge = 0x394f5a, navy = 0x163643, chalk = 0xfff1bd, aqua = 0x29c5c7;
const metal = 'metal', rubber = 'rubber';

export function addPack(k, female, low) {
  const x0 = female ? .128 : 0, z = female ? -.215 : -.223;
  const r = female ? .052 : .079;
  const bottom = female ? .394 : .341, collar = .711;
  const h = collar - bottom, tap = collar + .038;
  const segments = low ? (female ? 12 : 16) : (female ? 22 : 32);
  const small = low ? 8 : 14;
  function box(x, y, depth, sx, sy, sz, tint, finish = rubber, a = 0) {
    k.add(new THREE.BoxGeometry(sx,sy,sz).rotateY(a).translate(x,y,depth),tint,finish);
  }
  function turn(x, y, depth, profile, tint, finish = metal, n = small, axis = 'y') {
    const g = new THREE.LatheGeometry(profile.map(([a,b]) => new THREE.Vector2(a,b)), n);
    if (axis === 'z') g.rotateX(Math.PI/2);
    if (axis === 'x') g.rotateZ(-Math.PI/2);
    k.add(g.translate(x,y,depth),tint,finish);
  }
  // A seam-free curved graphic following the painted shell. X is measured
  // around the circumference so the edges sit flush even on the slim pair.
  function badge(x, y) {
    const inks = new Map();
    let offset = 0;
    function poly(color, xy) {
      const points = [];
      for (let i = 0; i < xy.length; i += 2) points.push(new THREE.Vector2(xy[i],xy[i+1]));
      if (!inks.has(color)) inks.set(color, []);
      const p = inks.get(color), depth = r + offset;
      // ShapeUtils produces counter-clockwise front faces. Reverse for -Z.
      for(const [a,b,d] of THREE.ShapeUtils.triangulateShape(points, [])) {
        for (const i of [a,d,b]) {
          const v = points[i];
          p.push(x + Math.sin(v.x)*depth, y + v.y*r, z - Math.cos(v.x)*depth);
        }
      }
    }
    // Subdivide wide parts at the tank's centreline to avoid sinking into it.
    for (const s of [-1,1]) {
      offset = .0027;
      for (let j=0;j<3;j++) {
        const u=s*j*.19, v=s*(j+1)*.19;
        const bottomEdge = i => -.81 + i*.087;
        const topEdge = i => .80 - i*.07;
        poly(navy,[u,bottomEdge(j),v,bottomEdge(j+1),v,topEdge(j+1),u,topEdge(j)]);
        if (!low) {
          offset = .0037;
          poly(chalk,[u,topEdge(j)-.076,v,topEdge(j+1)-.076,v,topEdge(j+1)-.04,u,topEdge(j)-.04]);
          poly(brass,[u,bottomEdge(j)+.046,v,bottomEdge(j+1)+.046,v,bottomEdge(j+1)+.084,u,bottomEdge(j)+.084]);
          offset = .0027;
        }
      }
      offset = .0045;
      poly(chalk,[0,-.53,s*.26,-.393,s*.37,-.242,s*.43,-.28,s*.41,-.05,s*.21,-.15,s*.285,-.19,s*.205,-.303,0,-.389]);
      poly(chalk,[0,.08,s*.25,.08,s*.25,.175,0,.175]);
    }
    offset = .005;
    poly(chalk,[-.052,-.46,.052,-.46,.052,.30,-.052,.30]);
    const ring = i => [Math.sin(i*Math.PI/5), Math.cos(i*Math.PI/5)];
    for(let i=0;i<10;i++) {
      const [a,b] = ring(i), [d,e] = ring(i+1);
      poly(chalk,[a*.155,.415+b*.155,d*.155,.415+e*.155,d*.075,.415+e*.075,a*.075,.415+b*.075]);
    }
    // The shared builder owns vertex colours, so batch each enamel colour.
    for(const [tint,positions] of inks) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      g.computeVertexNormals();
      k.add(g,tint,tint===brass ? metal : rubber);
    }
  }
  function mount(s) {
    const mid = female ? .099*s : 0, y = female ? .663 : .594;
    const w = female ? .081 : .234, d = female ? .098 : .056, b = female ? -.105 : -.113;
    const height = female ? .284 : .341;
    // Rounded pad ends, with a reinforced cradle clamped around each bottle.
    const g = new THREE.CylinderGeometry(1,1,1,low?8:16).scale(w*.5,.036,d*.5);
    for(const sy of [-1,1]) k.add(g.clone().translate(mid,y+sy*(height/2-.018),b),edge,rubber);
    g.dispose();
    box(mid,y,b,w,height-.042,d,boot);
    for(const side of [-1,1]) {
      const q = mid + side * w * .405;
      box(q,y,b-.012,w*.115,height*.89,d*.85,edge);
      if(!low) box(q,y,b-d*.5-.007,.004,height*.69,.006,aqua);
    }
    box((female ? .116*s : 0),y,female?-.155:-.142,female?.068:.119,height*.75,.048,boot);
  }
  function bottle(s) {
    const x = x0*s;
    const vessel = (profile,tint,finish=metal) => turn(x,bottom,z,profile.map(([radius,y])=>[radius*r,y]),tint,finish,segments);
    const upper = h-r*.75;
    vessel(low ? [[.86,.01],[1,.039],[1,upper],[.91,h-.39*r],[.69,h-.16*r],[.32,h]] :
      [[.86,.01],[.98,.021],[1,.038],[1,upper],[.985,h-.575*r],[.918,h-.411*r],[.811,h-.262*r],[.675,h-.145*r],[.50,h-.057*r],[.33,h]],shell);
    vessel([[0,0],[.93,0],[1.05,.009],[1.05,.039],[.988,.045]],boot,rubber);
    if(!low) {
      vessel([[1.057,.029],[1.057,.034]],edge,rubber);
      vessel([[1.003,upper-.015],[1.003,upper-.009]],chalk,rubber);
      vessel([[1.004,upper-.022],[1.004,upper-.018]],navy,rubber);
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6;
        box(x+Math.sin(a)*r*1.047,bottom+.017,z+Math.cos(a)*r*1.047,.008,.019,.005,edge,rubber,a);
      }
    }
    const levels=[bottom+h*.237,bottom+h*.743];
    for (const level of levels) {
      const ht = female ? .014 : .017;
      const band = (profile,tint,finish=rubber) => turn(x,level,z,profile.map(([radius,y])=>[r+radius,y]),tint,finish,segments);
      band([[-.001,-ht],[.006,-ht+.002],[.006,ht-.002],[-.001,ht]],boot);
      if(!low) for(const dir of [-1,1]) band([[.0063,dir*ht*.65-.0015],[.0063,dir*ht*.65+.0015]],edge);
      const angle=s*2.36, buckle = (width,height,rad,thick,tint,finish)=>{
        box(x+Math.sin(angle)*(r+rad),level,z+Math.cos(angle)*(r+rad),width,height,thick,tint,finish,angle);
      };
      buckle(.044,ht*2+.006,.007,.012,steel,metal);
      buckle(.035,ht*2-.002,.014,.006,boot);
      buckle(.02,ht*2-.006,.018,.004,brass,metal);
      if(!low) buckle(.005,ht*2-.004,.021,.003,steel,metal);
    }
    badge(x,(levels[0]+levels[1])*.5);
    // Neck boss, chrome first stage and gloved-hand shutoff wheel.
    turn(x,collar,z,[[r*.37,-.004],[r*.37,.006],[.018,.009],[.018,.028]],brass,metal);
    turn(x,tap,z,[[.02,-.015],[.021,.008],[.015,.016],[0,.016]],steel,metal);
    turn(x,tap,z,[[.012,-.041],[.012,.041]],brass,metal,small,'x');
    // The hose uses the outboard port on the left tank. Keep the wheel inboard.
    const w = x+.045;
    turn(w,tap,z,[[0,-.012],[.019,-.012],[.022,-.009],[.022,.009],[.019,.012],[0,.012]],boot,rubber,small,'x');
    turn(w+.012,tap,z,[[0,-.002],[.011,-.002],[.011,.002],[0,.002]],aqua,rubber,small,'x');
    if(!low) {
      for(let j=0;j<8;j++) {
        const a=j*Math.PI/4;
        k.add(new THREE.BoxGeometry(.022,.006,.006).rotateX(a).translate(w,tap+.022*Math.cos(a),z+.022*Math.sin(a)),edge);
      }
      turn(x,tap,z,[[0,-.03],[.014,-.03],[.016,-.026],[.016,-.014]],boot,rubber,small,'z');
      turn(x,tap,z,[[0,-.032],[.009,-.032],[.009,-.029]],brass,metal,small,'z');
    }
  }
  if(female) {
    for(const s of [-1,1]) { mount(s); bottle(s); }
    turn(0,tap,z,[[.009,-x0],[.009,x0]],steel,metal,small,'x');
    turn(0,tap,z,[[.014,-.026],[.014,.026]],boot,rubber,small,'x');
  } else { mount(1); bottle(1); }
  const port = -x0 - (female ? .077 : .055);
  if (female) turn(port,tap,z,[[.011,.028],[.011,.041]],steel,metal,small,'x');
  turn(port,tap,z,[[.012,0],[.016,.003],[.016,.015],[.011,.018],[.011,.031]],brass,metal,low?6:10,'x');
  return {hose:[port,tap,z]};
}
