import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readPublicHarborDirectory as readServer} from '../supabase/functions/pvp/publicHarbor.ts';
import {normalizePublicHarborDirectory} from '../js/harborDirectory.js';
import {ttlMemo} from '../supabase/functions/pvp/memo.ts';
const now=Date.parse('2026-12-23T10:00:00Z');
const seats=[
 {prefix:'pfp-harbor',copy:1,state:'play',seen:now-1000,fleet_protocol:0},
 {prefix:'pfp-harbor',copy:1,state:'play',seen:now-2000,fleet_protocol:0},
 {prefix:'pfp-harbor',copy:2,state:'play',seen:now-3000,fleet_protocol:1},
 {prefix:'pfp-harbor',copy:2,state:'spec',seen:now-1000,fleet_protocol:1},
 {prefix:'pfp-harbor',copy:3,state:'play',seen:now-21000,fleet_protocol:0},
 {prefix:'pfp-harbor-secret',copy:7,state:'play',seen:now-1000,fleet_protocol:1},
 {prefix:'pfp-harbor-other',copy:8,state:'play',seen:now-1000,fleet_protocol:0},
];
function fixture(rows=seats,err=null){
 const calls=[],db={from(name){calls.push(['from',name]);let selected=rows;const q={
  select(col){calls.push(['select',col]);assert.equal(col,'copy');return q;},
  eq(k,v){calls.push(['eq',k,v]);selected=selected.filter(x=>x[k]===v);return q;},
  gte(k,v){calls.push(['gte',k,v]);selected=selected.filter(x=>x[k]>=Date.parse(v));return q;},
  async limit(n){calls.push(['limit',n]);return{data:selected.slice(0,n).map(x=>({copy:x.copy})),error:err};}
 };return q;}};
 return {db,calls};
}
test('public-only aggregate includes both protocols, excludes stale/spectators/private, no seat or identity columns',async()=>{
 const {db,calls}=fixture(),r=await readServer(db,now);
 assert.deepEqual(r,{ok:true,cap:8,pirates:3,copies:[[1,2],[2,1]]});
 assert.deepEqual(calls,[['from','pvp_harbor_seats'],['select','copy'],['eq','prefix','pfp-harbor'],['eq','state','play'],['gte','seen',new Date(now-20000).toISOString()],['limit',481]]);
 assert.deepEqual(normalizePublicHarborDirectory(r),r);
 assert.deepEqual(await readServer(fixture([]).db,now),{ok:true,cap:8,pirates:0,copies:[]});
});
test('invalid/overcapacity or failed DB never advertises a false empty public directory',async()=>{
 for(const rows of [[{...seats[0],copy:0}],Array.from({length:9},()=>seats[0]),Array.from({length:481},()=>seats[0])])await assert.rejects(()=>readServer(fixture(rows).db,now));
 await assert.rejects(()=>readServer(fixture(seats,Error('offline')).db,now));
 for(const r of [{ok:true,cap:8,pirates:0,copies:[[1,1]]},{ok:true,cap:8,pirates:2,copies:[[1,1],[1,1]]},{ok:true,cap:8,pirates:9,copies:[[1,9]]},{ok:true,cap:8,pirates:1,copies:[[61,1]]}])assert.equal(normalizePublicHarborDirectory(r),null);
});
test('existing shared TTL memo collapses concurrent title and picker reads and does not cache failures',async()=>{
 let clock=0,read=0;const m=ttlMemo(10000,{clock:()=>clock,max:1}),load=()=>{read++;return readServer(fixture().db,now)};
 const both=await Promise.all([m.get('public',load),m.get('public',load)]);assert.deepEqual(both[0],both[1]);assert.equal(read,1);
 clock=9999;await m.get('public',load);assert.equal(read,1);clock=10000;await m.get('public',load);assert.equal(read,2);
 clock=20000;await assert.rejects(()=>m.get('public',async()=>{throw Error('down')}));await m.get('public',load);assert.equal(read,3);
});
test('title replaces existing public peek only; picker only fetches on explicit open; private copy and admission untouched',()=>{
 const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8'),board=src('js/pvpBoard.js'),picker=src('js/serverPicker.js'),edge=src('supabase/functions/pvp/index.ts'),root=src('js/pvp.js');
 assert.match(board,/if\(hp==='pfp-harbor'\)j=await readPublicHarborDirectory/);assert.match(board,/TITLE_FIRST_MS \+ burstMs\(TITLE_BURST_MS\) : HOME_LIVE_MS/);
 assert.match(picker,/i\.prefix===PUBLIC_PREFIX\?i\.copies:\[\]/);assert.match(picker,/refreshPublicDirectory\(\);/);assert.doesNotMatch(picker,/setInterval|setTimeout/);
 assert.match(root,/readDirectory: readPublicHarborDirectory/);assert.match(root,/hbNet\.lookup\(plan\.prefix,plan\.wantCopy\)/);
 assert.match(edge,/publicHarborMemo\.get\("public",\(\)=>readPublicHarborDirectory\(db\)\)/);
 const client=src('js/harborDirectory.js');assert.match(client,/JSON\.stringify\(\{action:'harbor_directory_v1'\}\)/);assert.doesNotMatch(client,/deviceKey|p_seat|session\(/);
});
