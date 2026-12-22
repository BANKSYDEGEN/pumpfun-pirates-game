// Native capes share the wardrobe's bind space. One skinned draw contains
// the pleats, shoulder bands, cord, clasps and edging. No cloth simulation.
import * as THREE from 'three';
import {collectionItem} from './collectionAuthority.js';

const cuts = new Map();
const { cos, sin, PI, abs } = Math;
const { lerp, smoothstep } = THREE.MathUtils;
const tau = 2*PI;
const brass = 0xe2ac4a, gold = 0xffda76, bronze = 0x925122, ivory = 0xfaf2dd;

function pattern(id, female, low, layers, bones) {
  const royal = id === 'cape_royal', torn = id === 'cape_tattered';
  const coat = layers === 2, shirt = layers === 1;
  const waist = female ? .645 : .57;
  const shoulder = (female ? .873 : .834) + (coat ? .022 : shirt ? .004 : -.006);
  const width = (female ? .141 : .163) + (royal ? .011 : 0);
  const edge = royal ? gold : torn ? 0x946c43 : brass;
  const pos = [], color = [], skin = [], weight = [], faces = [], dye = [];
  const paint = new Map();

  // The central join blends both thighs. The load transfers below the
  // belt so the top of each fold stays fixed against the shoulder blades.
  function add(p, shade, tint) {
    const [x,y] = p;
    pos.push(...p);
    const swing = .67 * smoothstep(waist-y,.035,.252);
    const left = .12 + .76*smoothstep(x,-.095,.095);
    skin.push(bones.spine,bones.thighL,bones.thighR,0);
    weight.push(1-swing,swing*left,swing*(1-left),0);
    if (!paint.has(tint)) paint.set(tint,new THREE.Color(tint ?? 0xffffff));
    const c = paint.get(tint);
    if (tint == null) dye.push(color.length);
    color.push(c.r*shade,c.g*shade,c.b*shade);
  }
  function panel(cols, rows, sample, loop=false) {
    const start = pos.length/3, n = loop ? cols : cols+1;
    for (let j=0;j<=rows;j++) for (let i=0;i<n;i++) {
      sample(i/cols,j/rows,j,i);
      if (j && i<cols) {
        const a = start+(j-1)*n+i, b = start+(j-1)*n+(i+1)%n;
        faces.push(a,b,a+n,b,b+n,a+n);
      }
    }
  }

  // Ragged tips are fixed at the same places on both LODs.
  const rips = [.059,.042,.055,.009,.021,.122,.048,.04,.023,.021,.083,.012,
    .008,.018,.019,.074,.038,.113,.015,.041,.018,.067,.038,.065,.052];
  const columns = low ? 24 : torn ? 48 : 36, rows = low ? 10 : 17;
  const bottom = (female ? .072 : 0) + (royal ? .208 : torn ? .343 : .284);
  const reach = (female ? .258 : .282) + (royal ? .032 : torn ? -.021 : 0);
  function cloth(u,t) {
    const s = u*2-1, side = abs(s);
    const i = Math.min(23,Math.floor(u*24));
    const cut = torn ? lerp(rips[i],rips[i+1],u*24-i) :
      royal ? .064*side**2 + .009*cos(s*PI*4) : .064*(1-side)**2 + .025*side**3;
    const top = shoulder-.019-.023*side**2;
    const y = lerp(top,bottom,t) + cut*t**6;
    const x = s*lerp(width,reach,t**.82) + .009*t*sin(6*t+s);
    const drop = shoulder-y;
    const rise = smoothstep(drop,0,.109);
    const folds = cos(PI*5*s + .55*sin(5*t+s*3)) + .29*cos(PI*9*s-t);
    const back = (female ? .087 : .099) + (coat ? .034 : shirt ? .016 : .004);
    const flare = smoothstep(waist-y,-.068,.188);
    // Clear the turned-up coat collar, skirt tails and seat. A shallower
    // channel under the plait lets it rest between the central pleats.
    const depth = back + .029*rise + .029*drop + flare*(coat ? .082 : .064)
      + .07*Math.max(0,waist-y) + t*t*.016
      + (.003+.013*t)*folds - .028*side*side - (female ? .006*(1-smoothstep(side,.06,.34)) : 0);
    return [x,y,-depth,.74+.17*folds+.09*sin(t*PI)-.10*t**4];
  }
  panel(columns,rows,(u,t)=>{
    const [x,y,z,c] = cloth(u,t);
    add([x,y,z],c);
  });
  // Binding follows the same samples as the outer panel, including all
  // tears. Its bevel faces the back of the garment.
  function binding(n, path, tint) {
    panel(n,2,(u,t)=>{
      const [x,y,z,c]=path(u,t);
      add([x,y,z-.0027-.0014*sin(PI*t)],(.65+.49*sin(PI*t))*c,tint);
    });
  }
  const border = torn ? .016 : royal ? .028 : .019;
  binding(columns,(u,t)=>cloth(u,1-border*t),edge);
  if (royal) {
    binding(columns,(u,t)=>cloth(u,.941+.010*t),brass);
    // Small faceted lozenges on the royal hem. The centers coincide
    // with fold samples on both levels of detail.
    for (let j=1; j<12; j++) {
      const u=j/12, t=(rows-2)/rows;
      const [x,y,z]=cloth(u,t), w=j%2 ? .008 : .012;
      const [x1,,z1]=cloth(u-1/columns,t), [x2,,z2]=cloth(u+1/columns,t);
      const slope=(z2-z1)/(x2-x1);
      const start=pos.length/3;
      for (const [dx,dy,d,color] of [[-w,0,.006,bronze],[0,1.68*w,.006,gold],
        [w,0,.006,brass],[0,-1.68*w,.006,bronze],[0,0,.012,gold]]) {
        add([x+dx,y+dy,z-d+dx*slope+.22*dy],1,color);
      }
      for (let k=0;k<4;k++) faces.push(start+k,start+(k+1)%4,start+4);
    }
  }
  for (const side of [-1,1]) {
    binding(rows,(v,t)=>cloth(side>0 ? 1-border*t : border*t,v),edge);
  }

  // Shoulder bands turn over the armhole and terminate on each clasp.
  // Separate chest measurements keep the draped cords outside both lapels.
  const pinX = female ? .099 : .118;
  const pinY = female ? .792 : .736;
  const pinZ = female ? (coat ? .175 : shirt ? .145 : .114) : (coat ? .151 : shirt ? .137 : .095);
  const chest = female ? (coat ? .198 : shirt ? .184 : .157) : (coat ? .166 : shirt ? .159 : .121);
  function brooch(side) {
    const r = royal ? .027 : torn ? .015 : .022;
    const rings = [[1,-.012,bronze],[1,.001,brass],[.86,.007,gold],[.65,.007,bronze],
      [.51,.005,royal ? 0x0d594f : brass],[.31,.012,royal ? 0x25bea0 : gold],[0,.015,ivory]];
    panel(low ? 8 : 12,rings.length-1,(u,t,j)=>{
      const [k,d,c]=rings[j];
      const v = k*r*sin(tau*u);
      add([side*pinX+r*k*cos(tau*u),pinY+v,pinZ+d-.41*v],.84+.21*sin(tau*u),c);
    },true);
  }
  for (const side of [-1,1]) {
    const steps=low ? 4 : 8;
    panel(steps,low ? 6 : 10,(u,t,j,i)=>{
      const a=t*PI, w=u*2-1;
      const half = royal ? .041 : torn ? .016 : .027;
      const taper = 1-.42*smoothstep(t,.62,1);
      const anchor = pinX+w*half*taper;
      const rear = cloth(.5+.5*side*anchor/width,0);
      const y=lerp(rear[1],pinY,t) + (shoulder-(rear[1]+pinY)*.5)*sin(a)
        + (.006*(1-w*w) - (coat ? .004 : .009))*sin(a) - .004*(1-t);
      const z=lerp(rear[2],pinZ,.5-.5*cos(a))+.004*t+.012*t*sin(a);
      const trim=i===0 || i===steps;
      add([side*anchor,y,z],.81+.23*(1-w*w),trim ? edge : royal ? ivory : torn ? 0x70442c : null);
    });
    brooch(side);
  }
  const drop = (female ? .05 : .058) - (royal ? .009 : 0);
  function cord(offset, r, tint) {
    panel(low ? 4 : 6,low ? 10 : 20,(u,t)=>{
      const x=2*t-1, curve=1-x*x, a=tau*u;
      const y=pinY-(drop+offset)*curve;
      const z=lerp(pinZ,chest,curve)+.006;
      add([x*pinX,y+r*sin(a),z+r*cos(a)],.78+.19*sin(a)+.10*cos(PI*t*18),tint);
    },true);
  }
  cord(0,torn ? .0038 : .005,torn ? edge : gold);
  if (royal) cord(.017,.0038,brass);

  const g=new THREE.BufferGeometry();
  for (const [key,array,n] of [['position',pos,3],['color',color,3],['skinWeight',weight,4]]) {
    g.setAttribute(key,new THREE.Float32BufferAttribute(array,n));
  }
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skin,4));
  // Only the back panel takes the embroidery. Reserve the blank upper
  // left corner for all of the trim and front fittings.
  const uv=new Float32Array(pos.length/3*2);
  for (let j=0;j<=rows;j++) for (let i=0;i<=columns;i++) {
    const k=(j*(columns+1)+i)*2;
    uv[k]=i/columns; uv[k+1]=j/rows;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv,2));
  g.setIndex(faces);
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return {g,dye};
}

