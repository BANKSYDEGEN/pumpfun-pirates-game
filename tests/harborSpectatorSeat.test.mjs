import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
const slice=(start,end)=>{const a=src.indexOf(start),b=src.indexOf(end,a);assert.ok(a>=0&&b>a);return src.slice(a,b);};
const join=slice('  async function specJoinHarbor()','  function hbSpecTick(');
const tick=slice('  function hbSpecTick(','  async function specToHarbor(');
function fixture(){
  const calls=[];let resolveSpec;
  const make=new Function('calls','defer',`const spec={on:true,harbor:true},hb={specCopy:1,specBeatAt:0,specEmptyT:0,pirates:2,n:2};let active=true,where='spec',room={close(){},open:true},isHost=false,hostId=null,roomIdx=1,hbSeatId='old-spectator';const name='Fixture',HB_CAP=null,fleetQa=false,myId='viewer',HARBOR_NET={beat:5};
    const hbSpectatorNet={prefix:'pfp-harbor',call(op,o){calls.push({op,...o});return op==='spec'?defer():Promise.resolve({state:'leave'});},openRoom(){throw Error('stale join must not open a room');}};
    const clearPeers=()=>{},clearLocalAi=()=>{},bossBar=()=>{},livePeers=()=>[{}],K={banner(){}},wire=()=>{};
    ${join}${tick}
    return{hb,spec,join:specJoinHarbor,tick:hbSpecTick,leave(){spec.on=false;spec.harbor=false;active=false;hbSeatId='new-play-seat';}};`);
  const api=make(calls,()=>new Promise(r=>{resolveSpec=r;}));return{api,calls,resolve:()=>resolveSpec({state:'spec',copy:1,pirates:9,n:9})};
}
test('late Harbor spectator heartbeat only releases its old seat, never updates next player counts',async()=>{const {api,calls,resolve}=fixture();api.tick(.1,6000);assert.deepEqual(calls.map(x=>[x.op,x.seat]),[['spec','old-spectator']]);api.leave();resolve();await Promise.resolve();assert.deepEqual(calls.map(x=>[x.op,x.seat]),[['spec','old-spectator'],['leave','old-spectator']]);assert.equal(api.hb.n,2);assert.equal(api.hb.pirates,2);});
test('late Harbor spectator join cannot connect a room after exit',async()=>{const {api,calls,resolve}=fixture();const pending=api.join();await Promise.resolve();assert.deepEqual(calls.map(x=>[x.op,x.seat]),[['leave','old-spectator'],['spec','old-spectator']]);api.leave();resolve();await pending;assert.deepEqual(calls.map(x=>[x.op,x.seat]),[['leave','old-spectator'],['spec','old-spectator'],['leave','old-spectator']]);});
test('leave during initial old-seat release does not submit a new spectator claim',async()=>{const {api,calls}=fixture();const pending=api.join();api.leave();await pending;assert.deepEqual(calls.map(x=>[x.op,x.seat]),[['leave','old-spectator']]);});
