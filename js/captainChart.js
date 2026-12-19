// Captain's Chart: only manually verified public walking corridors. Town
// coordinates come from the same production route probes as the level art.
// No sailing graph exists here; a boat can keep a pin without a route.
const NODE = [[94,2], [108,2], [108,56], [108,102], [108,109.9], [112,2], [114,0], [174,0], [180,8], [176,22], [0,2]];
export const CHART_WALKS = Object.freeze([[0,1],[1,2],[2,3],[3,4],[1,5],[5,6],[6,7],[7,8],[8,9],[10,0]].map(Object.freeze));
export const CHART_NODES = Object.freeze(NODE.map(Object.freeze));
export const CHART_LANDMARKS = Object.freeze([
  { id:'chart_plaza', name:'Harbor Plaza · Boardwalk', node:10, icon:'market' },
  { id:'chart_causeway', name:'Lighthouse Causeway', node:2, icon:'fort' },
  { id:'chart_lighthouse', name:'Lighthouse · Spiral Stairs', node:4, icon:'fort' },
  { id:'chart_cannon_hill', name:'Cannon Hill', node:9, icon:'fort' },
].map(Object.freeze));

const d = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const lerp = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function projection(p,a,b) {
  const ax=b[0]-a[0], az=b[1]-a[1];
  return lerp(a,b,Math.max(0,Math.min(1,((p[0]-a[0])*ax+(p[1]-a[1])*az)/(ax*ax+az*az))));
}
function paths(edges,start,end,seen = new Set()) {
  if(start===end)return [start];
  seen.add(start);
  for(const [a,b] of edges){
    const n=start===a?b:start===b?a:null;
    if(n===null||seen.has(n))continue;
    const p=paths(edges,n,end,seen);if(p)return [start,...p];
  }
  return null;
}
const DENIED = Object.freeze({ state:'unavailable', points:[] });
const UNMAPPED = Object.freeze({ state:'unmapped', points:[] });
const ARRIVED = Object.freeze({ state:'arrived', points:[], metres:0 });
const BOARD = Object.freeze({ state:'sail', points:[] });

// Test the existing walking world without mutating its layer, terrain, controls
// or actor. Check reverse travel too and decline a flooded or blocked segment.
export function chartDrySegment(world,a,b) {
  const steps=Math.max(1,Math.ceil(d(a,b)/.38));
  let prev=null, y0;
  for(let i=0;i<=steps;i++){
    const p=lerp(a,b,i/steps), y=world.ground(...p), water=world.water?.(...p);
    if(!Number.isFinite(y)||(water!=null&&water>y-.02)||world.blocked(...p))return false;
    if(prev&&(Math.abs(y-y0)>.30||world.blocked(...p,...prev)||world.blocked(...prev,...p)))return false;
    prev=p;y0=y;
  }
  return true;
}

export function createCaptainChart({ world, townToFoot, footToHarbor, enabled = true, revision = () => 0 }) {
  const points = CHART_NODES.map( ([x,z]) => townToFoot(x,z) );
  const harbor = points.map( ([x,z]) => footToHarbor(x,z) );
  const pins = enabled ? CHART_LANDMARKS.map(p=>({ ...p, x:points[p.node][0], z:points[p.node][1], chart:true, aliases:[], polygons:[] })) : [];
  let ver, pathsOK, last;
  function current(pin,origin) {
    if(!pin||!origin)return null;
    if(!origin.foot)return BOARD;
    const target=pins.find(p=>p.id===pin.id || (pin.id==='lighthouse'&&p.id==='chart_lighthouse'));
    if(!target)return UNMAPPED;
    if(origin.chartWalk===false || (Number.isFinite(origin.y) && Math.abs(origin.y-world.ground(origin.x,origin.z))>.82))return DENIED;
    const pos=[origin.x,origin.z], v=revision();
    if(!Number.isFinite(pos[0])||!Number.isFinite(pos[1]))return DENIED;
    // Only validate when requested, and once per revision/nearby movement.
    if(!pathsOK||v!==ver){ver=v;pathsOK=CHART_WALKS.filter(([a,b])=>chartDrySegment(world,harbor[a],harbor[b]));last=null;}
    if(last?.id===target.id&&d(last.origin,pos)<.8)return last.result;
    let result=DENIED;
    if(d(pos,harbor[target.node])<=2&&chartDrySegment(world,pos,harbor[target.node])) result=ARRIVED;
    else {
      let best=Infinity;
      for(const [a,b] of pathsOK) {
        const spot=projection(pos,harbor[a],harbor[b]), gap=d(pos,spot);
        if(gap>5.3 || !chartDrySegment(world,pos,spot))continue;
        for(const n of [a,b]){
          const path=paths(pathsOK,n,target.node);
          if(!path)continue;
          const route=[spot,...path.map(i=>harbor[i])].filter((p,i,a)=>i===0||d(p,a[i-1])>.01);
          let len=0;for(let i=1;i<route.length;i++)len+=d(route[i],route[i-1]);
          const score=len+gap*3;
          if(score<best&&len>1.5){best=score;result={state:'walk',points:route,metres:len};}
        }
      }
    }
    last={id:target.id,origin:pos,result};
    return result;
  }
  return { pins, current };
}

export function chartRouteLabel(route) {
  if(!route)return 'Choose a place to pin it privately.';
  if(route.state==='sail')return 'No charted sail route yet.';
  if(route.state==='arrived')return 'You have reached the charted stop.';
  if(route.state==='unmapped')return 'No charted route to this pin yet.';
  if(route.state==='unavailable')return 'No charted walk from here. Join the east boardwalk or causeway.';
  return 'Follow the gold walking route · about '+Math.max(5,Math.round(route.metres/5)*5)+' m.';
}

export function drawChartRoute(ctx, route, project, scale=1) {
  if(route?.state!=='walk'||route.points.length<2)return false;
  const trace=()=>{ctx.beginPath();route.points.forEach(([x,z],i)=>{const [a,b]=project(x,z);i?ctx.lineTo(a,b):ctx.moveTo(a,b);});};
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  trace();ctx.strokeStyle='#221a13';ctx.lineWidth=5*scale;ctx.stroke();
  trace();ctx.strokeStyle='#ffe098';ctx.lineWidth=2.6*scale;ctx.stroke();
  ctx.restore();return true;
}
