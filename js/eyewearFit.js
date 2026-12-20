// Rigid head accessories in the player rig's native bind space. Indexed,
// colour-only meshes. Cache just the patterns, never a player's skeleton.
import * as T from 'three';
import { V7_FACE } from './pirateGLB.js';

const patterns = new Map(), tau = 2 * Math.PI;
const pow = (a, n) => Math.sign(a) * Math.pow(Math.abs(a), n);
const ink = 0x151821, metal = 0x454652, brass = 0xcf8e41, light = 0xffdc8b;
function pattern(id, female, low, head) {
  const {eyeL, eyeR} = V7_FACE[female ? 'female' : 'male'];
  const y0 = eyeL[1], seg = low ? 20 : 40;
  const P = [], C = [], I = [], color = new T.Color();
  function vertex(x,y,z,tone,shade=1) {
    color.set(tone).multiplyScalar(shade);
    C.push(color.r,color.g,color.b);
    return P.push(x,y+y0,z)/3 - 1;
  }
  // A stack of concentric superellipses. The bridge, lenses and seams
  // all follow the same curved surface, including the outer corners.
  function shell(cx,cy,rx,ry,n,front,layers,count=seg) {
    let prev;
    for (const [scale,depth,tone] of layers) {
      const ring=[];
      for(let k=0;k<(scale ? count : 1);k++) {
        const a=tau*k/count, u=pow(Math.cos(a),n)*scale, v=pow(Math.sin(a),n)*scale;
        const x=cx+u*rx, y=cy+v*ry;
        ring.push(vertex(x,y,front(x,y)+depth,typeof tone==='function'?tone(u,v):tone,1+v*.17));
      }
      if(prev) for(let k=0;k<count;k++) {
        const j=(k+1)%count;
        if(!scale) I.push(prev[k],prev[j],ring[0]);
        else I.push(prev[k],prev[j],ring[j],prev[k],ring[j],ring[k]);
      }
      prev=ring;
    }
  }
  // Strap and bridge cross sections follow a polyline, with bevelled edges.
  function cord(path,r,tone,sides=low?5:8) {
    const first=P.length/3;
    for(let k=0;k<path.length;k++) {
      const [x,y,z]=path[k], a=path[Math.max(k-1,0)], b=path[Math.min(k+1,path.length-1)];
      const theta=Math.atan2(b[2]-a[2],b[0]-a[0]);
      for(let j=0;j<sides;j++) {
        const t=tau*j/sides, up=Math.cos(t), outward=Math.sin(t);
        const idx=vertex(x-r*Math.sin(theta)*outward,y+r*up,z+r*Math.cos(theta)*outward,tone,.78+.21*up);
        if(k) {
          const q=first+sides*k+(j+1)%sides;
          I.push(idx-sides,q-sides,q,idx-sides,q,idx);
        }
      }
    }
  }
  function rivet(x,y,z,r=.005) {
    shell(x,y,r,r,1,()=>z,[[1,-.002,0x714420],[.9,.001,brass],[.54,.003,light],[0,.004,0xffefc4]],low?6:10);
  }
  const shield = id==='eyes_vr', patch = id==='eyes_eyepatch';
  // Her fringe reaches farther forward at both temples. His cheek tapers
  // sooner. The nose bridge has its own clearance, independent of the arms.
  const plane = (x,y) => (female ? .219:.198)-(female ? .24:1.82)*x*x+.12*y;
  // A broad sky reflection and a faint bounce from below. A hard cut
  // between rings produced triangular patches in the centre of the lens.
  const lensColor = new T.Color(), sky = new T.Color(0x387487);
  const lens = (u,v) => {
    const t = Math.max(0, Math.min(1, (v + .1 - .09*u) / .88));
    return lensColor.set(v < -.55 ? 0x152738 : 0x0b1424)
      .lerp(sky, t*t*(3-2*t));
  };
  const glass = (x,y) => plane(x,y)+(shield ? .032:.006);
  const temples=(s,y,z,r,tone)=>{
    // The female side locks enclose the ear. Turn under them directly
    // behind the hinge so the arms cannot reappear on the outer strands.
    const path = female ? [
      [s*.163,y,z],[s*.177,y,z-.009],[s*.185,y+.002,z-.030],
      [s*.189,y+.006,.132],[s*.194,y+.010,.068],[s*.187,y-.010,.012],
    ] : [
      [s*.163,y,z],[s*.184,y+.001,z-.014],[s*.203,y+.007,.098],
      [s*.222,y+.014,.035],[s*.217,y+.012,-.037],[s*.188,y-.014,-.086],
    ];
    cord(path,r,tone);
  };
  function glint(cx,cy,rx,ry,depth) {
    const off=P.length/3;
    for (const [a,b,m] of [[-.68, .26,.1],[-.39,.63,.9],[-.12,.63,.33],[-.52,.26,.06]]) {
      const x=cx+a*rx,y=cy+b*ry;
      vertex(x,y,glass(x,y)+depth,0x97dde6,m);
    }
    I.push(off,off+3,off+2,off,off+2,off+1);
  }
  if(patch) {
    const x=eyeR[0],y=-.001, w=.063,h=female ? .060:.054;
    const leather=(a,b)=>plane(a,b)-.003;
    // The strap terminates inside the hair, rather than drawing a dark
    // line across the back of every hat and the braid.
    cord([[x-.044,.015,leather(x-.044,.015)],[-.176,.029,female ? .201:.129],[-.202,.044,female ? .15:.076],[-.203,.046,.007]],.006,0x35201c);
    cord([[x+.032,.032,leather(x+.032,.032)],[-.014,.051,female ? .223:.202],[.032,.069,female ? .225:.210],[.084,.086,female ? .209:.200],[.142,.105,female ? .184:.167],[.213,.114,.082]],.0055,0x35201c);
    shell(x,y,w,h,.84,leather,[[.94,-.017,0x170f0f],[1,-.008,0x201619],[.99,.001,0x5c4033],[.92,.006,0x372725],[.82,.007,0x22191b],[.76,.009,0x44302a],[.50,.012,0x342622],[0,.014,0x2a1f1d]]);
    if(!low) for(let j=0;j<24;j++) {
      const stitch=t=>{const a=tau*t/24, u=x+w*.855*pow(Math.cos(a),.84),v=y+h*.855*pow(Math.sin(a),.84);return [u,v,leather(u,v)+.0075]};
      cord([stitch(j+.13),stitch(j+.67)],.00125,0xcb9c6b,4);
    }
    for(const s of [-1,1]) {const u=x+s*.044,v=.019;rivet(u,v,leather(u,v)+.009,.005)}
  } else if(shield) {
    const w=.173,h=female ? .076:.071;
    for(const s of [-1,1]) temples(s,0,glass(.163,0)-.029,.015,0x292e3b);
    shell(0,0,w,h,.46,glass,[[.90,-.049,ink],[.98,-.039,metal],[1,-.016,0x202332],[.993,-.006,0x65677a],[.954,.001,0x333745],[.912,.004,0x101825],[.891,.006,0x4194a8],[.864,.007,0x1b3548],[.80,.009,lens],[.48,.014,lens],[0,.017,0x0c1425]],low?28:56);
    for(const s of [-1,1]) {
      const u=s*.149,v=.048;rivet(u,v,glass(u,v)+.005,.004);
      cord([.117,.128,.139].map(a=>[s*a,-.042,glass(a,-.042)+.011]),.0023,0x65ffdb);
    }
    glint(0,.004,w,h,.016);
    cord([-.076,-.038,0,.038,.076].map(u=>[u,-h*.84,glass(u,-h*.84)+.009]),.0026,0x4bf5e8);
  } else {
    for(const s of [-1,1]) {
      const x=s>0?eyeL[0]:eyeR[0],w=.078,h=female ? .061:.057;
      temples(s,.028,plane(.163,.028),.008,ink);
      shell(x,0,w,h,.59,glass,[[.92,-.019,ink],[1,-.010,ink],[1,-.002,0x30333c],[.956,.002,0x5a5752],[.916,.003,0x232432],[.86,.003,ink],[.841,.003,brass],[.82,.002,0x101823],[.76,.003,lens],[.45,.007,lens],[0,.009,0x0e1723]]);
      rivet(x+s*.066,.028,glass(x+s*.066,.028)+.003,.004);
      glint(x,0,w,h,.009);
    }
    cord([[-.030,.013,.002],[-.016,.020,.003],[0,.021,.004],[.016,.020,.003],[.030,.013,.002]].map(([x,y,z])=>[x,y,z+glass(x,y)]),.0065,ink);
    cord([-.033,0,.033].map(x=>[x,.037,glass(x,.037)]),.0028,brass);
  }
  const g=new T.BufferGeometry(), n=P.length/3;
  g.setIndex(I);
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));
  g.setAttribute('color',new T.Float32BufferAttribute(C,3));
  const si=new Uint16Array(n*4),sw=new Float32Array(n*4);
  for(let i=0;i<n;i++) {si[4*i]=head; sw[4*i]=1;}
  g.setAttribute('skinIndex',new T.BufferAttribute(si,4));
  g.setAttribute('skinWeight',new T.BufferAttribute(sw,4));
  g.setAttribute('uv',new T.BufferAttribute(new Float32Array(2*n).fill(.75),2));
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  return g;
}

export function eyeGeometry(p,id,body) {
  const head = body.skeleton.bones.findIndex(b=>b.name.toLowerCase()==='head');
  if(head<0) return null;
  const key=[id,+p.female,p.lod,head].join('/');
  if(!patterns.has(key)) patterns.set(key,pattern(id,p.female,p.lod==='lo',head));
  return patterns.get(key);
}
