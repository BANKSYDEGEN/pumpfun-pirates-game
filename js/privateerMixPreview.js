// Native player wardrobe. All distances are in the two V7 meshes' bind space.
// A pattern is shared by all pirates with that skeleton. Only its dye buffer
// and draw index belong to the individual wearer.
import * as THREE from 'three';
import {sleeveV9} from './pirateV9.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { singletShorts } from './trouserFit.js';

import { privateerStyle } from './privateerStyles.js';
import { privateerHat } from './privateerHats.js';
import { privateerTrim } from './privateerTrims.js';

const patterns = new Map();
// Costumes include accessories. Limit retained templates when cycling looks
// on a phone. Worn meshes keep references to their own buffers as usual.
const costumeCache = new Map();
const MAX_COSTUMES = 8;
const { sin, cos, abs, PI } = Math;
const tau = 2 * PI;
const { lerp, smoothstep } = THREE.MathUtils;
const TOPS = new Set(['shirt', 'suit', 'cloth_coat', 'cloth_tshirt', 'cloth_tank', 'cloth_singlet']);
const SHIRT = 7, COAT = 2, TRIM = 3;
const cream = '#f4eddd', brass = '#e3ac4b', thread = '#f6d183';
const dyes = { [COAT]: 'coat', [TRIM]: 'accent', [SHIRT]: 'shirt' };

