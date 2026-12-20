// V7 and V8 share bind space. The high and low models are different cuts of
// the same sockets. Hooks use a private clone. Pegs start with an empty mesh.
import { MathUtils, Color, Float32BufferAttribute, Uint16BufferAttribute } from 'three';

const { smoothstep, lerp } = MathUtils;

function wrist(g, female, side, low) {
  const {position:P, color:C, normal:N} = g.attributes;
  // Both hook patterns start with a rolled leather cuff. Centre off the
  // roll, never the full bounds (the hook curves in a different plane on
  // the two wrists). The grip itself stays rigid on its original bone.
  let inner = Infinity, outer = -Infinity;
  for (let i=0; i<P.count; i++) {
    const x = side * P.getX(i);
    inner = Math.min(inner,x);
    outer = Math.max(outer,x);
  }
  const length = outer-inner;
  if (!(length > .07 && length < .30)) return false;
  let ymin=Infinity, ymax=-Infinity, zmin=Infinity, zmax=-Infinity;
  for (let i=0; i<P.count; i++) {
    if (side*P.getX(i) > inner + .14*length) continue;
    ymin = Math.min(ymin,P.getY(i)); ymax = Math.max(ymax,P.getY(i));
    zmin = Math.min(zmin,P.getZ(i)); zmax = Math.max(zmax,P.getZ(i));
  }
  const cy = (ymin+ymax)/2, cz = (zmin+zmax)/2;
  const scale = (female ? .109 : .129) / Math.max(.060,ymax-ymin,zmax-zmin);
  const near = female ? .283 : .303;
  // Authored curls have different roll angles. In particular the male
  // left hook has a diagonal curl and the female blades face backwards.
  // Keep a little rake so the edge also reads in three-quarter views.
  const turn = female ? 1.14 : side>0 ? .54 : 0;
  const c=Math.cos(turn), s=Math.sin(turn);
  for (let i=0; i<P.count; i++) {
    const u = (side*P.getX(i)-inner)/length;
    const collar = 1-smoothstep(u,.11,.47);
    const x = near + u*(female ? .235 : .212) + .032*(1-collar);
    const y = female ? .786 : .721-.010*(1-collar);
    // The leather barrel is narrower than the rolled edge. Leave room
    // for the last retained forearm faces between the lip and the band.
    const barrel = smoothstep(u,.012,.085)*(1-smoothstep(u,.22,.36));
    const k = lerp(female ? 1.12 : 1.37, scale, collar)*(1+barrel*(female ? .10 : .17));
    const dy=P.getY(i)-cy, dz=P.getZ(i)-cz;
    P.setXYZ(i,side*x,y+(c*dy+s*dz)*k,-.009+(c*dz-s*dy)*k);
    const r=C.getX(i), b=C.getZ(i), green=C.getY(i);
    const hi=Math.max(r,b,green), lo=Math.min(r,b,green);
    // Keep steel neutral so the existing gold hook tint still selects only
    // the metal. Leave the turned-back outline and socket recess dark.
    const up=c*N.getY(i)+s*N.getZ(i);
    if (hi>.18 && hi-lo<.125) {
      // Rolled highlight visible on the unlit Low rig too. Stay within
      // goldHook's chroma limit even on the brightest edge.
      const light=.72+.30*hi+.18*up+.16*Math.pow(Math.max(0,up),6);
      C.setXYZ(i,.432*light,.466*light,.511*light);
    } else if (r>b+.024) {
      const seam=smoothstep(u,.105,.145)*(1-smoothstep(u,.17,.196));
      const light=(.72+.32*Math.min(1,r/.22))*(1+.13*up);
      C.setXYZ(i,(.137+.22*seam)*light,(.056+.122*seam)*light,(.025+.028*seam)*light);
    }
  }
  // On phone models the inverted ink shell almost fills the hook opening.
  // Remove only its blade triangles, preserving the leather outline.
  if (low) {
    const src=g.index.array, kept=[];
    const ink=i=>side*P.getX(i)>.445 && Math.max(C.getX(i),C.getY(i),C.getZ(i))<.004;
    for(let i=0; i<src.length; i+=3) {
      const a=src[i], b=src[i+1], c=src[i+2];
      if (!(ink(a)&&ink(b)&&ink(c))) kept.push(a,b,c);
    }
    if (kept.length<src.length && kept.length>src.length*.32) g.setIndex(kept);
  }
  return true;
}

