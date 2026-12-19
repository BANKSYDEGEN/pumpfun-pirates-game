import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TREE_STYLE, trunkSize, trunkOverlaps, rayTrunk, firstTrunkHit, cableTreeBand, removeTreesIn } from '../js/island/treeCollision.js';
import { H, LAKE, SKULL } from '../js/island/foot.js';
import { zipLines } from '../js/dock/zipline.js';
import { createCrewFight, CF } from '../js/onfoot/crewFight.js';

const C = 16;
const ground = () => 0;
const tree = (x, z, r=0.75, trunk=4) => ({x,z,r,trunk,t:0});
function buckets(entries) {
  const map = new Map();
  for (const t of entries) {
    const pad=(t.r ?? .4)+.45;
    for(let i=Math.floor((t.x-pad)/C);i<=Math.floor((t.x+pad)/C);i++)
      for(let j=Math.floor((t.z-pad)/C);j<=Math.floor((t.z+pad)/C);j++) {
        const k=i+':'+j;
        if(!map.has(k)) map.set(k,[]);
        map.get(k).push(t);
      }
  }
  return (i,j)=>map.get(i+':'+j);
}
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
test('foot collision follows trunk width, character padding, and separate height layers', () => {
  const [r,h]=trunkSize('trees',0.5,TREE_STYLE.natural);
  assert.ok(trunkSize('palms',0.5,TREE_STYLE.natural)[0] < r);
  const t=tree(16.2,0,r,h);
  assert.equal(trunkOverlaps(t,15.98,0,0,ground),true); // body and root may be in different grid cells
  assert.equal(trunkOverlaps(t,16.2+r+.2,0,0,ground),true); // player radius
  assert.equal(trunkOverlaps(t,16.2+r+.46,0,0,ground),false);
  assert.equal(trunkOverlaps(t,16.2,0,h+.1,ground),false);
  t.off=true;
  assert.equal(trunkOverlaps(t,16.2,0,0,ground),false);
});
test('finite trunk cover returns exact entry before a target, but never through open air', () => {
  const o=[0,1.4,0], d=[1,0,0], near=tree(8,0), far=tree(25,0);
  const at=buckets([far,near,tree(4,1),{x:5,z:0,r:9,t:0}]); // not foliage
  close(firstTrunkHit(o,d,.1,60,C,at,ground),7.25);
  assert.equal(firstTrunkHit(o,d,.1,7,C,at,ground),null);
  assert.equal(firstTrunkHit([0,4.01,0],d,.1,60,C,at,ground),null);
  assert.equal(firstTrunkHit([0,-1,0],d,.1,60,C,at,ground),null);
  close(firstTrunkHit([8,8,0],[0,-1,0],.1,60,C,at,ground),4);
  near.sup=true;
  close(firstTrunkHit(o,d,.1,60,C,at,ground),24.25);
  close(firstTrunkHit([34,1,0],[-2,0,0],.1,10,C,at,ground),4.125);
});
test('tree buckets agree with brute-force rays, including negative diagonal crossings and hills', () => {
  const t=[];
  for(let i=-5;i<=5;i++) for(let j=-4;j<=4;j++) t.push(tree(i*11+.05,j*13-.17,.3+((i+j+10)%4)*.12));
  const at=buckets(t), h=(x,z)=>Math.sin(x*0.04)*2+Math.cos(z*0.02);
  for(let i=0;i<90;i++) {
    const a=i*1.73, o=[Math.sin(a)*40,3+Math.sin(i),Math.cos(a)*42], d=[Math.cos(i),Math.sin(a)*.09,Math.sin(i)];
    const got=firstTrunkHit(o,d,0,75,C,at,h);
    const expect=t.reduce((best,c)=>rayTrunk(o,d,c,h(c.x,c.z),0,best??75)??best,null);
    if(expect===null) assert.equal(got,null); else close(got,expect);
  }
});
test('both real foot-space ziplines clear the same visual, movement, and gunfire data', () => {
  const config=zipLines({H,LAKE,SKULL});
  for (const line of [config.skullLine,config.castleLine]) {
    const a=line.A,b=line.B,dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz), mx=a[0]+dx*.5,mz=a[1]+dz*.5;
    const nx=-dz/len,nz=dx/len;
    const inside=[mx,0,mz,.6], nearbyPalm=[mx+nx*6,0,mz+nz*6,.6], safe=[mx+nx*12,0,mz+nz*12,.6];
    const hit1=tree(inside[0],inside[2]), hit2=tree(nearbyPalm[0],nearbyPalm[2]), keep=tree(safe[0],safe[2]);
    const spots={trees:[inside,safe],palms:[nearbyPalm]}, map=new Map([[inside,hit1],[nearbyPalm,hit2],[safe,keep]]);
    const at=buckets([hit1,hit2,keep]), origin=[mx-nx*4,1,mz-nz*4], dir=[nx,0,nz];
    close(firstTrunkHit(origin,dir,0,15,C,at,ground),3.25);
    assert.equal(removeTreesIn(spots,map,cableTreeBand(a,b)),2);
    assert.deepEqual(spots,{trees:[safe],palms:[]});
    assert.equal(trunkOverlaps(hit1,mx,mz,0,ground),false);
    assert.equal(firstTrunkHit(origin,dir,0,15,C,at,ground),null);
    assert.equal(trunkOverlaps(keep,safe[0],safe[2],0,ground),true);
  }
});
test('cosmetic crew volleys do not damage a crew target through indexed wood', () => {
  const a={x:0,z:0}, b={x:10,z:0}, c=tree(6,0); let t=0;
  const at=buckets([c]), cf=createCrewFight({
    crewOf:id=>id==='me'?[a]:[b], captainOf:id=>id==='me'?a:b, now:()=>t,
    rayTrees:(o,d,from,to)=>firstTrunkHit(o,d,from,to,C,at,ground),
  });
  cf.engage('me','gun','peer');cf.tick(.016,t);
  assert.equal(cf.hpOf(b),CF.hp);
  c.off=true;t+=CF.gunEvery+.1;
  cf.tick(CF.gunEvery+.1,t);
  assert.equal(cf.hpOf(b),CF.hp-CF.gunDmg);
});
test('live player rays cap targets, PvE, and ship reach; restored forest retains instance caps', () => {
  const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  const battle=source('js/onfoot/battle.js'), foot=source('js/island/foot.js'), tps=source('js/onfoot/tps.js'), zip=source('js/dock/zipline.js');
  assert.match(battle,/treeHit = world\.rayTrees[\s\S]*best = treeHit; hit = \{ kind: 'cover' \}[\s\S]*PFP_PVE\?\.shot\?\.\(x, z, f, Math\.min\(best,patrolHit\?\.a \?\? Infinity\), S\.dmg\)/);
  assert.match(battle,/fartherTrunk = h\.a > S\.range \? world\.rayTrees/);
  assert.match(tps,/const tree = world\.rayTrees[\s\S]*best = tree; kind = 'cover'/);
  assert.match(foot,/d < R \* R\) near\.push[\s\S]*b\.n < b\.cap/);
  assert.match(zip,/clearTreesUnder\(world, Z\.A, Z\.B\);/);
});
