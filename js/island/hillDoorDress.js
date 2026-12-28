// Street-side dressing only. Work in the actual GLB door frame (+z faces the road), so the
// address plate, lantern and sill never rebake an opening, an interior or a saved unit origin.
import * as THREE from 'three';
import { RENTABLE_SHOPS, MAIN_ST_SHOPS, SQUAD_HALL } from './hillShops.js';

const byLot = new Map([...RENTABLE_SHOPS, ...MAIN_ST_SHOPS, SQUAD_HALL].map(e => [e.lot,e]));
const QUIET = [0x485f56,0x576579,0x744b3f,0x716447,0x5f5264];
const CUSTOM = {
  L0: 0x772936, L1: 0x34485d, L2: 0x82522e, L3: 0x366159,
  R0: 0x593c6c, R2: 0x40535e, R3: 0x703b40, R5: 0x723c34,
  casino: 0x4b6356, pet: 0x346259,
};
const FONT = {
  L:[[0,1,0,0],[0,0,1,0]], R:[[0,0,0,1],[0,1,.8,1],[.8,1,1,.8],[1,.8,1,.63],[1,.63,.78,.52],[.78,.52,0,.52],[.52,.51,1,0]],
  0:[[0,0,1,0],[1,0,1,1],[1,1,0,1],[0,1,0,0]],1:[[.5,0,.5,1],[.5,1,0,.72]],
  2:[[0,1,1,1],[1,1,1,.62],[1,.62,0,.15],[0,.15,0,0],[0,0,1,0]],3:[[0,1,1,1],[1,1,1,0],[0,.5,1,.5],[1,0,0,0]],
  4:[[0,1,0,.48],[0,.48,1,.48],[.8,1,.8,0]],5:[[1,1,0,1],[0,1,0,.54],[0,.54,1,.54],[1,.54,1,0],[1,0,0,0]],
  6:[[1,1,0,1],[0,1,0,0],[0,0,1,0],[1,0,1,.52],[1,.52,0,.52]],7:[[0,1,1,1],[1,1,.34,0]],
  8:[[0,0,1,0],[1,0,1,1],[1,1,0,1],[0,1,0,0],[0,.5,1,.5]],9:[[0,0,1,0],[1,0,1,1],[1,1,0,1],[0,1,0,.5],[0,.5,1,.5]],
};
const clamp = (n, min, max) => Math.max(min, Math.min(max,n));
export const HILL_DOOR_ART = !(typeof location !== 'undefined' && /[?&]hilldoors=0(?:&|$)/.test(location.search));
export function hillDoorProfile(lot, empty, colliders=[]) {
  const data = byLot.get(lot);
  if (!data || !empty) return null;
  const front = colliders.filter(q=>q[0]==='b'&&q[2]>=empty.z-.42&&q[2]<=empty.z+.3&&q[3]>1);
  const extents = front.length===2 ? [Math.min(...front.map(q=>q[1]-q[3]/2)),Math.max(...front.map(q=>q[1]+q[3]/2))] : null;
  return { lot, opening: data.doorW, boxWidth:data.w, boxCenter:extents?(extents[0]+extents[1])/2:0, doorOffset:empty.x, slope:data.ly>0?0.11:-0.11,
    kind: lot==='R0'?'hall':lot==='L0'?'trader':lot==='R2'||lot==='R3'?'armory':'shop' };
}

