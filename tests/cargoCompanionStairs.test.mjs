import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {quartersPlan,cabinLayer,holdStairLayer,inHold,holdRailBlocks}=await import('../js/shipAccess.js');
const {mountDeckSurface,isExposedFishingDeck}=await import('../js/dock/deckWalk.js');

const fixtures=[
 [2.09097486760287,3.5824,-8.6797,1.112,-2.3273],
 [2.6581627771,4.6552941,-10.331617647,1.268,-2.90632353],
 [3.299194254,7.591765,-15.9222,1.476,-5.35544],
 [3.977975257,9.230882,-18.85985,1.736,-6.44897],
];
function hull([half,length,z,floor,dz]){
 const route={room:{half,length,z,floor},door:{z:dz,width:1.26,closed:false},
  lower:{top:floor+3.3,toZ:z+length,fromZ:dz+2,y:floor+1.2},
  path:[{x:0,y:floor,z:dz}],helm:{x:0,z},stand:{x:0,y:floor+3.3,z},sternZ:z,upperWidth:half*2};
 route.plan=quartersPlan(route);
 return {captainRoute:route,walkInfo:{half:()=>half,deckY:()=>floor,z1:21}};
}
for(let i=0;i<fixtures.length;i++)test('treads support both directions on hull '+[0,2,4,6][i],()=>{
 const meta=hull(fixtures[i]), p=meta.captainRoute.plan,f=p.stair,frame={x:113,z:-184,y:.52,yaw:.89,scale:1.2};
 let W={}, surface=mountDeckSurface(meta,frame,()=>W);
 const x=f.x,n=180,actual=new Set();
 const top = f.topZ+.095, bottom=f.bottomZ-.34;
 let [px,py,pz]=surface.global(x,f.top,top);W.y=py;
 const walk=(start,end)=>{
  for(let j=1;j<=n;j++){
   const z=start+(end-start)*j/n;
   const [gx,,gz]=surface.global(x,0,z);
   surface.layer(W.y);
   assert.equal(surface.blocked(gx,gz,px,pz),false,JSON.stringify({j,z,y:W.y,at:surface.deck.at(x,z,(W.y-frame.y)/frame.scale)}));
   const next=surface.ground(gx,gz);
   assert.ok(Math.abs(next-W.y)<.25*frame.scale);
   [px,pz]=[gx,gz];W.y=next;actual.add(next);
  }
 };
 walk(top,bottom);assert.ok(Math.abs((W.y-frame.y)/frame.scale-p.low)<1e-8);
 walk(bottom,top);assert.ok(Math.abs((W.y-frame.y)/frame.scale-f.top)<1e-8);
 assert.equal(actual.size,f.count+1);
 assert.equal(cabinLayer(meta.captainRoute,x,f.topZ-.26),null);
 assert.ok(cabinLayer(meta.captainRoute,p.wakeX,p.head+1.46),'wake stands beside the rail, not over the stairwell');
 assert.ok(cabinLayer(meta.captainRoute,p.crew.x,p.crew.z),'stern crew feet remain on cabin planks');
 assert.equal(cabinLayer(meta.captainRoute,-.19,p.end-.1).stage,'passage');
 assert.ok(inHold(p,0,p.hold.chest+.58));
 assert.ok(inHold(p,x,f.bottomZ-.32));
 const z=f.topZ-.11,from=holdStairLayer(p,x,z);
 assert.ok(holdRailBlocks(p,x-f.hx-.2,z,x,z,from,{stage:'room'}));
 const [wx,wy,wz]=surface.global(x,from.y,z);assert.equal(isExposedFishingDeck({surface,frame},{x:wx,y:wy,z:wz}),false);
});
test('baked treads and island chart replace the physical hatch, not ship/berth ladders',()=>{
 const access=readFileSync(new URL('../js/shipAccess.js',import.meta.url),'utf8');
 const quarters=readFileSync(new URL('../js/captainQuarters.js',import.meta.url),'utf8');
 const dock=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 assert.match(access,/for\(let i=0;i<F\.count;i\+\+\)[\s\S]*box\('teak'/);
 assert.match(quarters,/\('islandChart',new THREE\.PlaneGeometry/);
 assert.doesNotMatch(quarters,/Cabinet-mounted marine clock|holdCover/);
 assert.doesNotMatch(access,/Crew dye rack|topRung/);
 assert.doesNotMatch(dock,/function holdLadder/);
 assert.match(dock,/rideDeckLookout\(/);
});
