import { VILLAGE_ON } from '../island/village.js';
import { HQ_CHANDELIERS, HQ_LANTERNS, HQ_LANTERN_Y } from './model.js';
// Shared low-poly geometry description: runtime + Blender approval renders use these exact parts.
import { HQ, HQ_LADDER, HQ_ROOF, HQ_OUTWORKS, HQ_TOWERS, HQ_PILLARS } from './site.js';
const stone = '#c9bfae', darkStone = '#8a837a', wood = '#4a3023', green = '#54d08a', roof = '#c8552e', gold = '#ffcd77', iron = '#2b2a28', flame = '#ffb347', candle = '#f3e6c4', bone = '#e8e0cc', mahog = '#5a2a1a', crimson = '#7a1d22';
export function hqNewParts() {
  // [post-hq-castle] BANKSY t261u: ONE hall over the whole footprint (lx -33..-4, lz -65..-30), pirate-fortress stone outside,
  // casino-style warm interior (mahogany wainscot, gilded beamed ceiling, iron chandeliers, painted light pools in render.js).
  const HQ_TRENCH_LAMPS=[]; const p = [], mat=c=>c===stone?11:c===darkStone?22:c===wood?26:c===roof?4:0;
  const B = (x,y,z,w,h,d,c,detail=false,ex) => p.push({ kind:'box', x,y,z,w,h,d,c,detail,mat:mat(c),...ex });
  const Cy = (x,y,z,r,r1,h,n,c,detail=false,ex) => p.push({ kind:'cyl', x,y,z,r,r1,h,n,c,detail,mat:mat(c),...ex });
  const Y=HQ.floor, TOP=Y+HQ.wallTop, CEIL=Y+HQ.ceil, X0=HQ.lx0, X1=HQ.lx1, Z0=HQ.lz0, Z1=HQ.lz1, CX=(X0+X1)/2, CZ=(Z0+Z1)/2, D=Z1-Z0;
  // Muted core faces behind the individual cut stones, also visible at distance.
  const dress='#817567',trim='#695d50';
  const HD=HQ.hillDoor, hz0=HD.lz-HD.w/2, hz1=HD.lz+HD.w/2;
  B(CX,Y-.03,CZ,28.8,.12,D-.6,'#5b3b26',false,{mat:26}); // dark oiled deck planks // one floor, wall to wall
  // ---- outer walls, full height (no rear mass: the back half is part of the hall) ----
  const WH=TOP-(Y-.6), WY=(TOP+Y-.6)/2;
  B(X0+.3,WY,CZ,.6,WH,D,stone); B(CX,WY,Z0+.3,X1-X0,WH,.6,stone);
  // Cut the parapet and its trim only above the ladder. The masonry below
  // the sill is continuous down to the footing, including on low detail.
  const mouth=HQ_LADDER.rung[1], a=mouth-HQ_LADDER.opening, b=mouth+HQ_LADDER.opening;
  const splitRim=(x,y,z,w,h,d,c,detail=false)=>{
    const start=z-d/2,end=z+d/2;
    B(x,y,(start+a)/2,w,h,a-start,c,detail);
    B(x,y,(b+end)/2,w,h,end-b,c,detail,{ladder:true});
  };
  splitRim(X1-.5,WY,(Z1+hz1)/2,1,WH,Z1-hz1,stone);
  const sill=HQ_ROOF.y-.19;
  B(X1-.5,(sill+Y-.6)/2,mouth,1,sill-Y+.6,b-a,stone,false,{ladder:true});
  B(X1-.5,WY,(hz0+Z0)/2,1,WH,hz0-Z0,stone);
  { const R=HD.w/2; for(let i=0;i<11;i++){const z0=-R+i*HD.w/11+HD.w/22, yy=Y+HD.h+Math.sqrt(Math.max(0,R*R-Math.max(0,Math.abs(z0)-HD.w/22)**2)); B(X1-.5,(yy+TOP)/2,HD.lz+z0,1.0,TOP-yy,HD.w/11+.01,stone);} }   // round-arched Hill Street door
  for (const x of [-27.25,-9.75]) B(x,WY,Z1-.3,11.5,WH,.6,stone);
  // Six-metre plaza opening. Sample the high edge of each infill block so it clears the radial soffit.
  const GW=HQ.door.w, GS=Y+4.6, GR=GW/2;
  for(let i=0;i<14;i++){const x0=-GR+i*GW/14+GW/28, yy=GS+Math.sqrt(Math.max(0,GR*GR-Math.max(0,Math.abs(x0)-GW/28)**2)); B(HQ.door.lx+x0,(yy+TOP)/2,Z1-.3,GW/14+.01,TOP-yy,.6,stone);}
  for(let i=0;i<11;i++){const a=Math.PI*(i+.5)/11; B(HQ.door.lx+Math.cos(a)*(GR+.3),GS+Math.sin(a)*(GR+.3),Z1+.05,.75,.5,.8,trim,false,{rz:a-Math.PI/2});}
  for(const s of [-1,1]) B(HQ.door.lx+s*(GR+.3),Y+2.3,Z1+.05,.658,4.6,.8,trim);
  // Projecting buttresses, second outer arch and hood moulding.
  for(const s of [-1,1]) { const bx=HQ.door.lx+s*3.6; B(bx,Y+4.6,Z1+.62,1.3,9.4,1.3,trim); B(bx,Y+9.45,Z1+.62,1.442,.35,1.55,trim); B(bx,Y+.7,Z1+.68,1.365,1.4,1.45,trim);
    B(bx,Y+10.0,Z1+.62,.9,.8,.9,dress); }   // BANKSY 12:47 AM: no doors, no portcullis: open stone archways

  for(let i=0;i<15;i++){const a=Math.PI*(i+.5)/15; B(HQ.door.lx+Math.cos(a)*(GR+.95),GS+Math.sin(a)*(GR+.95),Z1+.45,.95,.6,1.5,dress,false,{rz:a-Math.PI/2});}
  for(let i=0;i<17;i++){const a=Math.PI*(i+.5)/17; B(HQ.door.lx+Math.cos(a)*(GR+1.5),GS+Math.sin(a)*(GR+1.5),Z1+.55,.85,.22,1.25,trim,false,{rz:a-Math.PI/2});}
  for(let i=0;i<13;i++){const a=Math.PI*(i+.5)/13; B(HQ.door.lx+Math.cos(a)*(GR+.119),GS+Math.sin(a)*(GR+.039),Z1-.25,.6,.162,1.3,trim,true,{rz:a-Math.PI/2});}   // arch soffit, inset 0.2 m under the stepped infill (no shared plane)
  B(HQ.door.lx,GS+GR+.85,Z1+1.25,.95,1.15,.3,trim);

  // Hill Street opening and dressed jambs. Lanterns are part of the near detail.
  { const R=HD.w/2;
    for(const s of [-1,1]) { const z=HD.lz+s*(R+.37); B(X1-.35,Y+HD.h/2,z,1.5,HD.h,.8,trim); B(X1+.25,Y+.5,z+s*.05,.5,1.0,1.0,trim); B(X1-.35,Y+HD.h+.12,z,1.6,.24,.95,trim);   // thick jambs, plinth, impost
    }
    for(let i=0;i<11;i++){const a=Math.PI*(i+.5)/11; B(X1-.3,Y+HD.h+Math.sin(a)*(R+.35),HD.lz+Math.cos(a)*(R+.35),1.4,.62,.62,trim,false,{rx:-(a-Math.PI/2)});}
    for(let i=0;i<13;i++){const a=Math.PI*(i+.5)/13; B(X1+.05,Y+HD.h+Math.sin(a)*(R+.95),HD.lz+Math.cos(a)*(R+.95),.6,.22,.55,trim,false,{rx:-(a-Math.PI/2)});}
    B(X1+.32,Y+HD.h+R+.95,HD.lz,.3,1.0,.85,trim);   // stone behind the crest
    // [hqsigns] carved PUMPFUN PIRATES name plate removed (Hill Street)
    B(X1-.5,Y+.03,HD.lz,2.6,.03,HD.w-.04,trim,true);   // threshold 1.5 cm above the deck top (was coplanar-ish: flicker)
  }
  // ---- fortress exterior: plinth, string course, crenellated parapet on all four walls, flat lead-and-stone roof ----
  for(const [a,b] of [[X0-.15,HQ.door.lx-HQ.door.w/2-.9],[HQ.door.lx+HQ.door.w/2+.9,X1+.15]]) B((a+b)/2,Y+.6,Z1+.12,b-a,1.4,.3,darkStone);   // plinth stops at the gate: open to the floor
  B(HQ.door.lx,Y+.03,Z1-.3,HQ.door.w-.04,.03,1.6,darkStone,true);   // flush threshold B(X0-.1,Y+.6,CZ,.3,1.4,D,darkStone);
  for(const [x,z,w,d] of [[CX,Z1+.1,X1-X0+.4,.4],[CX,Z0-.1,X1-X0+.4,.4],[X0-.1,CZ,.4,D+.4],[X1+.1,CZ,.4,D+.4]]) { B(x,TOP-1.6,z,w,.35,d,darkStone); (x>X1?splitRim:B)(x,TOP+.1,z,w,.4,d,darkStone); }
  B(CX,HQ_ROOF.y-.2,CZ,X1-X0-2*HQ_ROOF.inset,.4,D-2*HQ_ROOF.inset,darkStone);
  const mer=(x0,z0,x1,z1)=>{
    const n=Math.floor(Math.hypot(x1-x0,z1-z0)/1.8);
    // Space the original set of stones either side of the exit. This also
    // keeps the downstream Build Mode piece numbers stable.
    const east=x0===x1 && x0>CX;
    const before=east?Math.round(n*(a-z0)/(a-z0+z1-b)):0;
    for(let i=0;i<n;i++){
      const t=(i+.5)/n;
      const z=!east ? z0+(z1-z0)*t : i<before ?
        z0+(a-z0)*(i+.5)/before : b+(z1-b)*(i-before+.5)/(n-before);
      B(x0+(x1-x0)*t,TOP+.95,z,x0===x1 ? .75 : .95,1.3,x0===x1 ? .95 : .75,stone,false,{c:dress});
    }
  };
  mer(X0+.4,Z1-.1,X1-.4,Z1-.1); mer(X0+.4,Z0+.1,X1-.4,Z0+.1); mer(X0+.1,Z0+.5,X0+.1,Z1-.5); mer(X1-.1,Z0+.5,X1-.1,Z1-.5);
  // front corner gun towers (round, battered base, crenellated crown, no fairy-tale cones) + rear corner bartizans
  // BANKSY 12:48 AM "remove the corner pillars on inside of building, keep exterior": below the ceiling the towers are half-drums on the
  // OUTSIDE of the front wall only (cut face hidden in the wall), so the hall's front corners run clean wall-to-wall; full drum above the roof.
  for(const t of HQ_TOWERS){ const H=TOP+2.2-Y+.4, cut=Y+HQ.ceil+.6, rAt=y=>t.r+.2-(y-(Y-.4))/H*.2;
    Cy(t.lx,(cut+Y-.4)/2,t.lz,rAt(cut),t.r+.2,cut-Y+.4,16,dress,false,{half:1}); Cy(t.lx,(TOP+2.2+cut)/2,t.lz,t.r,rAt(cut),TOP+2.2-cut,16,dress); Cy(t.lx,Y+.8,t.lz,t.r+.45,t.r+.6,1.8,16,trim,false,{half:1});
    Cy(t.lx,TOP+2.4,t.lz,t.r+.35,t.r+.35,.45,16,trim); for(let i=0;i<8;i++){const a=i/8*Math.PI*2;B(t.lx+Math.cos(a)*(t.r+.1),TOP+3.25,t.lz+Math.sin(a)*(t.r+.1),.8,1.25,.8,dress,false,{ry:-a});}
    for(const y of [Y+6.5,Y+10.5]) { B(t.lx,y,t.lz+t.r+.05,.75,1.95,.22,trim); B(t.lx,y+1.05,t.lz+t.r+.1,.9,.22,.3,trim); B(t.lx,y,t.lz+t.r+.17,.2,1.35,.04,'#3a2a1c'); B(t.lx,y,t.lz+t.r+.19,.05,1.35,.03,iron,true); } // framed arrow slits
    B(t.lx,TOP+4.943,t.lz,.12,4.634,.12,wood,false); B(t.lx,TOP+7.25,t.lz,.22,.22,.22,gold,true); }
  for(const [x,z] of [[X0+.4,Z0+.4],[X1-.4,Z0+.4]]) { Cy(x,TOP-1.6,z,1.5,.4,2,12,trim); Cy(x,TOP+.7,z,1.5,1.5,2.6,12,dress); for(let i=0;i<6;i++){const a=i/6*Math.PI*2;B(x+Math.cos(a)*1.35,TOP+2.4,z+Math.sin(a)*1.35,.6,.9,.6,dress,false,{ry:-a});} }
  // side-wall arrow-slit lancets (glazed both faces) + front banners flanking the gate
  for(const z of [-36,-42,-54,-60]) for(const x of [X0+.3,X1-.5]) { const t=x>-10?1.12:.72; B(x,Y+8.4,z,t,3.2,1.0,'#33505f'); B(x,Y+10.1,z,t+.08,.3,1.4,trim); B(x,Y+6.7,z,t+.08,.3,1.4,trim); }
  { const x=-11.8; B(x,Y+6.85,Z1+.75,2.0,.12,.12,gold); for(const s of [-1,1]) Cy(x+s*1.02,Y+6.85,Z1+.75,.09,.09,.09,10,gold,true,{rz:Math.PI/2}); B(x,Y+7.0,Z1+.12,.12,.35,.3,iron,true); }   // banner rod (cloth: render.js)
  // [hqsigns] carved PUMPFUN PIRATES name plate removed (front)
  // ---- interior: mahogany wainscot, gilded beamed ceiling on two stone arcades, dais under the big board ----
  const IX0=X0+.6, IX1=X1-1.0, IZ0=Z0+.6, IZ1=Z1-.6;
  // The paneled dado, wall rails and picture frames live in the near hall.
  // The east wall is thicker. Centre on the clear span and bury the
  // perimeter 8 cm into each wall to seal the old west-side light strip.
  const centre=(IX0+IX1)/2;
  B(centre,CEIL+.18,CZ,IX1-IX0+.16,.35,IZ1-IZ0+.16,wood);
  // Primary trusses sit on the wall pilasters. Intermediate joists stay
  // above the glazed fans. All horizontal members overlap their bearings.
  for(const z of HQ_TRUSSES){
    B(centre,CEIL-.362,z,IX1-IX0+.08,.8,.63,wood);
    B(centre,CEIL-1.02,z,IX1-IX0+.06,.58,.45,wood,true);
  }
  for(let i=1;i<HQ_TRUSSES.length;i++){
    const z=(HQ_TRUSSES[i-1]+HQ_TRUSSES[i])/2;
    B(centre,CEIL-.297,z,IX1-IX0+.012,.66,.376,wood);
  }
  for(const x of [-24.5,-12.5]) { B(x,CEIL-.9,CZ,.5,.5,IZ1-IZ0,wood); B(x,CEIL-1.17,CZ,.56,.05,IZ1-IZ0,gold,true); }
  for(const q of HQ_PILLARS) { B(q.lx,Y+(HQ.ceil-1.15)/2,q.lz,1.0,HQ.ceil-1.15,1.0,stone); B(q.lx,Y+.3,q.lz,1.3,.6,1.3,darkStone); B(q.lx,CEIL-1.35,q.lz,1.35,.4,1.35,darkStone);
    B(q.lx,Y+1.3,q.lz,1.04,.08,1.04,gold,true); }
  // dais + board wall
  const DZ=(HQ.dais.lz0+HQ.dais.lz1)/2; B(CX,Y+HQ.dais.rise/2,DZ,IX1-IX0,HQ.dais.rise,HQ.dais.lz1-HQ.dais.lz0,darkStone);
  // Locations of the actual flame cores. The hanging galleries are built
  // around them in exchangeHall.js as one static batch on both tiers.
  for(const z of HQ_CHANDELIERS) for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    B(HQ.door.lx+Math.cos(a)*1.25,Y+HQ_CHANDELIER_Y[HQ_CHANDELIERS.indexOf(z)]+.5,z+Math.sin(a)*1.25,.075,.17,.075,'#fff8cb',true,{glow:true});
  }

  // Corner stores use the shared footprints from site.js. Their hoops,
  // staves and lids are batched with the room, on both quality settings.
  // ---- p4 fortress detail: machicolation corbel table + projecting parapet, merlon caps, mid string course, wall arrow slits ----
  { const sides=[[X0+.3,Z1+.1,X1-.3,Z1+.1,0,1],[X1+.1,Z1-.3,X1+.1,Z0+.3,1,0],[X0-.1,Z1-.3,X0-.1,Z0+.3,-1,0],[X0+.3,Z0-.1,X1-.3,Z0-.1,0,-1]];
    for(const [x0,z0,x1,z1,nx,nz] of sides){ const L=Math.hypot(x1-x0,z1-z0),n=Math.floor(L/1.25),front=nz===1;
      for(let i=0;i<n;i++){const t=(i+.5)/n,x=x0+(x1-x0)*t+nx*.3,z=z0+(z1-z0)*t+nz*.3; B(x,TOP-1.05,z,nx?.6:.45,.75,nx?.45:.6,darkStone,!front); B(x+nx*.05,TOP-1.5,z+nz*.05,nx?.4:.35,.25,nx?.35:.4,darkStone,true); }
      const cx=(x0+x1)/2+nx*.42, cz=(z0+z1)/2+nz*.42; (nx===1?splitRim:B)(cx,TOP-.45,cz,nx?.3:L,.5,nx?L:.3,stone,!front);
      { const cut=nz===1?[HQ.door.lx-GR-1.3,HQ.door.lx+GR+1.3]:nx===1?[HD.lz-HD.w/2-.9,HD.lz+HD.w/2+.9]:null, a0=nx?Math.min(z0,z1):Math.min(x0,x1), a1=nx?Math.max(z0,z1):Math.max(x0,x1);
        for(const [u0,u1] of cut?[[a0,cut[0]],[cut[1],a1]]:[[a0,a1]]){ const c=(u0+u1)/2, l=u1-u0; B(nx?x0+nx*.15:c,Y+5.6,nx?c:z0+nz*.15,nx?.3:l,.28,nx?l:.3,darkStone,!front); } } }   // mid string course, broken by the archways
  }
  for(const q of p.filter(q=>q.kind==='box'&&q.mat===11&&Math.abs(q.y-(TOP+.95))<.01&&q.h===1.3)) B(q.x,TOP+1.68,q.z,q.w+.14,.16,q.d+.14,darkStone,true);   // merlon caps
  const slit=(x,y,z,nx,nz)=>{ const R=(u,v,a,b,dep,c=stone)=>B(x+nx*dep/2+(nx?0:u),y+v,z+nz*dep/2+(nx?u:0),nx?dep:a,b,nx?a:dep,c);   // u along the wall, v up
    R(-.32,0,.22,2.7,.34); R(.32,0,.22,2.7,.34); R(0,1.42,.86,.26,.4); R(0,-1.42,.86,.22,.44);   // dressed jambs, head and sill stand proud: the loop sits 0.3 m deep
    for(const s2 of [-1,1]) B(x+nx*.15+(nx?0:s2*.3),y+.2,z+nz*.15+(nx?s2*.3:0),nx?.3:.38,.2,nx?.38:.3,stone,true);   // cross-arm reveals
    B(x+nx*.04,y,z+nz*.04,nx?.06:.42,2.62,nx?.42:.06,'#140d08',true); B(x+nx*.04,y+.2,z+nz*.04,nx?.06:1.0,.18,nx?1.0:.06,'#140d08',true);   // shadowed recess
    B(x+nx*.09,y,z+nz*.09,nx?.04:.12,2.2,nx?.12:.04,'#050302',true); B(x+nx*.09,y+.2,z+nz*.09,nx?.04:.78,.08,nx?.78:.04,'#050302',true); };   // the loop itself
  for(const x of [-27,-10]) slit(x,Y+11.3-.6,Z1,0,1);
  for(const z of [-33,-39,-48,-57,-63]) slit(X1,Y+3.4,z,1,0);
  for(const t of HQ_TOWERS){ Cy(t.lx,Y+1.6,t.lz,t.r+.25,t.r+.95,3.2,16,darkStone,false,{half:1}); Cy(t.lx,Y+3.3,t.lz,t.r+.3,t.r+.3,.25,16,darkStone,false,{half:1});   // battered talus + roll moulding
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2; B(t.lx+Math.cos(a)*(t.r+.25),TOP+1.9,t.lz+Math.sin(a)*(t.r+.25),.55,.6,.55,darkStone,true,{ry:-a});} }   // tower corbel ring
  const lamp=(px,pz)=>{ B(px,Y+4.15,pz,.12,.5,.12,iron,true); B(px,Y+4.42,pz,.46,.06,.46,iron,true); B(px,Y+5.02,pz,.5,.08,.5,iron,true); B(px,Y+5.15,pz,.22,.18,.22,iron,true);
    for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]) B(px+a*.21,Y+4.72,pz+b*.21,.05,.56,.05,iron,true);
    B(px,Y+4.68,pz,.2,.36,.2,flame,true,{glow:true}); HQ_TRENCH_LAMPS.push([px,pz]); };
  // trench: iron railing + lantern posts on the retaining wall coping, grated drains in the paving
  for(const [x,z,w,d] of HQ_OUTWORKS.slice(0,2)){ const along=w>d, L=Math.max(w,d), n=Math.floor(L/2.4);
    for(let i=0;i<=n;i++){const u=-L/2+i*L/n, px=along?x+u:x, pz=along?z:z+u; B(px,Y+3.6,pz,.14,1.2,.14,iron,true); B(px,Y+4.27,pz,.2,.14,.2,iron,true); if(i%3===1){ lamp(px,pz); } }
    for(const yy of [Y+3.45,Y+4.1]) B(x,yy,z,along?L:.1,.1,along?.1:L,iron,true);
    for(let u=-L/2+.6;u<L/2;u+=1.2){ const px=along?x+u:x, pz=along?z:z+u; B(px,Y+3.78,pz,.05,.6,.05,iron,true); B(px,Y+3.78,pz,along?.34:.05,.05,along?.05:.34,iron,true,{rz:along?Math.PI/4:0,rx:along?0:Math.PI/4}); B(px,Y+4.22,pz,.09,.18,.09,gold,true); } }   // pickets + diamond scrolls + finials
  for(let z=-51;z>-64;z-=4.2) B(X0-.95,Y+.04,z,.9,.03,.9,iron,true);
  // ---- BANKSY t303u facade tidy: the p5 weathering (flat grey damp band, flat green moss, flat rain streaks) is gone; the east, west and back
  // walls get the same dressed darkStone plinth as the front (world-aligned library texture), broken at the Hill Street arch ----
  { const P=(x,z,w,d)=>{ if(w>.3&&d>.3){ B(x,Y+.6,z,w,1.4,d,darkStone); } };
    const za=HD.lz+HD.w/2+1.0, zb=HD.lz-HD.w/2-1.0;
    P(X1+.12,(Z1+za)/2,.3,Z1-za); P(X1+.12,(zb+Z0)/2,.3,zb-Z0); P(X0-.12,CZ,.3,D+.24); P(CX,Z0-.12,X1-X0+.54,.3); }
  // west foot north of the trench: a stone stair-terrace instead of a bare slope down to the wall
  for(let k=0;k<4;k++){ const o=.25+k*.5,top=Y+(k+1)*.65,zc=(-48.3-30.2)/2; B(X0-o-.07,(top+Y-.2)/2,zc,.5,top-Y+.2,18.1,stone,true); B(X0-o-.1,top+.03,zc,.56,.08,18.2,darkStone,true); }
  B(X0-2.15,Y+2.75,(-48.3-30.2)/2,.3,.3,18.2,darkStone,true);   // kerb where the grass begins
  // ---- p8: paved yard at the trench's north end (was bare sloping grass): flagstones level with the trench, coped retaining kerb holding the hill
  // p9: one raised flagstone bed (top Y+.14, a walkable 14 cm lip) over the whole flattened yard, wide coped kerbs hiding the terrain seam
  { const x0=VILLAGE_ON?-43.4:-46.9, x1=-34.6, z0=-56.6, z1=-48.2,   // [post-village v3] west 3.5 m given to rental #24
    cx=(x0+x1)/2, cz=(z0+z1)/2;
    B(cx,Y-.1,cz,x1-x0,.48,z1-z0,stone); for(let i=1;i<7;i++) B(x0+i*(x1-x0)/7,Y+.145,cz,.06,.02,z1-z0-.2,darkStone,true); for(let j=1;j<4;j++) B(cx,Y+.145,z0+j*(z1-z0)/4,x1-x0-.2,.02,.06,darkStone,true);
    B(cx-.3,Y+.5,z0-.6,x1-x0+1.8,1.2,1.2,stone); B(cx-.3,Y+1.16,z0-.6,x1-x0+2.0,.14,1.35,darkStone);   // south retaining kerb (holds the hill), runs under the west kerb corner
    B(x0-.6,Y-.05,cz+.3,1.2,.5,z1-z0+.6,darkStone);   // west edge: flush kerb into Main Street (walkable)
    B(x0-.6,Y+1.3,z0-.6,1.5,.3,1.5,darkStone); }   // corner cap where the kerbs meet
  // ---- p3 outworks: coped stone retaining walls + paved trench floor around the west / back wall foot ----
  for(const [x,z,w,d] of HQ_OUTWORKS){ B(x,Y+1.25,z,w,3.1,d,stone); B(x,Y+2.9,z,w+.25,.22,d+.25,darkStone); }
  B(X0-.95,Y-.02,(HQ_OUTWORKS[0][1]),1.4,.1,HQ_OUTWORKS[0][3]-.4,darkStone); B((X0+X1)/2-.7,Y-.02,Z0-.95,X1-X0+1.2,.1,1.4,darkStone);
  for(let z=-50;z>-66;z-=3.2) B(X0-.32,Y+.25,z,.5,.5,.5,darkStone,true);   // drain blocks along the wall foot
  // Exterior app plaques.
  const frameAt=(cx,cy,cz,face,w,h,plate=true)=>{ const nx=face==='w'?-1:face==='e'?1:0, nz=face==='s'?-1:face==='n'?1:0, ax=nz!==0;
    const F=(du,dv,off,bw,bh,bd,c,ex)=>B(cx+(ax?du:0)+nx*off,cy+dv,cz+(ax?0:du)+nz*off,ax?bw:bd,bh,ax?bd:bw,c,true,ex);
    F(0,-.06,.02,w+1.0,h+1.0,.04,'#140906');                                  // soft contact shadow on the wall
    for(const [o,t,d,c] of [[.34,.36,.12,'#3a1a0e'],[.24,.22,.2,mahog],[.12,.1,.26,'#7a3a22']]) {   // three stepped mouldings = bevelled profile
      const W2=w/2+o, H2=h/2+o; F(0,H2-t/2,d/2,w+2*o,t,d,c); F(0,-H2+t/2,d/2,w+2*o,t,d,c); F(W2-t/2,0,d/2,t,h+2*o-2*t,d,c); F(-W2+t/2,0,d/2,t,h+2*o-2*t,d,c); }
    for(const [u,v,L,vert] of [[0,h/2+.03,w+.06,0],[0,-h/2-.03,w+.06,0],[w/2+.03,0,h,1],[-w/2-.03,0,h,1]]) F(u,v,.29,vert?.05:L,vert?L:.05,.05,gold);   // gilt inner bead
    for(const su of [-1,1]) for(const sv of [-1,1]) { const u=su*(w/2+.24), v=sv*(h/2+.24); p.push({kind:'cyl',x:cx+(ax?u:0)+nx*.3,y:cy+v,z:cz+(ax?0:u)+nz*.3,r:.13,r1:.13,h:.06,n:12,c:gold,detail:true,mat:0,rx:ax?Math.PI/2:0,rz:ax?0:Math.PI/2});
      F(u,v,.33,.09,.09,.04,'#8a5a14'); }
    if(plate){ F(0,-h/2-.52,.16,1.2,.24,.06,gold); F(0,-h/2-.52,.2,1.0,.14,.02,'#3a2418'); }
    if(plate)for(const su of [-1,1]) { F(su*w*.32,h/2+.75,.05,.035,1.0,.035,iron); F(su*w*.32,h/2+.37,.08,.12,.12,.06,gold); }   // brass eyes + hanging chains
  };
  // [hqsigns] app-sign frames: original face art at ~60% (2.52 x 0.945), west-bay + Hill Street recesses
  frameAt(-25.35,Y+2.75,Z1+.35,'n',2.52,0.945,false);
  frameAt(X1+.35,Y+2.75,HD.lz-6.8,'e',2.52,0.945,false);
  B(-25.35,Y+2.75,Z1+.18,2.75,1.2,.16,mahog);   // front backing
  B(X1+.18,Y+2.75,HD.lz-6.8,.16,1.2,2.75,mahog);   // hill backing
  for(const s of [-1,1]) B(-11.8+s*.9,Y+6.85,Z1+.4,.07,.07,.75,iron);   // banner rod + wall brackets
  // Gatehouse dress. Keep all courses and lamps outside the walking bore.
  for(const side of [-1,1]){
    const x=HQ.door.lx+side*3.6;
    const add=(u,y,z,w,h,d,c,extra={})=>B(x+u,Y+y,Z1+z,w,h,d,c,true,{gateTrim:true,...extra});
    for(let j=0;j<9;j++){
      const y=1.81+.856*j;
      add(0,y,1.307,j%2?1.32:1.24,.83,.113,['#b4a78d','#968b76','#a3967e'][j%3],{mat:22});
    }
    for(const y of [1.47,7.45,8.91])add(0,y,1.29,1.29,.16,.286,stone);
    // The two gate lanterns are part of the near bronze and glass batches.
    // Deep green enamel cartouches in the spandrels. The recessed
    // compass roses point toward the entrance without covering the boards.
    const u=side*2.43;
    add(u,(8.174+.95),.14,1.46,3.66,.256,darkStone);
    add(u,(8.174+.95),.294,1.124,3.404,.095,'#15433b');
    for(const j of [-1,1]){
      add(u+.514*j,(8.174+.95),.36,.036,3.35,.053,'#cc9947');
      add(u,(8.174+.95)+j*1.65,.362,1.078,.047,.056,'#cc9947');
    }
    for(const angle of [0,Math.PI*.25,Math.PI*.5,Math.PI*.75])
      add(u,(8.432+.95),.405,.073,angle===0?1.43:.798,.045,'#efc778',{rz:angle});
    add(u,(8.432+.95),.455,.197,.197,.062,bone,{rz:Math.PI/4});
    for(const j of [-1,1])add(u+.154*j,(7.28+.95),.406,.411,.071,.056,'#cc9947',{rz:j*.645});
  }
  return p;
}
export const HQ_TRUSSES=Object.freeze([-31.46,-39.94,-48.1,-55.81,-63.55]);
export const HQ_CHANDELIER_Y=[7.14,7.32,8.55];
