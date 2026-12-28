import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {restoreFifthLight,reduceFifthLight,storyKey} from '../js/dock/fifthLightLocal.js';
import {jobs,locate} from '../js/dock/fifthLightRoute.js';
import {beacons} from '../js/dock/lights.js';
import {lighthouseGallery} from '../js/dock/lighthouseClimb.js';
import {cue,earned} from '../js/dock/fifthLightScenes.js';
const accept={ok:true,receipt:'first_voyage_redcoat_accepted_v1'},shirt={ok:true,receipt:'first_voyage_shirt_v1',price:0,owned:true,item:'gear:outfit:shirt',outfit:'shirt'},hand={ok:true,receipt:'first_voyage_redcoat_v1',item:shirt.item};
test('nine playable stages, no payout or grant fields, distinct four lighthouse and fort identifiers',()=>{
 let s=restoreFifthLight(null);const scenes=[];
 const apply=(op,extra={})=>{const last=s;s=reduceFifthLight(s,{stage:s.stage,op,near:true,...extra});const c=cue({...last,cycle:0},{...s,cycle:0});if(c)scenes.push(c.id);return last!==s;};
 assert.equal(apply('accept'),false);assert(apply('accept',{receipt:accept}));
 assert(!apply('claim',{receipt:{...shirt,price:1}}));assert(apply('claim',{receipt:shirt}));
 assert(!apply('claim',{receipt:{...shirt,item:'gear:outfit:tank',outfit:'tank'}}));assert(!apply('return',{receipt:{...hand,item:'gear:outfit:tank'}}));
 s=restoreFifthLight(JSON.parse(JSON.stringify(s)));assert(apply('return',{receipt:hand}));
 assert(!apply('inspectGear',{value:'cutlass'}));assert(apply('accept'));assert(!apply('inspectGear',{value:'navy'}));assert(apply('inspectGear',{value:'cutlass'}));
 assert(apply('accept'));assert(apply('inspectGear',{value:'navy'}));
 assert(apply('accept'));assert(!apply('paint',{applied:false}));assert(apply('paint',{applied:true}));
 assert(apply('accept'));assert(!apply('deliver'));assert(apply('pickup'));assert(apply('deliver'));
 assert(apply('accept'));for(const b of beacons){assert(apply('lamp',{value:b.id}));if(s.stage===5)assert(!apply('lamp',{value:b.id}));}
 assert(apply('accept'));assert(!apply('inspect',{hull:0}));assert(apply('inspect',{hull:1}));
 assert(apply('accept'));assert(!apply('haul',{paid:false}));assert(apply('haul',{paid:true}));
 assert(apply('accept'));assert(!apply('patrol',{paid:true,spawn:39}));
 for(const spawn of [40,41,42,51]){assert(apply('patrol',{paid:true,spawn}));if(s.stage===8)assert(!apply('patrol',{paid:true,spawn}));}
 assert.equal(s.stage,9);assert(!s.accepted);assert.equal(earned(s).length,6);assert.deepEqual(scenes,['mist','colors','rum','four','bill','home']);
 assert.deepEqual(Object.keys(s).sort(),['accepted','cask','fort','lamps','shirt','stage','step','v'].sort());
});
test('a malformed local story does not create economic state or consume legacy progress',()=>{
 assert.equal(restoreFifthLight({v:1,stage:999,accepted:true}).stage,0);
 assert.deepEqual(restoreFifthLight({v:1,stage:8,accepted:true,fort:[39,40,40,41,100,42,43]}).fort,[40,41,42]);
 const old='pfp.chapterOne.harbor.v1.device';assert.notEqual(storyKey('device'),old);assert.notEqual(storyKey('device'),storyKey('account:A'));
 const src=fs.readFileSync(new URL('../js/dock/fifthLight.js',import.meta.url),'utf8');
 assert.doesNotMatch(src,/inv\.call|first_light|serverGold|\.delta|pvp_isl_move|pvp_xp_award/);
 assert.match(src,/r\?\.reward\?\.protocol==='voyage_starter_reward_v1'\)paidStarter\(r.reward\)/);
 assert.match(src,/ctx.starterShirt\(null,'redeem'\)/);
});
const coords={story_redcoat:[270,66],shop_clothes:[293,11],sword_shop:[354,79],musket_shop:[344,79],shop_upgrades:[288,86],story_ned:[317,61],story_goldie:[219,212],cape_ember:[1022,668],mm_rum_works:[1000,-165.7],mm_crate_windmill:[1012.4,-168.25]};
const towers=beacons.map(({id},i)=>{const [x,z]=[[132,168],[145,-285],[1450,-270],[1310,710]][i];return{id,x:x-890,z:z-150,y:2.4,opts:i?{height:14,yaw:0,base:'apron',sandWalk:{entryY:0}}:{height:20,yaw:0,climbable:true}};});
const w={active:true,x:0,y:0,z:0,body:{}},stand={x:196,z:14,y:0};
const ctx={world:{footInteract:[],ground:()=>0,paintStands:new Map([['B5',stand]])},walker:{w},foot:()=>true,hero:()=>w,battle:{me:{}},layout:{interact:Object.entries(coords).map(([id,[x,z]])=>({id,x,z})),FM:{LIGHTHOUSES:towers},footToHarbor:(x,z)=>[x+890,z+150],CO:{t2w:(x,z)=>[-640-z,-90+x]}},atStand:()=>w.x===196,mooredBerth:()=>({id:'B5'}),hull:()=>1,activity:()=>({}),crate:()=>null};
test('all nine givers, actual route restriction and separate shop / hand-in',()=>{
 for(let n=0;n<9;n++){
  const s={...restoreFifthLight(null),stage:n};
  const p=locate(ctx,s);assert(p.goal,jobs[n].id);Object.assign(w,{x:p.goal.x,z:p.goal.z,y:p.goal.y||0});
  assert(locate(ctx,s).close,jobs[n].id);assert(!locate({...ctx,foot:()=>false},s).close);w.swim=true;assert(!locate(ctx,s).close);w.swim=false;
 }
 const starter={...restoreFifthLight(null),accepted:true};assert.equal(locate(ctx,starter).op,'claim');assert.equal(locate(ctx,{...starter,shirt:shirt.item}).op,'return');
 for(const t of towers){const {id,x,z,y,opts}=t;const g=lighthouseGallery(opts.height,0,opts.sandWalk?{rise:1.2,entryY:0}:null);Object.assign(w,{x:x+890+g.topLand,z:z+150,y});const s={...starter,stage:5};assert(!locate(ctx,s,id).close);w.y+=g.floor;assert(locate(ctx,s,id).close);}
});
