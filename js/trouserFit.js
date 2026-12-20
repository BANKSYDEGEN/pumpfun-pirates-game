// Trouser blocks for the two V7 rigs. The leg seams meet at a shared
// inseam vertex and open out into a continuous waist. All the sewn edges,
// belt and fittings use the same skin field, even across colour changes.
import * as THREE from 'three';

const CLOTH = {
  classic_pants: 0x604032,
  canvas_pants: 0xdec18c,
  leather_breeches: 0x804724,
  sailor_trousers: 0x354986,
  cloth_singlet: 0xffffff,
};
const cuts = new Map();
const mix = (a,b,t) => a + (b-a)*t;
const smooth = THREE.MathUtils.smoothstep;
const TAU = Math.PI * 2;
const colour = hex => new THREE.Color(hex).toArray();

function hemHeight(id,female) {
  if(id==='cloth_singlet') return female ? .320 : .265;
  if(id==='sailor_trousers') return female ? .215 : .177;
  if(id==='leather_breeches') return female ? .262 : .227;
  return female ? .298 : .225;
}

function cut(female, names, id, low) {
  const bone = names.map(n => n.replace(/[^a-z]/gi,'').toLowerCase());
  const [root,spine,left,right,kneeL,kneeR] =
    ['root','spine','thighl','thighr','shinl','shinr'].map(n => bone.indexOf(n));
  if ([root,spine,left,right,kneeL,kneeR].includes(-1) || !Object.hasOwn(CLOTH,id)) return null;
  const key = [id,female,low,...bone].join('/');
  if (cuts.has(key)) return cuts.get(key);
  const sailor = id === 'sailor_trousers', leather = id === 'leather_breeches', singlet = id === 'cloth_singlet';
  const cloth = colour(CLOTH[id]), hide = colour(0x553120), gold = colour(0xf5ba53);
  const hem = hemHeight(id,female);
  const fork = female ? .397 : .313, waist = female ? (singlet ? .622 : .645) : (singlet ? .555 : .570);
  const belt = female ? .602 : .530;
  const pos=[], colours=[], joints=[], weights=[], tint=[], edge=[], indices=[];
  const segments=low ? 12 : 24;

  function vertex(x,y,z,colour,light=1,tag=3) {
    const v=pos.length/3;
    pos.push(x,y,z);
    colours.push(colour[0]*light,colour[1]*light,colour[2]*light);
    tint.push(tag);
    edge.push(Math.max(0,Math.min(y-hem,waist-y)));
    // Leg bends follow the calf on either side of the knee. The centre
    // seam has symmetric thigh weights. No root or spine influence there
    // until the shin has blended completely out of the four weights.
    const side=smooth(x,-.045,.045);
    const thigh=female ? smooth(y,.213,.359) : smooth(y,.215,.318);
    if (y < fork) {
      joints.push(left,right,kneeL,kneeR);
      weights.push(side*thigh,(1-side)*thigh,side*(1-thigh),(1-side)*(1-thigh));
    } else {
      const hip=female ? smooth(y,.405,.575) : smooth(y,.320,.467);
      const upper=female ? .60 : .80;
      joints.push(left,right,root,spine);
      weights.push(side*(1-hip),(1-side)*(1-hip),hip*(1-upper),hip*upper);
    }
    return v;
  }
  function join(a,b,reverse=false) {
    if (!a) return;
    const [u,v] = reverse ? [b,a] : [a,b];
    for(let j=1;j<u.length;j++)indices.push(u[j-1],u[j],v[j-1],u[j],v[j],v[j-1]);
  }

  // Rows from the turned lining, over the cuff, to the crotch.
  // [elevation, x centre, z centre, x radius, z radius, shade]
  const cx = female ? (sailor ? .120 : .105) : (sailor ? .119 : .109);
  const cz = female ? (sailor ? -.019 : .007) : (sailor ? -.023 : -.009);
  const cuff = sailor ? .092 : leather ? .073 : .077;
  const leg = [
    [hem+.009,cx,cz,cuff-.019,cuff-.018,.40],
    [hem,cx,cz,cuff-.007,cuff-.007,.63],
    [hem+.003,cx,cz,cuff+.002,cuff+.003,.97],
    [hem+.020,cx,cz,cuff+.003,cuff+.004,1.16],
    [hem+.024,cx,cz,cuff-.003,cuff,.70],
    [hem+.030,cx,cz,cuff-.005,cuff-.002,.63],
  ];
  if(singlet) leg.splice(4,2);
  if(sailor || (female && leather)) leg.push(
    female ? [.307,.102,.009,.075,.076,1] : [.261,.107,-.005,.080,.078,1]);
  if (female) leg.push(
    [.347,.094,.008,.082,.085,.97], [.372,.090,.009,.083,.091,1.05],
    [fork,.088,.011,.088,.098,.95]);
  else leg.push(
    [singlet ? .292 : .276,.102,.003,.086,.081,1.02],[singlet ? .302 : .293,.097,.007,.092,.086,1.07],
    [fork,.093,.009,.093,.095,.96]);

  // [elevation, half width, z back, z front, blend out of two leg tubes, shade]
  const seat = female ? [
    [.408,.181,-.092,.122,.34,.91], [.424,.184,-.101,.132,.70,.94],
    [.447,.185,-.109,.137,1,1.03], [.465,.182,-.106,.135,1,.94],
    [.485,.176,-.100,.132,1,1.04], [.520,.163,-.098,.134,1,1],
    [.553,.150,-.088,.138,1,.94], [.574,.137,-.076,.135,1,.70],
    [.595,.128,-.072,.132,1,.76],
  ] : [
    [.326,.191,-.109,.123,.35,.92],[.345,.199,-.116,.130,.74,.95],
    [.366,.197,-.117,.134,1,1.04],[.389,.193,-.117,.138,1,.92],
    [.420,.183,-.119,.142,1,1.03],[.46,.172,-.117,.144,1,1],
    [.488,.157,-.109,.146,1,.94],[.505,.150,-.103,.144,1,.69],
    [.525,.145,-.101,.143,1,.72],
  ];
  const waistX = female ? .120 : .135, waistZ = female ? .034 : .020;
  const waistR = female ? .094 : .116;
  if(singlet) seat.push([waist,female ? .124 : .139,female ? -.070 : -.099,female ? .136 : .139,1,1]);
  else seat.push([waist-.011,waistX+.002,waistZ-waistR,waistZ+waistR,1,.96],
    [waist,waistX,waistZ-waistR,waistZ+waistR,1,1.07],
    [waist-.002,waistX-.020,waistZ-waistR+.018,waistZ+waistR-.018,1,.48]);

  // A domed fastening sits on the same cloth vertex as its pivot. Its
  // entire disc follows that vertex, so a knee bend cannot shear the rim.
  function button(anchor,angle,radius) {
    const x=pos[anchor*3], y=pos[anchor*3+1], z=pos[anchor*3+2];
    const side=Math.sin(angle), front=Math.cos(angle);
    function point(u,v,h,shade) {
      const j=vertex(x+u*front+h*side,y+v,z-u*side+h*front,gold,shade);
      for(let k=0;k<4;k++) {
        weights[4*j+k]=weights[4*anchor+k];
        joints[4*j+k]=joints[4*anchor+k];
      }
      return j;
    }
    const n=low?5:8, centre=point(0,0,radius*.92,1.30);
    const ring=[[],[]];
    for(let j=0;j<n;j++) {
      const x=radius*Math.cos(TAU*j/n), y=radius*Math.sin(TAU*j/n);
      ring[0].push(point(x,y,-.002,.56));
      ring[1].push(point(x*.92,y*.92,radius*.52,.90));
    }
    for(let j=0;j<n;j++)indices.push(centre,ring[1][j],ring[1][(j+1)%n]);
    for(const row of ring)row.push(row[0]);
    join(...ring);
  }
  const seam = new Map();
  for (const sign of [1,-1]) {
    let prev;
    const rows=[...leg,...seat], panels=[];
    for (let i=0;i<rows.length;i++) {
      const trunk=i>=leg.length;
      const [y,a,b,c,d,shade]=rows[i];
      const row=[];
      for(let j=0;j<=segments;j++) {
        if (j===segments && !trunk) {row.push(row[0]); continue;}
        const middle=(j===0 || j===segments) && y>=fork;
        const key=i*2+Number(j>0);
        if(middle && sign<0) {row.push(seam.get(key));continue;}
        const angle=TAU*j/segments, outer=j===segments/2;
        const [tx,tz,rx,rz]=trunk ? leg.at(-1).slice(1) : [a,b,c,d];
        let x=tx-rx*Math.cos(angle), z=tz+rz*Math.sin(angle);
        if(trunk){
          x=mix(x,a*Math.sin(angle*.5),d);
          // Correct the lost depth where two curved thighs join the seat.
          z=mix(z,(b+c)*.5+(c-b)*.5*Math.cos(angle*.5)*(1+.44*(1-d)),d);
        }
        const belly=smooth(y,hem+.025,hem+.076)*(1-smooth(y,belt-.12,belt-.042));
        const fold=belly*Math.sin(6*angle+sign*y*17+.65*Math.sin(38*y+2*angle));
        const gather=belly*Math.cos(114*y+2.6*Math.sin(angle*2));
        const drape=1+.011*fold+.012*gather+(outer ? -.015 : 0);
        let light=shade*(1+.094*fold+.080*gather)*(outer ? .70 : 1);
        if (singlet) light=(.68+.32*light);
        const trim=singlet && outer;
        const cuffTrim=leather && i<5;
        // Both halves share indices along the front and back rise.
        const idx=vertex(middle ? 0 : x*sign*drape,y,z*drape,
          trim ? gold : cuffTrim ? hide : cloth,light,trim ? -1 : cuffTrim ? 3 : singlet ? 7 : -1);
        if(middle)seam.set(key,idx);
        row.push(idx);
      }
      join(prev,row,sign<0);
      if(trunk) panels.push(row);
      prev=row;
    }

    // Original slant pockets and the six-brass-button sailor front.
    // Each piped edge uses the same rows and skin as the underlying leg.
    if (!singlet) {
      const stride=segments/12;
      if(sailor) {
        for(const i of [3,4,5]) button(panels[i][2*stride],sign*.47,.008);
      } else if(!low) {
        let last;
        for(let i=3;i<=6;i++) {
          const j=2*(8-i);
          const row=[-.002,.002,.005].map((r,k)=>{
            const v=panels[i][j], x=pos[3*v], y=pos[3*v+1], z=pos[3*v+2];
            return vertex(x+(r+.001)*sign,y,z+.003-r*.85,cloth,[.56,1.3,.74][k],-1);
          });
          join(last,row,sign<0); last=row;
        }
      }
    }
  }

  // A single, slightly tapered belt. The lower edge sits above the
  // trouser folds. Buckle and strap details use the fixed accent channel.
  const width=female ? .132 : .147, depth=female ? .105 : .124, center=female ? .031 : .022;
  function onBelt(angle,h,offset) {
    const r=offset-.23*h;
    return [(width+r)*Math.sin(angle),belt+h,center+(depth+r)*Math.cos(angle)];
  }
  if (!singlet) {
    let prev;
    for (const [h,r,l] of [[-.028,-.010,.42],[-.028,.002,.73],[-.024,.004,1.18],
        [-.020,.003,.91],[.020,.003,1],[.024,.004,1.28],[.027,.001,.82],[.027,-.013,.50]]) {
      const row=[];
      for (let j=0;j<segments*2;j++) row.push(vertex(...onBelt(j*Math.PI/segments,h,r),hide,l));
      row.push(row[0]); join(prev,row);prev=row;
    }
    for(const angle of [-2.26,-1.28,-.52,.52,1.28,2.26]){
      let prev;
      for (const [h,r,l] of [[-.034,-.002,.44],[-.028,.009,.96],[.010,.009,1.03],[.026,.009,1.15],[.032,-.004,.65]]) {
        const row=[-.075,-.052,0,.052,.075].map(off=>vertex(...onBelt(angle+off,h,r),hide,l*(Math.abs(off)>.06 ? .64 : 1.4)));
        join(prev,row); prev=row;
        if(!low && h===.010)button(row[2],angle,.0045);
      }
    }

    // Bevelled rectangular brass buckle with a short tongue.
    const buckleZ=center+depth+.008;
    let before;
    for (const [r,d,l] of [[.025,0,.50],[.025,.008,.86],[.028,.012,1.30],[.034,.012,1],[.037,.009,.91],[.037,-.004,.54]]){
      const row=[];
      for(let j=0;j<4;j++) for(let k=0;k<=3;k++){
        const a=(j+k/3)*Math.PI*.5, x=(j===1||j===2 ? -1 : 1), y=j>1 ? -1 : 1;
        row.push(vertex(x*.023+(r-.020)*Math.cos(a),belt+y*.016+(r-.020)*Math.sin(a),buckleZ+d,gold,l));
      }
      row.push(row[0]);join(before,row,true);before=row;
    }
    const tongue=(y,z,l)=>[-.035,.004].map(x=>vertex(x,belt+y,buckleZ+z,gold,l));
    const front=tongue(0,.013,1.12);
    join(tongue(-.005,.004,.50),front);join(front,tongue(.005,.005,.94));
  }

  // Keep the side pouch and hanging straps on their original leather belt.
  // Fold the flap around a rounded bag, then pin the clasp to its centre.
  // A long coat covers this entire section, including the clasp.
  const underCoat = tint.length;
  if (!singlet && !sailor) {
    const angle = .872;
    let last;
    for (const [h,r,w,d,light] of [
      [-.110,.034,.021,.001,.46],[-.106,.036,.032,.011,.75],[-.100,.037,.037,.016,.92],
      [-.068,.033,.039,.019,.96],[-.046,.027,.038,.018,.68],[-.031,.024,.036,.014,.79],
      [-.012,.016,.032,.007,.93],[.004,.009,.029,.001,.65],
    ]) {
      const row=[];
      for(let j=0;j<segments;j++){
        const a=j*TAU/segments;
        const off=Math.sin(a)*w*(1+.22*Math.cos(a)**2);
        row.push(vertex(...onBelt(angle+off/(width+r),h,r+d*Math.cos(a)),hide,light*(.86+.24*Math.cos(a))));
      }
      row.push(row[0]);join(last,row);last=row;
    }
    last=null;
    for(const [h,r,l] of [[-.078,.053,.55],[-.074,.056,1.36],[-.065,.055,1.16],[-.043,.050,1.08],[-.022,.039,1.24],[.006,.013,.89],[.018,.002,.53]]) {
      const row=[];
      for(let j=-4;j<=4;j++) {
        const x=j/4;
        row.push(vertex(...onBelt(angle+.202*x,h+.013*x*x,r-.010*x*x),hide,l*(Math.abs(j)===4 ? .67 : 1)));
      }
      join(last,row); last=row;
      if (h===-.065) button(row[4],angle,.0075);
    }
    for (const [angle,len] of [[-.73,.121],[-.98,.092]]) {
      last=null;
      for (let j=0;j<=8;j++){
        const t=j/8, h=-len*t;
        const row=[-1,-.8,0,.8,1].map(x=>vertex(...onBelt(angle-.40*t+x*.082,h,.012+.022*t),hide,
          (Math.abs(x)===1 ? .67 : 1.07)*(.94+.13*Math.sin(5*t))));
        join(last,row,true); last=row;
        if(j===7)button(row[2],angle-.40*t,.0042);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.userData.underCoat = underCoat;
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  g.setAttribute('_tint',new THREE.Float32BufferAttribute(tint,1));
  g.setAttribute('_hem',new THREE.Float32BufferAttribute(edge,1));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  cuts.set(key,g);
  return g;
}

export function tailorTrousers(geo,female,names,id,low) {
  const pattern=cut(female,names,id,low);
  if(!pattern)return false;
  geo.copy(pattern);
  geo.userData = {cutPattern:pattern.attributes.position, underCoat:pattern.userData.underCoat};
  return true;
}

export function singletShorts(female,names,low){
  return cut(female,names,'cloth_singlet',low)?.clone();
}

// Change only the lower third for high boots. Reusing an immutable position
// attribute makes taking off the boots restore the original hem exactly.
const bootFits = new WeakMap();
export function trouserBootFit(P,female,id,boots) {
  if (!boots?.startsWith('boots_') || !Object.hasOwn(CLOTH,id)) return P;
  const high = boots==='boots_cavalier', short = boots==='boots_classic';
  // The female classic boot has a lower shaft than the dress/cavalier boots.
  // Let its cloth hem overlap that shaft instead of hovering above it on a stride.
  const rise = female ? (high ? .296 : short ? .236 : .275) : high ? .334 : short ? .226 : .269;
  let styles = bootFits.get(P);
  if (!styles) bootFits.set(P,styles=new Map());
  if (styles.has(rise)) return styles.get(rise);
  const Q=P.clone();
  const hem=hemHeight(id,female), limit=Math.max(rise+.047,hem+.068);
  const drop=Math.max(0,hem-(rise-.032));
  for(let i=0;i<P.count;i++) {
    const y=P.getY(i);
    if(y>=limit) continue;
    const x=P.getX(i), z=P.getZ(i), taper=1-smooth(y,hem,limit);
    const fitted=y-drop*taper;
    const amount=1-smooth(fitted,rise-.016,limit);
    const cx=Math.sign(x)*mix(.117,.098,smooth(y,.207,.302));
    const cz=mix(-.017,.009,smooth(y,.207,.302));
    Q.setXYZ(i,mix(x,cx,amount*.40),fitted,mix(z,cz,amount*.42)-.009*amount);
  }
  styles.set(rise,Q);
  return Q;
}

// The sea, buckle and low boots use the same six-box fittings. In the source
// assets the buckle was bent with the shoe last, leaving the lower rail
// floating and the top one buried. Re-seat a rigid frame against the local
// slope of the leather. Reuse the original UVs, colours, skin and indices.
export function seatBootBuckles(geo,id) {
  if (!['boots_sea','boots_buckle','shoes_buckle'].includes(id)) return;
  const {position:P,_gearpart:part}=geo.attributes;
  if (!part || !geo.index) return;
  const hardware=[];
  for(let i=0;i<P.count;i++) if(part.getX(i)===6)hardware.push(i);
  if(hardware.length!==96)return;
  const ix=geo.index.array;
  const a=new THREE.Vector3(), b=a.clone(), c=a.clone(), ray=new THREE.Ray(), hit=a.clone();
  ray.direction.set(0,0,-1);
  function surface(x,y) {
    ray.origin.set(x,y,1);
    let depth=-Infinity;
    for(let i=0;i<ix.length;i+=3) {
      if(part.getX(ix[i])===6)continue;
      a.fromBufferAttribute(P,ix[i]);
      b.fromBufferAttribute(P,ix[i+1]);
      c.fromBufferAttribute(P,ix[i+2]);
      if(ray.intersectTriangle(a,b,c,false,hit)) depth=Math.max(depth,hit.z);
    }
    return depth;
  }
  for(const start of [0,48]) {
    let x=0,y=0;
    for(let i=start;i<start+48;i++) {
      x+=P.getX(hardware[i])/48;
      y+=P.getY(hardware[i])/48;
    }
    const z=surface(x,y), dx=(surface(x+.020,y)-surface(x-.020,y))/.040;
    const dy=(surface(x,y+.014)-surface(x,y-.014))/.028;
    if(!Number.isFinite(dx+dy+z) || z<=0)continue;
    const w=id==='boots_sea' ? .019 : .022, h=.014;
    // A leather pad behind the frame, two rails, two sides and the pin.
    const boxes=[[0,0,w,h,-.016,.002],[0,-h,w,.002,-.007,.006],
      [0,h,w,.002,-.007,.006],[-w,0,.002,h,-.007,.006],
      [w,0,.002,h,-.007,.006],[0,0,.0015,h,.001,.005]];
    boxes.forEach(([u,v,rx,ry,back,front],box)=>{
      const corner=[[-1,-1,back],[1,1,back],[1,-1,back],[1,1,front],
        [1,-1,front],[-1,-1,front],[-1,1,front],[-1,1,back]];
      corner.forEach(([sx,sy,r],k)=>{
        const U=u+sx*rx,V=v+sy*ry;
        P.setXYZ(hardware[start+box*8+k],x+U,y+V,z+U*dx+V*dy+r);
      });
    });
  }
  geo.computeVertexNormals();
}
