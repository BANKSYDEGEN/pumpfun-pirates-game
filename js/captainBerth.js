import * as THREE from 'three';

// The berth, drawers and sea chest share the cabin's timber and textile batches.
// All measurements are in metres from the inside face of the stern windows.
export function buildBerth({ add, box, lite }, { half, length }) {
  const { sin, cos, PI, exp, sqrt, pow, abs, min, max } = Math;
  const width = min(1.22, half - 0.68), x = half - 0.02 - width / 2;
  const inside = x - width / 2;
  const head = 0.24 + min(0.55, max(0, length - 3.25) * 0.18);
  const span = 2.13, foot = head + span, z = head + span / 2;

  // Curved surfaces use a regular weave in UV space and a continuous normal
  // field. Adjacent bands sample the same surface at their common seam.
  function cloth(key, cols, rows, sample, flip = false) {
    const p = [], uv = [], idx = [];
    for (let j = 0; j <= rows; ++j) for (let i = 0; i <= cols; ++i) {
      const u = i / cols, v = j / rows, a = p.length / 3, b = a - cols - 1;
      p.push(...sample(u, v));
      uv.push(u, v);
      if (i && j) {
        if (flip) idx.push(b-1,b,a, b-1,a,a-1);
        else idx.push(b-1,a,b, b-1,a-1,a);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(key, g, [0, 0, 0]);
  }

  // Raised plinth and pull-out drawers face the open aisle.
  box('ebony', x,0.031,z, width-0.09,0.062,span-0.09);
  box('walnut', x,0.211,z, width-0.042,0.308,span-0.052);
  box('teak', x,0.366,z, width-0.01,0.048,span-0.012);
  box('ebony', x,0.337,z, width-0.018,0.012,span-0.024);
  for (const dz of [-0.646,0,0.646]) {
    box('teak', inside+0.012,0.205,z+dz, 0.036,0.224,0.626);
    if (!lite) {
      box('walnut', inside-0.007,0.205,z+dz, 0.012,0.168,0.566);
      box('brass', inside-0.017,0.223,z+dz, 0.014,0.051,0.095);
      add('brass', new THREE.TorusGeometry(0.036,0.006,5,12),
        [inside-0.025,0.188,z+dz], [0,PI/2,0]);
    } else box('brass', inside-0.017,0.211,z+dz,0.022,0.031,0.091);
  }

  // High, softly crowned headboard, lower foot and outboard lee rail.
  box('walnut', x+width/2-0.038,0.50,z,0.045,0.275,span-0.07);
  for (const end of [head,foot]) {
    const aft = end === head, depth = aft ? end+0.037 : end-0.037;
    const h = aft ? 0.714 : 0.511;
    box('walnut', x,(0.35+h)/2,depth,width-0.066,h-0.35,0.048);
    if (!lite) {
      const edge = (u,v) => {
        const a = 2*u-1;
        const crown = (aft ? 0.080 : 0.024) * (1+cos(PI*a))/2;
        return [x+a*(width/2-0.035), h+crown, depth+(v-0.5)*0.065];
      };
      cloth('teak',12,1,edge);
      // A narrow line of metal follows the curved outside of each crest rail.
      const faceZ = aft ? 1 : -1;
      cloth('brass',12,1,(u,v) => {
        const [xx,yy,zz] = edge(u,(faceZ+1)/2);
        return [xx,yy-0.011-v*0.006,zz+faceZ*0.001];
      },faceZ < 0);
      for (const face of [-1,1]) {
        cloth('teak',12,1,(u,v) => {
          const [xx,yy,zz] = edge(u,(face+1)/2);
          return [xx, yy-(yy-h+0.025)*v, zz];
        }, face < 0);
      }
    }
    for (const sx of [-1,1]) {
      const xx = x+sx*(width/2-0.042);
      box('walnut', xx,h/2,depth, 0.071,h,0.071);
      if (lite) continue;
      const finial = [[0.035,0],[0.035,0.012],[0.022,0.022],[0.031,0.043],
        [0.024,0.061],[0.001,0.069]];
      add('walnut',new THREE.LatheGeometry(finial.map(v=>new THREE.Vector2(...v)),8),[xx,h,depth]);
      box('brass',xx,h-0.008,depth,0.073,0.016,0.073);
    }
  }

  // Fitted linen. The exposed part of the mattress curves down around the piping.
  const wide = width/2-0.074;
  box('ivory', x,0.435,z-0.063, wide*2-(lite?0.17:0.081),0.099,span-0.334,[0,0,0],lite ? 0 : 0.031);
  cloth('ivory',lite?6:14,lite?3:8,(u,v) => {
    const a=2*u-1, b=0.734*v-1;
    const roll = pow(a,10) + pow(b,10);
    return [x+a*(wide-(lite?0.084:0.037))*(1-0.051*pow(b,8)),
      0.517 - 0.122*roll + 0.004*sin(17*a+4*b)*cos(7*b), z+b*(span/2-0.076)];
  });

  // The seam follows a slightly skewed pillowcase, with folds concentrated
  // along the edges and a shallow head depression near its centre.
  for (const face of [1,-1]) {
    const pillowWidth = min(0.393,wide-0.042);
    cloth('ivory',lite?6:16,lite?4:10,(u,v) => {
      const a = 2*u-1, b = 2*v-1;
      const loft = pow(max(0,(1-a*a)*(1-b*b)),0.56);
      const dent = 0.026*exp(-7*(a*a+b*b));
      const pleats = 0.033*(1-loft)*sin(24*a+2*b)*sin(7*b-4*a);
      return [x+a*pillowWidth*(1-0.10*b*b)+0.018*b,
        0.565+0.014*a+face*loft*(face===1 ? 0.119-dent+pleats : 0.073),
        head+0.345+b*(0.232-0.022*a*a)-0.026*a];
    },face<0);
  }

  // Crosswise drape, biased folds and two narrow woven stripes at the foot.
  // The turnover at the head is raised on the outside, rolled over and tucked.
  function cover(u,v) {
    const a=2*u-1, f=abs(a);
    const roll = max(0,(f-0.77)/0.23);
    const ridge = 0.029*exp(-pow((v-0.031)/0.034,2)) - 0.013*exp(-pow((v-0.079)/0.022,2));
    const waves = sin(12*a+7*v+sin(8*v))*0.016 + sin(5*a-14*v)*0.011
      + cos(26*a+21*v)*0.007 + sin(45*v+6*a)*0.010*roll;
    const tuck = pow(v,16);
    return [x+(wide+0.040)*a*(1-0.025*roll*roll-0.008*tuck),
      0.563 + ridge + waves - 0.160*roll*roll - 0.104*tuck*(1-roll*roll),
      head+0.594+v*(span-0.684)+(1-v)*(0.033*sin(4*a)-0.028*a)];
  }
  const bands = lite ? [[0,0.78,5],[0.78,0.84,1],[0.84,1,2]] :
    [[0,0.758,19],[0.758,0.77,1],[0.77,0.794,1],[0.794,0.832,1],[0.832,1,6]];
  bands.forEach(([from,to,rows],i) => {
    cloth(i%2?'ivory':'blue',lite?8:18,rows,(u,v)=>cover(u,from+(to-from)*v));
  });
  cloth('blue',lite?8:18,lite?1:4,(u,v) => {
    const [xx,yy,zz] = cover(u,0);
    return [xx,yy-v*0.064,zz-sin(v*PI)*0.025];
  });

  // Cambered sea chest. Leather straps follow the same arc as the lid.
  const d = min(0.55,length-foot-0.275);
  if (d < 0.31) return;
  // The compact berth keeps the real wardrobe chest but fits a slimmer
  // case hard against the bed-side wall to clear the nearby hatch lip.
  const trim=half<2.23?.29:0;
  const cx=x+trim/2,cz=foot+.08+d/2,w=width-.10-trim;
  box('walnut', cx,0.173,cz,w,0.346,d);
  box('ebony', cx,0.036,cz,w+0.022,0.05,d+0.015);
  box('teak',cx,0.342,cz,w+0.018,0.034,d+0.015);
  function lid(u,v) {
    return [cx+(u-0.5)*w,0.356+0.098*(1-(2*v-1)**2),cz+(v-0.5)*d];
  }
  cloth('walnut',1,lite?4:12,lid);
  for (const sx of [-1,1]) {
    cloth('teak',1,lite?4:12,(u,v) => {
      const [xx,yy,zz] = lid((sx+1)/2,v);
      return [xx,0.345+(yy-0.345)*u,zz];
    },sx>0);
    const strap = cx + sx*w*0.34;
    cloth('leather',1,lite?4:12,(u,v) => {
      const [,yy,zz] = lid(u,v);
      return [strap+(u-0.5)*0.063,yy+0.007,zz];
    });
    for (const s of [-1,1]) {
      box('leather',strap,0.192,cz+s*d/2,0.063,0.337,0.018);
      if (!lite) for (const y of [0.076,0.316]) {
        add('brass',new THREE.CylinderGeometry(0.012,0.012,0.012,8),[strap,y,cz+s*(d/2+0.013)],[PI/2,0,0]);
      }
    }
    if (!lite) {
      for (const sign of [-1,1]) {
        const px=cx+sx*(w/2-0.021), pz=cz+sign*(d/2-0.019);
        box('brass',px,0.299,pz+sign*0.019,0.063,0.068,0.011);
        box('brass',px+sx*0.021,0.299,pz,0.011,0.068,0.057);
        box('brass',px,0.092,pz+sign*0.019,0.063,0.059,0.011);
        box('brass',px+sx*0.021,0.092,pz,0.011,0.059,0.057);
      }
      box('iron', cx+sx*w/2,0.225,cz,0.024,0.05,0.143);
      add('brass',new THREE.TorusGeometry(0.051,0.009,5,14),
        [cx+sx*(w/2+0.018),0.179,cz], [0,PI/2,0]);
    }
  }
  box('brass',cx,0.295,cz+d/2+0.010,0.103,0.154,0.025);
  if (!lite) box('ebony',cx,0.268,cz+d/2+0.025,0.017,0.042,0.008);
}
