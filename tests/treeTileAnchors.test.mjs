import test from 'node:test';
import assert from 'node:assert/strict';
import {bakeTreeTiles,collectTreeTiles,TREE_TILE,COVER_TREE_RADIUS} from '../js/island/coastalBotany.js';
import {firstTrunkHit, trunkSize, TREE_STYLE, trunkOverlaps} from '../js/island/treeCollision.js';
const data=[];for(let iz=-100;iz<=100;iz++)for(let ix=-100;ix<=100;ix++){
 const z=iz*8+.01*ix,x=ix*8+Math.sin(iz)*2,y=2+Math.sin((x+z)*.025),r=(((iz*ix*897+8231)>>>0)%992+.125)/1000;
 data.push([x,y,z,r]);
}
const chunk={mesh:{visible:true}};
for(const rules of Object.values(TREE_TILE))test(`terrain tile anchors are position-stable and have a fixed ${rules.starts}m handoff, no clone or physics mutation`,()=>{
 const A=bakeTreeTiles(data,rules,()=>chunk),B=bakeTreeTiles([...data].reverse(),rules,()=>chunk);
 assert.deepEqual(A.stable,B.stable);
 const from=new Set(data);
 assert.ok(A.entries.every(e=>from.has(e.t)));
 const {entries}=A;assert.ok(entries.length<data.length*.08);
 const selected=collectTreeTiles(A,rules,0,0).slice();
 assert.equal(selected.length,rules.caps.reduce((a,b)=>a+b,0));
 assert.ok(selected.every(x=>A.stable.has(x)));
 assert.ok(selected.some(t=>Math.hypot(t[0],t[2])>rules.ends[1]));
 assert.ok(selected.every(t=>Math.hypot(t[0],t[2])>=rules.starts));
 const moved=collectTreeTiles(A,rules,11,12);
 assert.ok(moved.filter(x=>selected.includes(x)).length>selected.length*.55);
 chunk.mesh.visible=false;assert.equal(collectTreeTiles(A,rules,0,0).length,0);chunk.mesh.visible=true;
 const removed=new Set(selected.slice(0,4));
 const C=bakeTreeTiles(data.filter(t=>!removed.has(t)),rules,()=>chunk);
 assert.ok(C.entries.every(e=>!removed.has(e.t)));
});
test('a permanent tile trunk remains cover via the same finite physical trunk; canopy/air is not promoted to a hit',()=>{
 const t=[49,0,0,.43],g=()=>0,s=trunkSize('trees',t[3],TREE_STYLE.natural),[r,trunk]=s;
 const B=bakeTreeTiles([t],TREE_TILE.low,()=>chunk);
 assert.equal(B.entries[0].t,t);assert.ok(COVER_TREE_RADIUS>=60+14+6);
 const c={x:t[0],z:t[2],t:0,r,trunk},cell=12,at=(i,j)=>i>=3&&i<=4&&Math.abs(j)<=1?[c]:[];
 const hit=firstTrunkHit([0,1.3,0],[1,0,0],.08,60,cell,at,g);
 assert.ok(Number.isFinite(hit)&&hit<t[0]&&t[0]-hit<=r+1e-5);
 assert.equal(firstTrunkHit([0,trunk+.3,0],[1,0,0],.08,60,cell,at,g),null);
 assert.ok(trunkOverlaps(c,t[0],t[2],0,g));
 assert.equal(trunkOverlaps(c,t[0],t[2],trunk+1,g),false);
});

test('production Low/mobile fog culler does not use a single-trunk bound for a streamed instance batch',async()=>{
 const { readFileSync }=await import('node:fs');
 const src=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
 // Execute only the exact production collection predicate with fake scene nodes.
 const lines=src.slice(src.indexOf('function fogCull()'),src.indexOf('const ADAPT_OFF'));
 const body=lines.slice(lines.indexOf('const streamedTrunks'),lines.indexOf('  });'));
 const L=[],re=/^(chunk_|foot_(trees|palms|rocks|nature|townkit)|dock_|shop_|hill_|plaza_|battery_|island_(toon|outline|glow))/;
 const fn=Function('o','L','FC',body);
 const make=(name,instanced)=>({name,isMesh:true,isInstancedMesh:instanced,geometry:{}});
 const tree=make('foot_trees_tree2_far',true),palm=make('foot_palms_palm1',true);
 const ground=make('chunk_4_2',false),rocks=make('foot_rocks_cliff0',true),unrelated=make('pirate',false);
 for(const o of [tree,palm,ground,rocks,unrelated])fn(o,L,{re});
 assert.deepEqual(L,[ground,rocks]);
});
