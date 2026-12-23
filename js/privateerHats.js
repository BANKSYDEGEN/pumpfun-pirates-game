// Millinery cut in the same bind space as the jackets. The dome clears the
// full hair sculpt, including the forelock and the male's outlying curls.
// Zero hem weight keeps the decoration out of the cloth coverage test.
export function privateerHat({ cut, female, low, detail=false, bones, panel, cord, stud }) {
  if (bones.head == null || !Number.isInteger(cut) || cut < 0 || cut > 3) return;
  const {sin,cos,abs,PI} = Math, tau=2*PI, skin=[bones.head];
  const size=female ? .92 : 1, level=female ? 1.198 : 1.157, center=female ? .003 : -.018;
  const n=low ? 24 : 36;
  const gold='#edb548', silk='#ffe99c', bone='#fff1cf', ink='#151323', cherry='#cc2636';
  const admiral=cut===0, jade=cut===1, raider=cut===2, pearl=cut===3;
  const felt=['#172b50','#08786f','#25202a','#faebcd'][cut];
  const binding=[cherry,'#91394b','#a72538','#16478e'][cut];
  const pos=(x,y,z)=>[size*x, level+size*y, center+size*z];
  const pt=(x,y,z,dye,shade=1)=>({p:pos(x,y,z),skin,dye,shade,edge:0});
  // Small pearls, rivets and highlights need only a few facets.
  function bead([x,y,z],r,dye) {
    panel(low ? 4 : 6,low ? 2 : 3,(u,t)=>{
      const a=tau*u, b=(t-.5)*3.06, w=r*cos(b);
      return {p:[x+w*sin(a), y+r*sin(b), z+w*cos(a)],skin,dye,shade:.90+.16*sin(b),edge:0};
    });
  }
  const point=(x,y,z,r,dye)=>bead(pos(x,y,z),r*size,dye);
  const welt=(steps,at,r,dye)=>cord(steps,at,r*size,dye);
  // The hat block rounds off near the top. Soft pinches are pressed into
  // the top of the corsair's crown. The regent wears gathered silk instead.
  function block(a,t,d=0) {
    const k=t*(PI*.5-.000001), pleat=pearl ? .011*cos(14*a+1.6*t) : 0;
    const r=(.315+.028*sin(PI*t)*(pearl ? 1 : .17)+pleat+d)*cos(k)**.68;
    const dent=jade ? .036*t**5*(1-.44*sin(PI*t)*cos(a*2)) : 0;
    return pt(r*sin(a),.308*sin(k)-dent+.012*cos(a)*cos(k),r*cos(a),felt,
      .58+.36*sin(k)+.06*sin(5*a)*cos(k)+pleat*7);
  }
  panel(n,low ? 6 : 9,(u,t)=>block(tau*u,t));
  // A lined lip returns into the hair. Its inner edge lies underneath
  // the sculpt, so no horizon is visible looking up past the eyebrows.
  panel(n,2,(u,t)=>{
    const a=tau*u, r=.178+.137*t;
    return pt(r*sin(a),.012*cos(a)*t-.008*sin(t*PI),r*cos(a),felt,.37+.26*t);
  });

  // Bevelled, faceted stones and their metal settings on a front-facing
  // mount. One light facet stays visible on the unlit phone material.
  function cabochon(x,y,z,w,h,dye,count=10) {
    const radii=[1,.94,.64,.003], depth=[0,.009,.019,.022];
    panel(count,3,(u,t,j)=>{
      const a=tau*u+.15, r=radii[j];
      return pt(x+w*r*sin(a),y+h*r*cos(a),z+depth[j],dye,.64+.17*t+.4*cos(a+.8));
    },true,true);
    if(!low) point(x-w*.33,y+h*.38,z+.019,.0048,'#fffcec');
  }
  // Two curved vanes meet at a raised shaft. Slits and swept tips are
  // built into the edges instead of a transparent feather texture.
  function plume(path,width,colors) {
    const steps=low ? 10 : 25;
    for(const side of [-1,1]) panel(low ? 1 : 3,steps,(u,t,j)=>{
      const [x,y,z]=path(t), a=path(t-.001), b=path(t+.001);
      const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
      const slit=(!low && (j+(side===1?1:0))%5===2) ? .44 : 0;
      const fan=width*(.015+sin(t*PI)**.67)*u*(1-slit*u*u);
      const up=.34*fan, cross=side*fan;
      return pt(x+(dx*up-dy*cross)/len,y+(dy*up+dx*cross)/len,
        z+fan*(.28-.56*u)+.002*cos(j*PI)*u, colors[side>0 ? 0 : 1],
        (.72+.32*u+.17*sin(t*PI))*(1-slit*.32));
    },false,side>0);
    welt(steps,t=>{const [x,y,z]=path(t);return pt(x,y,z+.005);},.0031,colors[2]);
  }

  if(pearl) {
    const wrap=(a,t)=>{
      const y=.040+.097*t+.046*cos(a*2-.36)+.022*sin(a);
      const r=.341-.011*t+.012*sin(t*tau)-.026*y;
      return pt(r*sin(a),y,r*cos(a),binding,.69+.28*sin(PI*t)+.14*sin(tau*t));
    };
    panel(n,low ? 3 : 6,(u,t)=>wrap(tau*u,t));
    // Turn both bound edges into the gathered silk, including the
    // narrow exposed seam along the back of the headdress.
    for(const k of [0,1]) {
      const seam=(u,t)=>{
        const a=tau*u, v=wrap(a,k), f=t<.6 ? 1.023+.01*t : .78;
        v.p[0]*=f; v.p[2]=center+(v.p[2]-center)*f;
        v.p[1]+=size*(2*k-1)*(t*2-1)*.008;
        v.shade=t===.5 ? 1.2 : .72; v.dye=gold;
        return v;
      };
      panel(n,2,seam,true,k===0);
    }
    // A second fold of the wrapping crosses the blue band.
    panel(n,low ? 3 : 5,(u,t)=>{
      const a=tau*u, y=.093+.065*t-.042*cos(a*2-.36)-.018*sin(a);
      const r=.345+.019*sin(PI*t)-.036*t*t;
      return pt(r*sin(a),y,r*cos(a),felt,.63+.38*sin(PI*t)+.055*sin(14*a));
    });
    plume(t=>[.013+.163*t*t,.116+.34*t-.13*t*t,.336-.148*t*t],
      .060,['#2868b4','#153566',silk]);
    const beads=low ? 6 : 11;
    for(const s of [-1,1]) {
      const strand=t=>{
        const a=s*(.127+1.1*t), r=.367-.017*t**6;
        return pt(r*sin(a),.101-.075*sin(t*PI)+.017*t,r*cos(a));
      };
      welt(beads,strand,.0039,gold);
      for(let j=1;j<=beads;j++) bead(strand(j/beads).p,(low ? .022 : .016)*size,bone);
    }
    cabochon(0,.117,.363,.081,.110,gold,8);
    cabochon(0,.117,.385,.059,.086,'#255aa1',8);
    point(0,.006,.379,.020,bone);
    return;
  }

  // Sweep the brim into two wings, a cavalier's upturned side, or a
  // three-cornered silhouette. All ribbons follow the actual folded lip.
  function brim(a,t,d=0) {
    const s=sin(a), c=cos(a), curve=sin(PI*t);
    let x,z,y;
    if(admiral) {
      const horn=abs(s)**4;
      x=.313+.155*t+.012*curve;
      z=.313+.004*t+.038*curve+.011*horn;
      y=(.294-.202*s*s-.04*horn+.026*horn**5)*t;
    } else if(jade) {
      const lift=((1+s)/2)**5;
      x=.312+(.15-.143*lift)*t+.031*lift*curve;
      z=.312+.098*t;
      y=t*(.034*sin(2*a-.9)+.012)+(.25*lift-.016)*t*t;
    } else {
      const horn=.5-.5*cos(3*a);
      x=z=.315+(.012+.113*horn**3)*t+.043*curve;
      y=t*(.293-.195*horn**.82);
    }
    return pt((x+d)*s,y+.012*c,(z+d)*c,felt,.49+.47*t+.046*cos(5*a+t));
  }
  panel(n,low ? 4 : 8,(u,t)=>brim(tau*u,t));
  const trim=raider ? '#cf944a' : gold;
  welt(n,t=>brim(tau*t,1),jade ? .007 : .011,trim);
  if(jade) {
    function sash(u,t) {
      const a=tau*u, k=.032+.171*t+.026*sin(a), v=block(a,k,.007+.007*sin(t*PI));
      v.dye=binding; v.shade=.82+.21*sin(t*PI); return v;
    }
    panel(n,low ? 2 : 5,sash);
    if(!low) welt(n,t=>sash(t,.95),.0036,gold);
    plume(t=>[.205+.18*t+.094*t*t,.115+.58*t-.389*t*t,.246-.284*t*t],
      .065,[bone,'#e6b562','#fffbd9']);
    plume(t=>[.215+.23*t,.117+.365*t-.31*t*t,.252-.069*t*t],
      .041,['#a5203f','#e1424d',gold]);
    point(.211,.117,.253,.040,gold);
    point(.211,.117,.278,.023,'#106754');
    return;
  }
  panel(n,2,(u,t)=>{
    const v=brim(tau*u,.807+.119*t,.004+.003*sin(PI*t));
    v.dye=binding; v.shade=.8+.22*t; return v;
  });
  if(!low) welt(n,t=>brim(tau*t,.8,.006),.0039,trim);
  if(admiral) {
    // Pleated scarlet cockade with eight alternating compass points.
    stud(pos(0,.137,.365),skin,.043*size,binding);
    panel(low ? 24 : 40,2,(u,t,j,i)=>{
      const a=tau*u,r=(.037+.065*t)*(i%2 ? .93 : 1);
      return pt(r*sin(a),.137+r*cos(a),.375-.009*t+(i%2 ? 0 : .011),cherry,
        (i%2 ? .57 : .91)+.12*t);
    },true);
    panel(16,2,(u,t,j,i)=>{
      const a=tau*u, r=.002+(.05+.027*(i%4===0 ? 1 : 0)-(i%2 ? .023 : 0))*t;
      return pt(r*sin(a),.137+r*cos(a),.406-.022*t,gold,i%2 ? .73 : 1.26);
    },true);
    point(0,.137,.405,.019,silk);
    if(!low) for(const side of [-1,1]) for(let i=0;i<3;i++) {
      const v=brim(side*(.41+.21*i),.62,.006);
      bead(v.p,.007*size,gold);
    }
    return;
  }
  if(detail&&!low){
    // Flat-front enamel skull badge; the exact shipped image is projected
    // by the Ultra material on this dark center, not on adjacent hair.
    const rings=[[.096,.079,.363,gold],[.091,.074,.374,silk],[.084,.069,.379,ink],[.001,.001,.379,ink]];
    panel(36,3,(u,t,j)=>{
      const a=tau*u,[x,y,z,dye]=rings[j];
      return pt(x*sin(a),.144+y*cos(a),z,dye,.89+.11*cos(a));
    },true,true);
    return;
  }
  // Raised ivory death's head and crossbones. The eye sockets and
  // separated teeth remain legible when the model drops to low detail.
  for(const side of [-1,1]) {
    const boneAt=t=>pt(.117*(2*t-1),.122+.051*side*(2*t-1),.379-.029*(2*t-1)**2);
    welt(low ? 4 : 8,boneAt,.010,bone);
    for(const t of [0,1]) for(const dr of [-1,1]) {
      const [x,y,z]=boneAt(t).p;
      bead([x-dr*side*.005*size,y+dr*.009*size,z],.012*size,bone);
    }
  }
  stud(pos(0,.15,.361),skin,.046*size,bone);
  cabochon(0,.15,.377,.075,.064,bone,low ? 10 : 16);
  for(const side of [-1,1]) cabochon(side*.031,.148,.396,.019,.021,ink,8);
  cabochon(0,.119,.399,.009,.012,ink,4);
  for(const k of [-1,0,1]) cabochon(k*.022,.09,.382,.010,.021,bone,6);
}
