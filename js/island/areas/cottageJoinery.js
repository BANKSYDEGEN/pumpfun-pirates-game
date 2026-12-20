import * as THREE from 'three';

// Millwork in the facade's own coordinates. +Z faces out from the finish plaster.
const iron = 0x322e28;
function shade(c, factor, lift = 0) {
  const channel = shift => Math.min(255, Math.round(((c >> shift) & 255) * factor + lift));
  return channel(16) << 16 | channel(8) << 8 | channel(0);
}

// Convex faces, split normals at every fold. Small parts of the same finish
// can share a single geometry without building (mostly hidden) solid boxes.
function faces(emit, color, finish, polygons) {
  const points = [], index = [];
  for (const poly of polygons) {
    const base = points.length / 3;
    for (const v of poly) points.push(...v);
    for (let i = 2; i < poly.length; i++) index.push(base, base+i-1, base+i);
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  mesh.setIndex(index);
  mesh.computeVertexNormals();
  emit(mesh, color, finish);
}
function rect(x, y, z, w, h) {
  return [[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]];
}
function bevel(outer, inner) {
  return outer.map((p,i) => [p,outer[(i+1)%4],inner[(i+1)%4],inner[i]]);
}

function windowBox(emit, style, near) {
  const { wood, flower } = style;
  emit.box(1.18,.235,.39,0,-1.017,.274,wood,'wood');
  emit.box(1.25,.064,.438,0,-.924,.275,shade(wood,1.22),'wood');
  if (near) {
    const straps = [];
    for (const s of [-1,1]) {
      emit.box(.078,.097,.34,s*.416,-1.178,.16,iron,'metal');
      straps.push(rect(s*.416,-1.046,.473,.042,.179));
    }
    faces(emit,iron,'metal',straps);
    faces(emit,shade(wood,.55),'wood',[rect(0,-1.049,.475,1.17,.009)]);
  }
  // Alternating trailing and upright leaves, with flowers turning toward the lane.
  const leaves = [[],[]], blossoms = [[],[]], hearts = [];
  const count = near ? 8 : 4;
  for (let i = 0; i < count; i++) {
    const x = i/(count-1)-.5, y = -.735 + .064*Math.sin(i*8.1);
    const sign = i%2 ? 1 : -1;
    leaves[0].push([[x-.08,-.893,.376],[x+.08,-.893,.376],[x+sign*.087,y+.086,.42]],
      [[x-.011,-.91,.378],[x+.011,-.91,.378],[x+.008,y,.478],[x-.008,y,.478]]);
    leaves[1].push([[x+.064,-.893,.402],[x-.064,-.893,.402],[x+sign*.063,y-.287,.554]]);
    if (near) leaves[1].push([[x-.11,-.892,.413],[x,-.902,.437],[x-.158,y,.438]]);
    const petal = (a,r) => [x+r*Math.cos(a),y+r*Math.sin(a),.477];
    const poly = [];
    for (let p=0; p<5; p++) poly.push(petal(i+p*2*Math.PI/5,.07+(i%3)*.012));
    blossoms[i%2].push(poly);
    if (near) hearts.push(rect(x,y,.483,.036,.034));
  }
  faces(emit,0x355339,'leaf',leaves[0]);
  faces(emit,0x739346,'leaf',leaves[1]);
  faces(emit,flower,'flower',blossoms[0]);
  faces(emit,shade(flower,.68,72),'flower',blossoms[1]);
  if (near) faces(emit,0xffc858,'flower',hearts);
}

// Centered on the sash. The shutters are opened a little short of flat, exposing
// their edges and the undersides of the individually pitched louver blades.
export function addWindow(emit, tier, style, flowers = false) {
  const { paint, wood, trim } = style, near = tier === 'near';
  const ivory = shade(trim,.86,50);
  emit.box(1.36,1.66,.102,0,0,.042,shade(wood,.52),'wood');
  emit.box(1.527,.115,.315,0,-.86,.135,trim,'stone');
  emit.box(1.50,.106,.243,0,.852,.104,ivory,'paint');
  if (near) {
    emit.box(1.426,.053,.194,0,.781,.084,trim,'wood');
    for (const s of [-1,1]) emit.box(.091,1.564,.177,.619*s,0,.074,ivory,'paint');
  }
  // Cooler sky reflected at the head of the sash, warmer light low in the room.
  faces(emit,0x81a7ab,'glass',[rect(0,.464,.099,1.078,.463)]);
  faces(emit,0x415d62,'glass',[rect(0,0,.099,1.078,.463)]);
  faces(emit,0xcf9556,'glass',[rect(0,-.464,.099,1.078,.463)]);
  const sash = [rect(0,0,.121,.044,1.42),rect(0,.232,.119,1.1,.04),rect(0,-.232,.119,1.1,.052)];
  if (near) {
    sash.push(...bevel(rect(0,0,.138,1.118,1.47),rect(0,0,.108,1.035,1.375)));
    faces(emit,0xb9c9b7,'glass',[rect(0,.649,.103,1.068,.04)]);
  }
  faces(emit,ivory,'paint',sash);
  for (const s of [-1,1]) {
    const out = emit.at(s*.951,0,.108,-s*.24);
    out.box(.487,1.562,.076,0,0,0,paint,'paint');
    faces(out,shade(paint,.53),'paint',[rect(0,0,.04,.382,1.368)]);
    if (near) {
      const slats = [];
      for (let i=0; i<11; i++) {
        const y = -.606 + i*.151;
        slats.push([[-.186,y-.048,.081],[.186,y-.048,.081],[.186,y+.061,.042],[-.186,y+.061,.042]]);
      }
      faces(out,shade(paint,1.06),'paint',slats);
      faces(out,shade(paint,1.15),'paint',[-1,1].map(d=>rect(0,d*.69,.084,.464,.091)));
      for (const d of [-1,1]) out.box(.204,.041,.026,-s*.165,d*.667,.091,iron,'metal');
    } else faces(out,paint,'paint',[-2,-1,0,1,2].map(i=>rect(0,i*.25,.049,.373,.186)));
  }
  if (flowers) windowBox(emit,style,near);
}

function fanlight(emit, style, near) {
  const { trim, wood, brass } = style;
  const count = near ? 13 : 9;
  const polar = (a,r,z) => [Math.cos(a)*r, 2+Math.sin(a)*r,z];
  const band = (a,b,r,R,z) => [polar(a,r,z),polar(a,R,z),polar(b,R,z),polar(b,r,z)];
  const masonry = [[],[],[]], reveal = [], glass = [], tracery = [];
  for (let i=0; i<count; i++) {
    const a = i*Math.PI/count, b = (i+1)*Math.PI/count;
    const key = i === (count-1)/2, R = key ? .992 : .934, z = key ? .275 : .209;
    const front = band(a,b,.717,R,z);
    const back = band(a,b,.717,R,-.021);
    masonry[key ? 2 : i%2].push(front,
      [front[0],front[3],back[3],back[0]], [front[2],front[1],back[1],back[2]]);
    if (key) masonry[2].push([front[1],front[0],back[0],back[1]],[front[3],front[2],back[2],back[3]]);
    reveal.push(band(a,b,.602,.732,.156));
    glass.push([[0,2,.119],polar(a,.62,.119),polar(b,.62,.119)]);
    if (near) tracery.push(band(a,b,.173,.203,.142));
  }
  for (let j=0; j<3; j++) faces(emit,shade(trim,[1,.91,1.15][j]),'stone',masonry[j]);
  faces(emit,wood,'wood',reveal);
  faces(emit,0x67929a,'glass',glass);
  for (let i=1; i<8; i++) {
    const a = i*Math.PI/8;
    const inner = near ? .168 : .042;
    tracery.push([polar(a-.09,inner,.144),polar(a-.024,.61,.144),polar(a+.024,.61,.144),polar(a+.09,inner,.144)]);
  }
  faces(emit,brass,'brass',tracery);
}

function sconce(emit, near) {
  const cage = emit.at(1.234,1.87,.302);
  cage.box(.124,.30,.081,0,.143,-.274,iron,'metal');
  cage.box(.043,.05,.347,0,.294,-.129,iron,'metal');
  cage.box(.205,.286,.204,0,0,0,0xffbd62,'glow');
  cage.box(.26,.054,.258,0,-.163,0,iron,'metal');
  cage(new THREE.CylinderGeometry(.042,.201,.14,4).rotateY(Math.PI/4).translate(0,.206,0),iron,'metal');
  if (near) {
    for (const x of [-.103,.103]) for (const z of [-.103,.103]) {
      cage.box(.021,.285,.021,x,0,z,iron,'metal');
    }
    cage.box(.226,.022,.229,0,-.029,0,iron,'metal');
    cage(new THREE.CylinderGeometry(.045,.024,.086,6).translate(0,-.218,0),iron,'metal');
  }
}

// Door origin is the threshold, which projects just 3 cm above the approach.
export function addEntry(emit, tier, style) {
  const { trim, brass, paint, wood } = style, near = tier === 'near';
  emit.box(1.98,.109,.38,0,-.025,.162,trim,'stone');
  emit.box(1.495,2.015,.154,0,.998,.058,wood,'wood');
  emit.box(1.257,1.904,.083,0,.989,.116,shade(paint,.72),'paint');
  for (const s of [-1,1]) {
    emit.box(.224,2,.218,s*.826,1,.099,shade(trim,.81),'stone');
    if (near) {
      for (let i=0; i<5; i++) {
        emit.box(.237,.377,.192,s*.826,.216+i*.387,.12,shade(trim,i%2 ? .94 : 1),'stone');
      }
      emit.box(.29,.147,.258,s*.827,.112,.122,trim,'stone');
    }
    emit.box(.294,.104,.285,s*.827,1.956,.123,shade(trim,1.12),'stone');
  }
  emit.box(1.438,.102,.085,0,1.965,.154,wood,'wood');
  fanlight(emit,style,near);
  const moulding = [], field = [];
  for (const x of [-.289,.289]) {
    for (const [y,h] of [[.44,.53],[.922,.211],[1.455,.628]]) {
      const panel = rect(x,y,.187,.421,h);
      field.push(panel);
      if (near) moulding.push(...bevel(rect(x,y,.159,.475,h+.068),panel));
    }
  }
  if (near) faces(emit,shade(paint,1.18),'paint',moulding);
  faces(emit,paint,'paint',field);
  emit.box(.102,.239,.026,.535,.912,.178,iron,'metal');
  emit(new THREE.SphereGeometry(.062,near ? 8 : 5,near ? 5 : 3).translate(.535,.944,.217),brass,'brass');
  if (near) {
    emit.box(1.185,.068,.025,0,.109,.168,brass,'brass');
    emit(new THREE.CylinderGeometry(.064,.066,.086,8).rotateX(Math.PI/2).translate(0,1.541,.192),brass,'brass');
    emit(new THREE.TorusGeometry(.099,.018,5,12).translate(0,1.445,.226),brass,'brass');
  }
  sconce(emit,near);
}
