// Foot-world public cartography shared by the full chart and both radars.
// This describes visible surfaces. Narratives, traversability and player
// markers stay with the world and Captain's Chart respectively.
import { MOLE, MOLE_RUN, MOLE_JOIN, MOLE_CAP_SEGMENTS, SWIM_COVE } from './island/coast.js';
import { BATTERY, BATTERY_PLAZA_LINK, BATTERY_LIGHTHOUSE_LINK, BATTERY_GUIDE, BATTERY_CONCOURSE_R, GATE } from './island/battery.js';
import { RB2 } from './island/areas/hillRound.js';
import { swimCoveWalkPolygon } from './island/westBeachLanding.js';

const circle = (x,z,r,n=32) => Array.from({length:n},(_,i)=>[x+Math.cos(i*2*Math.PI/n)*r,z+Math.sin(i*2*Math.PI/n)*r]);
const box = (x0,x1,z0,z1) => [[x0,z0],[x1,z0],[x1,z1],[x0,z1]];

export function makePublicCartography(FM, world, harborToFoot, paths=FM.MAP_PATHS?.()) {
  const out=[], town=pts=>pts.map(p=>FM.townToWorld(...p));
  const add=(id, kind, points, width=0)=>out.push({id,kind,points,width});
  if (FM.CO?.COAST_ON) {
    // Show the actual public walk, jetty, landing and exposed diving
    // board atop the newly mapped cove surface. Use existing dimensions.
    const J=SWIM_COVE.jetty,D=J.tower;
    if(FM.PV?.PLAZA_V2 && !(typeof location!=='undefined'&&/[?&]boardwalkArt=0(?:&|$)/.test(location.search)))
      add('swim_cove_walk','pad',town(swimCoveWalkPolygon()));
    add('swim_cove_jetty','pad',town(box(J.lx1,J.lx0,J.lz-J.hw,J.lz+J.hw)));
    add('swim_cove_steps','pad',town(box(D.lx0,J.lx1,J.lz-J.hw,J.lz+J.hw)));
    add('swim_cove_tower','pad',town(box(D.lx1,D.lx0,J.lz-D.hw,J.lz+D.hw)));
    add('swim_cove_board','pad',town(box(J.board.lx1,D.lx1,J.lz-J.board.hw,J.lz+J.board.hw)));
    add('battery_deck','pad',town(circle(BATTERY.lx,BATTERY.lz,BATTERY.paveR)));
    if (world.lighthouse || FM.LIGHTHOUSES?.some(l=>l.id==='lighthouse')) {
      add('mole_cap','pad',town(circle(MOLE.lx,MOLE.lz1,MOLE.tipR,MOLE_CAP_SEGMENTS)));
      add('mole','road',town([[MOLE.lx,MOLE_JOIN.lz1],[MOLE.lx,MOLE_RUN.lzEnd]]),2*MOLE_RUN.hw);
      add('plaza_fork','road',town(BATTERY_PLAZA_LINK),2);
      add('causeway_fork','road',town(BATTERY_LIGHTHOUSE_LINK),2);
      // Read the actual installed stairs, including its axis and lower landing.
      const h=world.lighthouse, point=p=>harborToFoot(p.x,p.z);
      if(h?.base&&h.point)add('lighthouse_stairs','stairs',[point(h.base),...Array.from({length:33},(_,i)=>point(h.point(i/32)))],1.45);
    }
    add('battery_approach','road',town(BATTERY_GUIDE),3.3);
    add('battery_promenade','ring',town(circle(BATTERY.lx,BATTERY.lz,BATTERY_CONCOURSE_R)),1.3);
    const post=GATE.pw/2;
    for(const s of [-1,1]) add('battery_gate_'+s,'gate',town(box(GATE.lx-post,GATE.lx+post,GATE.hw*s-GATE.pd/2,GATE.hw*s+GATE.pd/2)));
  }
  if(paths?.roundabout) {
    const [x0,x1,z0,z1]=RB2.plaza;
    add('hilltop_plaza','pad',box(x0,x1,z0,z1));
    add('hilltop_roundabout','ring',circle(...RB2.c,RB2.r),2*RB2.half);
  }
  return out;
}

export function riverFlowMarks(FM,paths=FM.MAP_PATHS?.()) {
  const pts=paths?.river || [], out=[];
  let since=80;
  for(let i=1;i<pts.length;i++){
    const [x,z]=pts[i], [a,b]=pts[i-1]; since+=Math.hypot(x-a,z-b);
    if(since<102 || FM.mapFreshWaterAt?.(x,z)!==2)continue;
    out.push([[a,b],[x,z]]); since=0;
  }
  return out;
}

export function drawPublicCartography(ctx, data, flow, project, {scale,dpr=1,theme={}}) {
  ctx.save(); ctx.lineJoin='round'; ctx.lineCap='round';
  const paper=theme.badge==='paper', blueprint=theme.badge==='line';
  const night=theme.badge==='night',gold=theme.badge==='gold';
  const outline=night?'#07162d':gold?'#522f10':blueprint?'#24445c':paper?'#6d573c':'#4d4539';
  const road=night?'#9fbce2':gold?'#f6d678':blueprint?'#cad9dc':paper?'#c2a275':'#d7bc94';
  for(const {kind,points,width} of data){
    const detail=kind==='stairs'||kind==='ring'||kind==='gate';
    if(detail && scale/dpr<.23)continue;
    const poly=kind==='pad'||kind==='gate', closed=poly||kind==='ring';
    ctx.beginPath();
    points.forEach(([x,z],i)=>{const [a,b]=project(x,z); i?ctx.lineTo(a,b):ctx.moveTo(a,b);});
    if(closed)ctx.closePath();
    ctx.strokeStyle=outline;
    if(poly){ctx.fillStyle=kind==='gate'?outline:road; ctx.fill(); ctx.lineWidth=dpr*.8;ctx.stroke();}
    else {const lw=Math.max(dpr*.8,width*scale);ctx.lineWidth=lw+dpr*.95;ctx.stroke();ctx.strokeStyle=kind==='stairs'?'#ffdaa1':road;ctx.lineWidth=lw;ctx.stroke();}
  }
  if(scale/dpr>.26){
    ctx.strokeStyle=paper?'#355257':blueprint?'#b9e8f0':'#dbfdff';ctx.lineWidth=dpr*1.05;
    ctx.beginPath();
    for(const [from,to] of flow){
      const [x,y]=project(...to),[a,b]=project(...from),n=Math.hypot(x-a,y-b);
      if(n<1e-6)continue;const dx=(x-a)/n,dy=(y-b)/n,L=3.0*dpr;
      ctx.moveTo(x-L*dx+L*.65*dy,y-L*dy-L*.65*dx);ctx.lineTo(x,y);ctx.lineTo(x-L*dx-L*.65*dy,y-L*dy+L*.65*dx);
    }
    ctx.stroke();
  }
  ctx.restore();
}