// One continuous panel between each pair of rows. Shared rings keep the
// seams closed as the skeleton bends. Duplicate a ring only for a sharp
// change in colour, such as a stripe or the folded edge of a cuff.
function pattern(female, names, id, low, style, withHat, piece = null, choice = 0, detail=false, v9=false, hand="R") {
  const admiral = style?.cut === 0, jade = style?.cut === 1;
  const raider = style?.cut === 2, pearl = style?.cut === 3;
  const metal = style?.braid || brass, silk = style?.piping || thread;
  const tank = id === 'cloth_tank', singlet = id === 'cloth_singlet';
  const tee = id === 'cloth_tshirt', linen = id === 'shirt';
  const captain = id === 'suit', coat = captain || id === 'cloth_coat';
  const sleeveless = tank || singlet, striped = tee || (coat && !captain && !style);
  const colors = new Map();
  const pos = [], col = [], joints = [], weights = [], tint = [], hem = [], faces = [];
  const bones = Object.fromEntries(names.map((n,i) => [n.replace(/\W/g,''), i]));
  const root = bones.root, spine = bones.spine;
  const waist = female ? .645 : .570;
  const neck = female ? .859 : .809;
  const n = low ? 24 : 48;
  function vertex({p, skin, dye, shade = 1, edge = .04}) {
    const tag = typeof dye === 'number' ? dye : -1;
    if (!colors.has(dye)) colors.set(dye, new THREE.Color(tag < 0 ? dye : '#ffffff'));
    const c = colors.get(dye);
    col.push(c.r*shade,c.g*shade,c.b*shade);
    pos.push(...p); tint.push(tag); hem.push(edge);
    const [j0,j1 = 0,w = 1,j2 = 0,w2 = 0] = skin;
    joints.push(j0,j1,j2,0); weights.push(w,Math.max(0,1-w-w2),w2,0);
  }
  function panel(cols, rows, point, loop = true, reverse = false) {
    const start = tint.length, count = loop ? cols : cols + 1;
    for (let j=0;j<=rows;j++) for (let i=0;i<count;i++) {
      vertex(point(i/cols,j/rows,j,i));
      if (j && i<cols) {
        const a = start+(j-1)*count+i, b = start+(j-1)*count+(i+1)%count;
        if (reverse) faces.push(a,a+count,b, b,a+count,b+count);
        else faces.push(a,b,a+count, b,b+count,a+count);
      }
    }
  }
  function torsoSkin(y) {
    return [spine,root,lerp(female ? .6 : .8,1,smoothstep(y,waist,waist+.09))];
  }
  // Cross sections measured at the waist, ribs, chest, shoulder and collar.
  // The center of the female thorax sits farther forward on her skeleton.
  const profile = female ? [
    [.600,.109,-.055,.119],[.630,.117,-.059,.126],[.649,.132,-.071,.141],
    [.671,.129,-.078,.142],[.702,.137,-.085,.153],[.738,.145,-.093,.165],
    [.762,.146,-.100,.157],[.794,.152,-.104,.128],[.824,.148,-.096,.104],
    [.843,.137,-.080,.089],[.864,.074,-.061,.068],
  ] : [
    [.530,.124,-.083,.123],[.555,.132,-.093,.131],[.578,.147,-.102,.144],
    [.608,.146,-.104,.142],[.651,.158,-.114,.139],[.683,.170,-.119,.134],
    [.724,.182,-.121,.125],[.757,.187,-.112,.112],[.782,.177,-.099,.093],
    [.798,.146,-.086,.073],[.815,.079,-.068,.060],
  ];
  function section(y) {
    let i=1;
    while (i<profile.length-1 && y>profile[i][0]) i++;
    const a=profile[i-1], b=profile[i], t=THREE.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1);
    return [lerp(a[1],b[1],t),lerp(a[2],b[2],t),lerp(a[3],b[3],t)];
  }
  function chest(a,y,pad=0) {
    const [rx,back,front]=section(y), s=sin(a), c=cos(a);
    const t = smoothstep(y,waist-.01,waist+.045)*(1-smoothstep(y,neck-.12,neck));
    const folds = t*(.0034*sin(9*a + y*12)+.0025*sin(16*a-y*19)+.0018*sin(y*92+2*cos(a*3)));
    // Rounded rectangular section gives the shirt ease at the sides of the chest.
    const d=pad+folds;
    return [(rx+d)*s,y,(front+back)*.5+((front-back)*.5+d)*c*(1+.24*s*s)];
  }
  function collar(a) {
    const c=cos(a), side=abs(sin(a));
    return neck-.014-(c>0 ? (linen ? .069 : tee ? .039 : .033) : .003)*
      (1-smoothstep(side,0,.65));
  }
  const start = waist-.031;
  // Each pair of shoulder straps meets over the shoulder, front and
  // back at the same two points. The intervening edge is the armhole.
  // Each row gives half-width, height, and front/back depths.
  const strap = female ? [
    [0,.797,.138,-.109],[.036,.802,.134,-.104],[.058,.826,.106,-.092],
    [.063,.871,-.002,-.002],[.112,.865,-.002,-.002],[.119,.792,.084,-.074],[.135,.748,.021,.021]
  ] : [
    [0,.710,.142,-.122],[.046,.726,.139,-.118],[.068,.754,.129,-.113],
    [.078,.829,-.012,-.012],[.133,.825,-.012,-.012],[.141,.737,.085,-.099],[.158,.681,.004,.004]
  ];
  function armhole(a,t,lift) {
    const front=cos(a)>0, k=Math.asin(Math.min(1,abs(sin(a))))*12/PI;
    const i=Math.min(5,Math.floor(k)), A=strap[i], B=strap[i+1];
    const at=j=>lerp(A[j],B[j],k-i);
    const yTop=at(1)+(1-smoothstep(k,0,3))*(front ? (singlet ? -.011 : 0) : .037);
    // Wrap the last third in an arc over the shoulder so the upright
    // threads reach the back without passing through the arm or undershirt.
    const over=smoothstep(k,1.6,3)*(1-smoothstep(k,4,5.4));
    const v=THREE.MathUtils.clamp((t-.62)/.38,0,1);
    const y=lerp(start,yTop,t+.38*over*(sin(v*PI*.5)-v));
    const p=chest(a,y,lift-.011*(1-smoothstep(y,waist-.025,waist+.006))), w=smoothstep(t,.44,.89);
    p[0]=lerp(p[0],Math.sign(sin(a))*(at(0)+lift*abs(sin(a))),w);
    const z=at(front ? 2 : 3);
    const arch=(front ? 1 : -1)*(female ? .106 : .115)*cos(v*PI*.5);
    p[2]=lerp(lerp(p[2],z,smoothstep(t,.66,1)),z+arch,smoothstep(t,.53,.80)*over);
    p[1]+=lift*w;
    if (!female) p[2]+=(front ? 1 : -1)*.012*sin(PI*t)*smoothstep(k,2,4)*(1-smoothstep(k,5,6));
    return {p,skin:torsoSkin(y),edge:Math.min(y-start,yTop-y),shade:.86+.10*sin(t*PI)};
  }
  function bodice(u,t,lift=0) {
    const a = tau*u;
    if(sleeveless) return armhole(a,t,lift);
    const top=collar(a), y=lerp(start,top,t);
    const p = chest(a,y,lift-.011*(1-smoothstep(y,waist-.025,waist+.006)));
    const shade=.71+.22*sin(t*PI)+.065*sin(9*a+y*13)+.045*cos(16*a-y*19);
    return {p,skin:torsoSkin(y),edge:Math.min(y-start,top-y),shade};
  }
  if (striped) {
    // Equal-height knit stripes, horizontal even at the curved neckline.
    const bands=14;
    for (let j=0;j<bands;j++) panel(n,2,(u,t)=>{
      const k=(j+t)/bands,top=collar(tau*u);
      const w=smoothstep(k,.54,1);
      const f=lerp(k*(neck-.045-start)/(top-start),k,w);
      return {...bodice(u,f), dye:j%2 ? cream : SHIRT};
    });
  } else panel(n,low ? 10 : 18,(u,t)=>{
    const a=tau*u;
    const dye=style ? style.vest : captain ? TRIM : singlet && abs(cos(a))<.14 ? brass : SHIRT;
    return {...bodice(u,t),dye};
  });

  // A rolled binding around the opening, including the racer straps.
  panel(n,3,(u,t)=>{
    const v=bodice(u,1-(1-t)*.061,.0015+.002*sin(PI*t));
    return {...v,dye:style ? metal : captain ? cream : singlet ? brass : SHIRT,shade:.68+t*.37};
  });
  // Piping and laces are sweeps around real curves, with the same weights
  // as their supporting panel. No decals that can separate during a pose.
  function cord(steps, fn, radius, dye) {
    const frame = new THREE.Vector3(), cross = new THREE.Vector3(), tangent = new THREE.Vector3();
    const at = t=>new THREE.Vector3(...fn(t).p);
    panel(low ? 4 : 6,steps,(u,t,j,i)=>{
      const v=fn(t);
      if (!i) {
        tangent.subVectors(at(Math.min(1,t+.001)),at(Math.max(0,t-.001))).normalize();
        frame.set(0,0,1);
        if (abs(tangent.z)>.92) frame.set(1,0,0);
        cross.crossVectors(tangent,frame).normalize(); frame.crossVectors(cross,tangent);
      }
      const p = new THREE.Vector3(...v.p).addScaledVector(frame,cos(tau*u)*radius).addScaledVector(cross,sin(tau*u)*radius);
      return {...v,p:p.toArray(),dye,edge:0};
    });
  }
  function stud(p,skin,r,dye=brass) {
    panel(low ? 6 : 10,4,(u,t)=>{
      const a=tau*u, b=(t-.5)*3.02;
      return {p:[p[0]+r*sin(a)*cos(b),p[1]+r*sin(b),p[2]+r*.65*cos(a)*cos(b)],skin,dye,edge:0};
    });
  }
  if (linen) {
    // A folded point on either side of the lacing.
    for (const side of [-1,1]) {
      panel(10,6,(u,t)=>{
        const a=side*(.14+u*1.55+t*(.55-u*.42));
        const y=collar(a)+.006-t*(.018+.033*(1-u));
        const p=chest(a,y,.006+.014*sin(t*PI)+.004*t);
        return {p,skin:torsoSkin(y),dye:SHIRT,edge:0,shade:.65+.39*sin(PI*t)+.13*t};
      },false,side>0);
    }
    const y0=collar(0)-.066;
    const lace=(s,t,d)=>{const y=y0+t*.066;return {p:chest(s*(.174+.064*t),y,d),skin:torsoSkin(y)};};
    for (const side of [-1,1]) {
      cord(10,t=>lace(side,t,.002),.0055,'#c6a77d');
      for(let i=0;i<=3;i++) {
        const v=lace(side,i/3,.007);
        stud(v.p,v.skin,.0063);
        if(i<3) cord(6,t=>lace(side*(1-2*t),(i+t)/3,.009+side*.0015),.0026,'#563521');
      }
    }
  }
  if (style) {
    // Dress the visible strip of waistcoat inside the lapels. Each detail
    // shares the underlying chest's spine/root weights.
    const centre = (a,y,d=.006) => ({p:chest(a,y,d),skin:torsoSkin(y)});
    if (admiral || raider) {
      for (let j=0;j<4;j++) {
        const y = waist+.029+j*.034, span=.24+j*.018;
        for (const side of [-1,1]) {
          const v=centre(side*span,y);
          stud(v.p,v.skin,.0067,metal);
        }
        if (admiral) {
          cord(8,t=>centre((t*2-1)*span,y-.007*sin(PI*t)),.0034,metal);
        } else if (j<3) {
          for (const sign of [-1,1]) cord(6,t=>centre(sign*(t*2-1)*(span+t*.018),y+.034*t,.008+sign*.0015),.003,'#d3ac7c');
        }
      }
    } else {
      // Three overlapping, gathered layers of linen below the throat.
      for(let j=0;j<3;j++) panel(low?10:22,4,(u,t)=>{
        const w=u*2-1, a=w*(.28+.06*j)*(1-.48*t);
        const y=neck-.142+.022*j+.052*t+.018*w*w-.004*cos(5*PI*w);
        const v=centre(a,y,.008+.008*j+.011*(1-t)+.005*cos(5*PI*w));
        return {...v,dye:cream,edge:0,shade:.78+.16*cos(5*PI*w)+.12*(1-t)};
      },false);
    }
  }
  if (coat) {
    // The lapels continue into the open split tails. Blend to the thigh on
    // either side, leaving the center seam halfway between the two legs.
    const opening=t=>.43+.18*smoothstep(t,.58,1)+.23*(1-smoothstep(t,0,.48));
    const beltT=.45;
    function outer(u,t,d=0) {
      const gap=opening(t), a=gap+(tau-2*gap)*u;
      const s=sin(a),c=cos(a);
      let end=waist-(female ? .185 : .139)-
        (captain ? (.102*(1-c)*.5+.064*abs(s))-.082*smoothstep(-c,.89,1) : 0);
      // Separate skirts: ceremonial split tails, a rounded high-low cut,
      // diagonal leather tabs, and a fluted frock with a scalloped hem.
      if (style) {
        const back=(1-c)*.5, length=(female ? .148 : .116)+(captain ? .048 : 0);
        if (admiral) end=waist-length-.14*back+.075*smoothstep(-c,.87,1);
        if (jade) end=waist-length+.041-.119*back+.032*c;
        if (raider) end=waist-length-.053*back+.044*s+.036*(1-abs(sin(a*5)));
        if (pearl) end=waist-length-.087*back+.016*cos(10*a);
      }
      const y=t<beltT ? lerp(end,waist,t/beltT) : lerp(waist,neck+.004,(t-beltT)/(1-beltT));
      const flare=1-smoothstep(y,end,waist+.037);
      const pad=.016+d+(captain ? .005 : 0);
      const p=chest(a,Math.max(waist+.004,y),pad);
      p[1]=y;
      p[0]+=s*flare*((female ? .056 : .062)+.005*cos(a*9));
      p[2]+=(c*.040-.033)*flare +.004*sin(a*11)*flare;
      if (style) {
        const sweep=flare*(pearl ? .035+.009*cos(10*a) : jade ? .014 : .006);
        p[0]+=s*sweep; p[2]+=c*sweep;
      }
      const thigh=flare*(captain ? .76 : .56);
      const share=smoothstep(s,-.44,.44);
      const skin=thigh>0 ? [spine,bones.thighR,1-thigh,bones.thighL,thigh*share] : torsoSkin(y);
      return {p,skin,edge:Math.min(t,1-t,u,1-u)*.4,shade:.65+.16*t+.083*sin(a*9+y*11)+.064*sin(15*a+y*4)+.08*cos(2*a)};
    }
    const edgeDye=style ? style.facing : captain ? brass : TRIM;
    panel(n,low ? 16 : 28,(u,t)=>({...outer(u,t),dye:COAT}),false);
    // Standing collar with a bound edge. At the back it follows the
    // existing neckline, clear of the braid, and falls away toward the chin.
    const standing=(u,t)=>{
      const v=outer(u,1-.042*(1-t),.003+.005*t);
      v.p[1]+=t*.026*smoothstep(Math.min(u,1-u),0,.16);
      v.p[0]*=1+.13*t;
      return v;
    };
    panel(n,5,(u,t)=>({...standing(u,t),dye:COAT,shade:.59+.39*t}),false);
    cord(n,t=>standing(t,1),.0031,style ? metal : edgeDye);
    if (style) {
      const m=low?24:56;
      panel(m,2,(u,t)=>({...outer(u,.025+.027*t,.003),dye:style.facing,shade:.86+.14*t}),false);
      for (const h of [.006,.055]) cord(m,u=>outer(u,h,.004),h<.01? .0038:.0025,metal);
      // Side vents picked out in embroidery along the back folds.
      for (const side of [-1,1]) {
        const u0=.5+side*.096;
        cord(low?6:14,t=>outer(u0+.028*side*t,.056+.38*t,.004),.0028,metal);
        const v=outer(u0+.028*side,.436,.005);
        stud(v.p,v.skin,.009,metal);
      }
      if (!low && (pearl || jade)) {
        for(let j=1;j<20;j++) {
          const v=outer(j/20,.085+.016*cos(j*PI),.004);
          stud(v.p,v.skin,pearl? .0058:.0044,pearl ? '#fff7e3' : metal);
        }
      }
    }
    panel(n,2,(u,t)=>({...outer(u,t*.027,.002),dye:edgeDye,shade:.88+t*.22}),false);
    for(const side of [1,-1]){
      const at=(u,t,pad)=>outer(side>0 ? u : 1-u,t,pad);
      if(detail){
        // Double-faced split tails, pointed pocket flaps and domed studs.
        // Sample the skirt at the very same angles so the fittings follow the leg.
        const border=metal, lining=edgeDye;
        const flank=(u,t,pad)=>at(.053+.099*u,.245+.039*u+.072*t-(raider ? .050 : jade ? .027 : .037)*(1-abs(2*u-1))*(1-t),pad);
        panel(low?4:10,3,(u,t)=>({...flank(u,t,.004+.003*sin(PI*t)),edge:0,dye:lining,shade:.63+.34*t}),false,side<0);
        cord(low?5:12,u=>flank(u,.03,.006),.0028,border);
        const clasp=flank(.5,.53,.010);
        stud(clasp.p,clasp.skin,.0074,border);
        if(!low){
          cord(32,u=>at(.018+.477*u,.061,.003),.0019,border);
          cord(10,u=>flank(u,1,.005),.0018,silk);
          for(let j=0;j<3;j++){
            const rivet=at(.451-j*.025,.153+.061*j,.006);
            stud(rivet.p,rivet.skin,.0048,border);
          }
        }
      }
      panel(4,24,(u,t)=>{
        const wide=style ? .018+.040*smoothstep(t,.44,.83)*(1-.49*smoothstep(t,.85,1)) : .010+(captain ? .036 : .018)*smoothstep(t,.48,.78)*(1-.54*smoothstep(t,.85,1));
        const v=at(wide*u,t,.003+.003*sin(u*PI));
        return {...v,dye:edgeDye,shade:.73+.26*sin(u*PI)};
      },false,side<0);
      cord(24,t=>at(.001,t,.004),style? .0036:.0024,silk);
      if (style) {
        cord(20,t=>at(.018+.040*smoothstep(t,.44,.83)*(1-.49*smoothstep(t,.85,1)),t,.005),.0031,metal);
        for(let i=0;i<4;i++) {
          const t=.53+i*.085, v=at(.064,t,.006);
          stud(v.p,v.skin,.0085,metal);
          if (admiral) {
            cord(8,u=>at(.063+.085*u,t-.016*sin(PI*u),.005),.0036,metal);
            const end=at(.148,t,.005);
            stud(end.p,end.skin,.006,silk);
          }
        }
        continue;
      }
      for(let j=0;j<(captain ? 4 : 3);j++){
        const v=at(captain ? .054 : .034,.53+j*.089,.006);
        stud(v.p,v.skin,captain ? .010 : .007);
      }
    }
    if (captain && !style) for (let j=0;j<4;j++) {
      const y=waist+.027+j*.035;
      stud(chest(0,y,.004),torsoSkin(y),.0065);
    }
  }
  if (!sleeveless) for (const side of [1,-1]) {
    const suffix=side===1 ? 'L' : 'R';
    const upper=bones['upperarm'+suffix], fore=bones['forearm'+suffix];
    const x0=female ? .090 : .106;
    const x1=female ? (tee ? .227 : linen ? .327 : .358) : (tee ? .258 : linen ? .315 : .346);
    function sleeve(u,t,d=0) {
      const x=lerp(x0,x1,t), a=tau*u;
      const bend=female ? smoothstep(x,.187,.352) : smoothstep(x,.125,.320);
      const cap=smoothstep(x,x0,x0+.063);
      const ease=(jade || pearl) ? (jade? .022:.015)*sin(PI*t)**2+.002*cos(10*a)*sin(PI*t) : linen ? .012*sin(PI*t)**2 : 0;
      const radius=(female ? .068 : .079)-.017*t+ease+.002*sin(t*22+cos(a)*2);
      const r=(radius+.003*(1-cap)+d)*(tee ? 1.05 : 1);
      const y=female ? .795-.010*t : .736-.018*t;
      if(v9){
        const q=sleeveV9(female,x,a,r,y);
        return {p:[side*x,q.y,(female ? -.010 : -.006)+q.z*side],
          skin:[upper,fore,q.arm,spine,q.spine],shade:.69+.18*cap+.08*cos(a)+.055*sin(22*t+cos(a)*2),edge:Math.min(.04,(1-t)*(x1-x0))};
      }
      const skin=[upper,fore,cap*(1-bend),spine,1-cap];
      return {p:[side*x,y+cos(a)*r,(female ? -.010 : -.006)+sin(a)*r*side],
        skin,shade:.69+.18*cap+.08*cos(a)+.055*sin(22*t+cos(a)*2),edge:Math.min(.04,(1-t)*(x1-x0))};
    }
    const segments=low ? 12 : 24;
    if(tee) {
      for(let i=0;i<5;i++) panel(segments,2,(u,t)=>({...sleeve(u,(i+t)*.2),dye:i%2 ? SHIRT : cream}));
    } else panel(segments,low ? 9 : 16,(u,t)=>({...sleeve(u,t),dye:jade ? cream : coat ? COAT : SHIRT}));
    // Rolled outer cuff, bound edge, and a short inner return hiding the cut.
    const width=tee ? .15 : .235;
    const cuffDye=raider ? '#512928' : coat ? TRIM : SHIRT;
    const rows=[[1-width,.001,.42],[1-width+.004,.011,.78],[1-width+.02,.013,1.05],
      [1-width+.038,.012,.82],[.942,.009,.96],[.960,.008,.74],[.976,.010,1.16],
      [.994,.008,.90],[1,.002,.68],[.995,-.013,.31]];
    panel(segments,rows.length-1,(u,t,j)=>{
      const [k,d,shade]=rows[j];return {...sleeve(u,k,d),dye:cuffDye,shade};
    });
    if(coat) {
      for (const k of [1-width+.02,.945]) cord(segments,u=>sleeve(u,k,k<.9 ? .012 : .009),.0038,style ? metal : captain ? brass : thread);
      const v=sleeve(side*.25,.875,.013);stud(v.p,v.skin,.0085);
    }
    if (style) {
      // Cuff insignia, puff sleeve ribbons and protective pauldrons are
      // parametric sections of the sleeve so no parts float on elbow bends.
      if (admiral || pearl) for(const k of [.66,.72]) {
        panel(segments,2,(u,t)=>({...sleeve(u,k+t*.031,.003),dye:metal,shade:.85+.18*t}));
      }
      if (jade) {
        for(const k of [.30,.61]) {
          panel(segments,3,(u,t)=>({...sleeve(u,k+t*.069,.003+.003*sin(t*PI)),dye:COAT}));
          cord(segments,u=>sleeve(u,k+.017,.006),.003,metal);
        }
      }
      if (raider) {
        for(let j=0;j<3;j++) {
          const k=.43-j*.117;
          const scale=(u,t)=>sleeve(u,k+.175*t+.034*cos(u*tau),.009+j*.005+.009*t);
          panel(segments,4,(u,t)=>({...scale(u,t),dye:j===1 ? '#91333b':'#433f4a',shade:.42+.58*t}));
          cord(segments,u=>scale(u,1),.004,metal);
          for(const u of [.02,.22,.82]) { const v=scale(u,.82);stud(v.p,v.skin,.0068,metal); }
        }
      }
    }
    if (style ? admiral || pearl : captain) {
      if (style) {
        const count=low ? 7 : 15;
        for(let j=0;j<count;j++) {
          const a=j*PI/(count-1), k=.35+.21*sin(a);
          const fringe=t=>{
            const v=sleeve(1.07*cos(a)/tau,k,.021+.006*t);
            // Upper arms rotate from the horizontal bind pose to hanging
            // by the sides, so the drops run along the arm, clear of the cuff.
            v.p[0]+=side*t*(.034+.009*sin(a)); v.p[1]+=.003*t;
            v.p[2]+=side*t*.014*cos(a);
            return v;
          };
          cord(3,fringe,.006,pearl ? cream : j%2 ? silk : metal);
          if(!low) { const v=fringe(1); stud(v.p,v.skin,.006,metal); }
        }
      }
      // Epaulette on the top of the sleeve. Its edge follows the arm
      // blend rather than pivoting on a second, rigid shoulder joint.
      panel(segments,4,(u,t)=>{
        const a=tau*u, k=.36+.21*sin(a), theta=1.07*cos(a)/tau;
        const v=sleeve(theta,k,.009+.015*t);
        return {...v,dye:brass,shade:.53+.52*t};
      },true,true);
      panel(segments,4,(u,t)=>{
        const a=tau*u, r=1-t*.996;
        return {...sleeve(1.07*cos(a)*r/tau,.36+.21*sin(a)*r,.024+.006*t),dye:brass,shade:1-t*.31};
      },true,true);
    }
  }
  if (piece === 'trim' || piece === 'hat') {
    for (const a of [pos,col,joints,weights,tint,hem,faces]) a.length=0;
    if (piece === 'trim' && choice) privateerTrim({addon:choice,cut:style.cut,female,low,detail,waist,neck,chest,torsoSkin,panel,cord,stud,bones,hand});
    if (piece === 'hat' && choice>=0) privateerHat({cut:choice,female,low,detail,bones,panel,cord,stud});
  } else if (style) {
    const cut = style.cut, addon = style.addon === 4 ? style.featured : style.addon;
    if (addon) privateerTrim({addon,cut,female,low,waist,neck,chest,torsoSkin,panel,cord,stud,bones});
    if (withHat) privateerHat({cut,female,low,bones,panel,cord,stud});
  }
  const g=new THREE.BufferGeometry();
  for (const [key,data,size] of [['position',pos,3],['color',col,3],['skinWeight',weights,4],['_tint',tint,1],['_hem',hem,1]])
    g.setAttribute(key,new THREE.Float32BufferAttribute(data,size));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
  g.setIndex(faces); g.computeVertexNormals();
  if (singlet) return mergeGeometries([g,singletShorts(female,names,low)]);
  return g;
}