export function fitCape(p,id,mesh,body) {
  if (!p.v7 || p.forCrew || !body?.skeleton || !mesh) return;
  const top=p.items?.outfit?.id;
  const coat=top==='suit'||top==='cloth_coat'||collectionItem(top)?.slot==='outfit';
  const layers = coat ? 2 : top ? 1 : 0;
  if (mesh.userData.capeFit === layers && mesh.userData.capeStyle === id) return;
  const names=body.skeleton.bones.map(b=>b.name.replace(/\W/g,''));
  const required=['spine','thighL','thighR'];
  if (!required.every(name=>names.includes(name))) return;
  const key=[id,+p.female,p.lod,layers,...names].join('/');
  if (!cuts.has(key)) {
    const bones=Object.fromEntries(names.map((n,i)=>[n,i]));
    cuts.set(key,pattern(id,p.female,p.lod==='lo',layers,bones));
  }
  const {g,dye}=cuts.get(key);
  const palette=mesh.userData.capePalette;
  const c = new THREE.Color(palette?.recolor ?? palette?.[1] ??
    (id==='cape_royal' ? 0x9e192c : id==='cape_tattered' ? 0x645447 : 0xb3201f));
  const dst=mesh.geometry;
  for (const [k,a] of Object.entries(g.attributes)) if (k!=='color') dst.setAttribute(k,a);
  dst.setIndex(g.index);
  const colors=dst.attributes.color?.count===g.attributes.color.count ? dst.attributes.color : g.attributes.color.clone();
  const src=g.attributes.color.array;
  for (const i of dye) {
    colors.array[i]=src[i]*c.r;
    colors.array[i+1]=src[i+1]*c.g;
    colors.array[i+2]=src[i+2]*c.b;
  }
  colors.needsUpdate=true;
  dst.setAttribute('color',colors);
  dst.boundingBox=g.boundingBox.clone();
  dst.boundingSphere=g.boundingSphere.clone();
  mesh.userData.capeFit=layers;
  mesh.userData.capeStyle=id;
  const collar=mesh.userData.layer?.U?.uLyB.value;
  if (collar) collar.y=g.boundingBox.max.y-.03;
}