// The old sockets were projected across both thighs and the braid. Recut
// the four versions around a single shin. Ring heights are relative to the
// underside of the knee cup so the trim keeps its width on either body.
function knee(g, female, side, id, body, low) {
  const bones = body.skeleton.bones;
  const joint = name => bones.findIndex(b=>b.name.replace(/[^a-z]/gi,'').toLowerCase()===name+(side>0?'l':'r'));
  const shin=joint('shin'), thigh=joint('thigh');
  if (shin<0 || thigh<0) return false;
  const ghost=id.startsWith('peg_ghost'), kraken=id.startsWith('peg_kraken'), gold=id.startsWith('peg_gold');
  const n=low ? 12 : 24, tau=2*Math.PI, {cos,sin}=Math;
  const pos=[],rgb=[],joints=[],weights=[],indices=[], colour=new Color();
  const base=female ? .192 : .149, top=female ? .349 : .299, belt=top-.054;
  const leather=ghost?0x333140:kraken?0x674391:gold?0xc18024:0x693d27;
  const strap=ghost?0x1b2434:kraken?0x362047:gold?0x842131:0x382218;
  const edging=ghost?0x39ff9c:kraken?0x9e69be:gold?0xffd362:0xa06237;
  const metal=ghost?0xc8ba90:kraken?0xf0dfbc:gold?0xffd362:0xc99b50;
  const shaft=ghost||kraken?0xede2c6:gold?0xe6a633:0xa36939;
  const heel=ghost?0x324047:kraken?0x4c2f60:gold?0x9d5420:0x42484f;

  function vertex(x,y,z,tint,light=1) {
    // All vertices of a ring follow the same knee flexion. The lower
    // fittings and shaft are rigid on the shin, including the brass studs.
    const flex=smoothstep(y, female ? .218 : .231, female ? .344 : .338);
    const rise=smoothstep(y,0,top);
    const cx=side*lerp(.146,.103,rise), cz=lerp(-.015,.005,rise);
    pos.push(cx+x,y,cz+z);
    colour.setHex(tint);
    const k=tint===0x39ff9c ? 1 : light;
    rgb.push(colour.r*k,colour.g*k,colour.b*k);
    joints.push(shin,thigh,0,0); weights.push(1-flex,flex,0,0);
  }

  function rings(rows,tint,grain=0,count=n) {
    // Close the end of a turned part with a fan. A collapsed ring made
    // zero-area triangles and a pinwheel of normals on each stud and sole.
    let prev,prevCount;
    for (const [y,r,k=1,c=tint,x=0,z=0,depth=r] of rows) {
      const start=pos.length/3, size=r<1e-8 ? 1 : count;
      for(let i=0;i<size;i++) {
        const a=tau*i/count;
        const light=(low ? .81+.19*cos(a+.5) : 1)*(1+grain*sin(7*a+3*y));
        vertex(x+r*sin(a),y,z+depth*cos(a),c,k*(size===1 ? 1 : light));
      }
      if (prevCount) for(let i=0;i<count;i++) {
        const a=prev+i%prevCount, b=prev+(i+1)%prevCount;
        const v=start+i%size, w=start+(i+1)%size;
        if (a!==b) indices.push(a,b,v);
        if (v!==w) indices.push(v,b,w);
      }
      prev=start;
      prevCount=size;
    }
  }
  function stud(x,y,z,rx,ry,rz,tint) {
    const count=low ? 6 : 10;
    rings(Array.from({length:5},(_,i)=>{
      const a=i*Math.PI/4;
      return [y-ry*cos(a),rx*sin(a),.85-.15*cos(a),tint,x,z,rz*sin(a)];
    }),tint,0,count);
  }
  function band(y,r,h,c) {
    rings([[y,.9*r,.52],[y,r,.72],[y+.003,r+.002],[y+h-.003,r+.002],[y+h,r,1.12],[y+h,.90*r,.68]],c);
  }

  // A closed ferrule, tapered stave, and collars inset into the cup.
  rings([[-.008,0,.5],[-.008,.029,.62],[-.005,.032],[.009,.032],[.014,.029],[.014,0]],heel);
  rings([[.009,.025,.68],[.026,.023],[base-.024,.034],[base+.012,.039,.75]],shaft,gold ? .04 : .14);
  band(.009,.031,.012,metal);
  band(base-.033,.037,.013,edging);
  band(base-.015,.042,.016,heel);

  // Turned lip has a soft inner return over skin or the trouser edge.
  rings([[base-.007,0,.38],[base-.007,.038,.47],[base+.002,.050,.75],
    [base+.023,.064,1.06],[belt-.020,.078,.93],[belt-.012,.080,.58],
    [belt+.012,.084,.62],[top-.033,.087,.92],
    [top-.025,.092,1.08],[top-.015,.094],[top-.004,.092],[top,.087],
    [top-.003,.072,.49],[top-.012,0,.34]],leather,.04);
  band(top-.024,.094,.015,edging);
  band(belt-.014,.086,.026,strap);
  band(base+.001,.052,.011,metal);
  for (const s of [-1,1]) {
    stud(s*.048,belt,.073,.006,.006,.005,metal);
    stud(s*.075,belt,.043,.006,.006,.005,metal);
    if (!low) {
      // Continue the rivets around the cup for the over-shoulder camera.
      stud(s*.075,belt,-.043,.006,.006,.005,metal);
      stud(s*.048,belt,-.073,.006,.006,.005,metal);
    }
  }
  stud(0,belt,.088,.025,.022,.009,metal);
  stud(0,belt,.096,.016,.013,.007,gold?0xbf1932:ghost?edging:strap);
  if (!low) stud(0,belt,.102,.006,.006,.003,metal);

  if (ghost||gold) {
    const y=base*.56;
    stud(0,y,.022,.039,.036,.029,shaft);
    stud(0,y-.026,.026,.025,.018,.020,shaft);
    for(const s of [-1,1]) {
      stud(s*.014,y+.005,.047,.011,.012,.005,strap);
      stud(s*.014,y+.005,.051,.007,.008,.003,ghost?edging:0xdc1832);
      stud(s*.008,y-.030,.045,.002,.008,.002,strap);
    }
    stud(0,y-.012,.049,.005,.005,.003,strap);
  } else if (kraken) {
    // A violet tentacle wound round the ivory stave, with raised suckers.
    const count=low?18:32;
    rings(Array.from({length:count+1},(_,j)=>{
      const t=j/count, a=t*tau*1.42, r=.006+.009*t;
      return [lerp(.027,base-.016,t),r,1,0x844caa,.026*sin(a),.026*cos(a)];
    }),leather,0,low?6:10);
    for(let i=0;i<10;i++){
      const t=(i+.5)/10, a=t*tau*1.42, r=.031+.009*t;
      stud(r*sin(a),lerp(.027,base-.016,t),r*cos(a),.006,.006,.006,0xf5aab6);
    }
  }
  g.setAttribute('position',new Float32BufferAttribute(pos,3));
  g.setAttribute('color',new Float32BufferAttribute(rgb,3));
  g.setAttribute('skinIndex',new Uint16BufferAttribute(joints,4));
  g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
  g.deleteAttribute('normal');
  g.setIndex(indices);
  return true;
}