export function tailoredTop(female,names,id,low,palette={}) {
  if (!TOPS.has(id)) return null;
  const available = new Set(names.map(n=>n.replace(/\W/g,'')));
  if (['root','spine','thighL','thighR','shinL','shinR','upperarmL','upperarmR','forearmL','forearmR']
    .some(b=>!available.has(b))) return null;
  const style = id==='suit' || id==='cloth_coat' ? privateerStyle(palette.style) : null;
  const withHat = style?.addon===4 && !palette.hideHat && available.has('head');
  const cache = style ? costumeCache : patterns;
  const detail=!!palette.atelier&&!low,v9=!!palette.v9&&!low;
  const key=[female,id,low,detail,v9,style ? palette.style : 0,withHat,...names].join('/');
  let source=cache.get(key);
  if (!source) source=pattern(female,names,id,low,style,withHat,null,0,detail,v9);
  if (style) {
    cache.delete(key);
    if (cache.size>=MAX_COSTUMES) cache.delete(cache.keys().next().value);
    palette={...palette, coat:style.coat, accent:style.facing, shirt:style.vest};
  }
  cache.set(key,source);
  const g=new THREE.BufferGeometry();
  for (const [k,a] of Object.entries(source.attributes)) g.setAttribute(k,a);
  g.setIndex(source.index);
  g.userData.cutPattern = source.attributes.position;
  if(detail){
    const fitKey=[female,id,low,false,v9,style ? palette.style : 0,withHat,...names].join('/');
    // Use the same undecorated shape to compute all body/hair coverage.
    // The visual pocket/stitch details must never change body visibility.
    const fit=cache.get(fitKey)||pattern(female,names,id,low,style,withHat,null,0,false,v9);
    if(style&&!cache.has(fitKey)&&cache.size>=MAX_COSTUMES)cache.delete(cache.keys().next().value);
    cache.set(fitKey,fit);
    g.userData.fitPattern=fit;
  }
  g.userData.sharedTop = true;
  const c=source.attributes.color.clone(), tags=source.attributes._tint;
  const dye={};
  for (const [tag,k] of Object.entries(dyes)) if (palette[k]!=null) dye[tag]=new THREE.Color(palette[k]);
  for (let i=0;i<c.count;i++) {
    const d=dye[tags.getX(i)];
    if(d)c.setXYZ(i,c.getX(i)*d.r,c.getY(i)*d.g,c.getZ(i)*d.b);
  }
  g.setAttribute('color',c); g.computeBoundingSphere();
  return g;
}

// QA-only independently bound mesh for a selected accessory; no account or wire state.
export function previewPiece(female,names,id,low,cut,piece,choice,detail=false,hand='R') {
  if (!['trim','hat'].includes(piece)) return null;
  if (piece==='hat' && (choice<0 || choice>3)) return null;
  if (piece==='trim' && (choice<1 || choice>7)) return null;
  return pattern(female,names,id,low,privateerStyle(13+5*cut),false,piece,choice,detail&&!low,false,hand);
}

// Cached independent visual patterns (never combine hats/addons into the coat).
const splitCache=new Map();
export function collectionPiece(female,names,id,low,cut,piece,choice,detail=false,hand='R'){
 const key=[female,low,detail,cut,piece,choice,hand,...names].join('/');
 let src=splitCache.get(key);if(!src){src=previewPiece(female,names,id,low,cut,piece,choice,detail,hand);if(!src)return null;
  if(splitCache.size>=32)splitCache.delete(splitCache.keys().next().value);splitCache.set(key,src);
 }
 const geo=new THREE.BufferGeometry();for(const [n,a] of Object.entries(src.attributes))geo.setAttribute(n,a);geo.setIndex(src.index);geo.userData.sharedTop=true;geo.computeBoundingSphere();return geo;
}