// Geometry uses the same 12-layer town shader as the GLBs, no new texture or light resources.
export function dressHillDoor(profile, { sample, small = false, house = false } = {}) {
  const { lot, opening, boxWidth, boxCenter = 0, doorOffset = 0, slope = 0, kind = 'shop' } = profile;
  const pos=[], colors=[], uv=[], ix=[], shade = new THREE.Color();
  const copper = CUSTOM[lot] ?? QUIET[(+lot.slice(1) * 3 + (lot[0]==='R' ? 2 : 0)) % QUIET.length];
  const um = layer => (layer * 2 + .5)/32;
  function tricolor(value, count, layer) {
    for(let i=0;i<count;i++){
      shade.set(Array.isArray(value) ? value[i] : value); colors.push(shade.r,shade.g,shade.b); uv.push(um(layer),.5);
    }
  }
  function quad(a,b,c,d,color,layer) {
    const n=pos.length/3;pos.push(...a,...b,...c,...d);ix.push(n,n+1,n+2,n,n+2,n+3);tricolor(color,4,layer);
  }
  function box(x,y,z,w,h,d,col,layer=2,grade=false) {
    const xl=x-w*.5, xr=x+w*.5, ya=y-h*.5, yb=y+h*.5, za=z-d*.5, zb=z+d*.5;
    const p=(x,y,z)=>[x,y+(grade?x*slope:0),z];
    const a=p(xl,ya,za), b=p(xr,ya,za), c=p(xr,yb,za), d0=p(xl,yb,za), e=p(xl,ya,zb),f=p(xr,ya,zb),g=p(xr,yb,zb),h0=p(xl,yb,zb);
    quad(e,f,g,h0,col,layer);quad(f,b,c,g,col,layer);quad(b,a,d0,c,col,layer);
    quad(a,e,h0,d0,col,layer);quad(h0,g,c,d0,col,layer);quad(a,b,f,e,col,layer);
  }
  const half=opening*.5, left = boxCenter-boxWidth/2-doorOffset+.33, right=boxCenter+boxWidth/2-doorOffset-.33;
  // A grade-following front apron (not a step): each strip uses the existing visible road profile.
  // The final row has the road's exact cobble palette, not another high-contrast stripe.
  const padHalf=half+.16, depth=kind==='hall' ? 1.18 : kind==='casino' ? 1.00 : .91;
  const zRows = [.035, .22, .47, .68, depth], xNum= Math.max(4,Math.ceil(padHalf*4));
  const apronTone = [0xb9ad98,0xbeb09a,0xc0b39d,0xc5b7a5,0xc9bfae];
  const vertex=(x,z) => [x, (sample ? sample(x,z) : x*slope)+.010, z];
  for(let i=0;i<zRows.length-1;i++) for(let j=0;j<xNum;j++){
    const a=-padHalf+j*padHalf*2/xNum, b=a+padHalf*2/xNum, c=zRows[i], d=zRows[i+1];
    quad(vertex(a,d),vertex(b,d),vertex(b,c),vertex(a,c),[apronTone[i+1],apronTone[i+1],apronTone[i],apronTone[i]],5);
  }
  // A level dressed sill closes the wedge below the horizontal leaves.
  // Keep it in the same merged lot and out of the walking lane.
  if(house){
    box(0,-.407,.289,opening+.056,.694,.386,0x918272);
    box(0,-.03,.315,opening+.10,.060,.41,0xbcae94);
  }
  // Dressed-stone apron sides tuck below the grade and cap the dark bases, but stop outside the door.
  const lint=kind==='hall'?0xc3b192:kind==='trader'?0xb19a79:0xb2a18b;
  for(const [s,a,b] of [[-1,left,-half-.13],[1,half+.13,right]]) {
    if(b-a<.23) continue;
    const x=(a+b)*.5,w=b-a;
    box(x,-.06,.135,w,.83,.24,0x9e8d75,1,true);
    box(x,.375,.155,w,.12,.30,lint,2,true);
    const j=s*(half+.295);
    if(j<left+.06||j>right-.06)continue;
    box(j,.18,.26,.25,.32,.11,lint,2,true);
    box(j,1.22,.16,.145,1.76,.10,lint,2,true);
  }
  // Keep the established lantern silhouettes, rather than stacking a second matching light.
  // Site-specific workshop accents and addresses are the readable cues at each door.
  const side = right-half >= -left-half ? 1 : -1, sX = side*(half+.54);
  if(FONT[lot[0]] && lot.length<=3 && !['hall','trader'].includes(kind)) {
    const x = sX>left+.05&&sX<right-.05?sX:side*(half+.23), y=1.51+x*slope, w=lot.length*.093+.13, h=.245;
    box(x,y,.275,w,h,.052,0x9d7750,10);
    box(x,y,.307,w-.039,h-.038,.022,copper,0);
    // Cut-looking lot characters, actual map IDs; two flat triangles per stroke.
    [...lot].forEach((c,i)=>{ const px=x+(i-(lot.length-1)*.5)*.093-.031;
      for(const [u,v,uu,vv] of FONT[c]||[]) {
        const X=px+u*.062,Y=y-.058+v*.116,X1=px+uu*.062,Y1=y-.058+vv*.116;
        const n=Math.hypot(X1-X,Y1-Y), dx=-(Y1-Y)*.006/n,dy=(X1-X)*.006/n;
        quad([X+dx,Y+dy,.326],[X-dx,Y-dy,.326],[X1-dx,Y1-dy,.326],[X1+dx,Y1+dy,.326],0xe5cba5,0);
      }
    });
  }
  // Small dark-wood/brass contrasting foot marks on the jambs, rather than a repeated bright banner.
  if(kind==='hall'||kind==='armory') for(const s of [-1,1])
    box(s*(half+.305),.94,.242,.114,small?1.06:1.35,.062,copper,6);
  const mesh=new THREE.BufferGeometry();
  mesh.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  mesh.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  mesh.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  mesh.setIndex(ix);mesh.computeVertexNormals();return mesh;
}