export function fitLimbs(p,id,mesh,body) {
  if (!p.v7 || p.forCrew || !/^(?:hook|peg(?:_gold|_ghost|_kraken)?)_[lr]$/.test(id)) return;
  const g=mesh?.geometry, a=g?.attributes;
  if (!a || !body?.skeleton || mesh.userData.fittedLimb) return;
  const arm=id.startsWith('hook_'), side=id.endsWith('_l') ? 'L' : 'R', sign=side==='L' ? 1 : -1;
  if (arm) {
    if (!a.position || !a.normal || !a.color || !g.index) return;
    if (!wrist(g,p.female,sign,p.lod==='lo')) return;
  } else if (!knee(g,p.female,sign,id,body,p.lod==='lo')) return;
  a.position.needsUpdate=a.color.needsUpdate=true;
  g.computeVertexNormals();
  g.computeBoundingBox(); g.computeBoundingSphere();
  mesh.userData.fittedLimb=true;
  // Arm rules use the legacy inverse-warped shoulder measurement. Leg rules
  // use physical height and cut both skin and cloth below the knee band.
  // Body masking retains triangles straddling the cut. Stop the last
  // surviving wrist row inside the barrel, before the socket narrows.
  return arm ? [{arm:side,s:p.female ? .17 : .185}]
    : [{leg5:side,y:p.female ? .308 : .267}];
}
