import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
import {readFileSync} from 'node:fs';
const {isPirateNFT,chainAura,nftAuraAction,makeNFTStatus,walletHolderAction,PIRATE_NFT_COLLECTION}=await import('../supabase/functions/pvp/nftAura.ts');
const {createNftAura}=await import('../js/dock/nftAura.js');
const W='11111111111111111111111111111111', OTHER='So11111111111111111111111111111111111111112', AUTH='pievvT8aWoNdqouamNxgoLahLkfhg8gYBFFz8AANpfp';
const NFT={id:'mint',interface:'V1_NFT',burnt:false,ownership:{owner:W},grouping:[{group_key:'collection',group_value:PIRATE_NFT_COLLECTION}],authorities:[{address:AUTH,scopes:['full']}]};
test('ownership is exact, no token, replica, unrelated authority, transferred, unverified, or burned assets',()=>{
 assert.ok(isPirateNFT(NFT,W));assert.equal(isPirateNFT(NFT,OTHER),false);
 for(const x of [{burnt:true},{interface:'FungibleToken'},{authorities:[]},{grouping:[{group_key:'collection',group_value:PIRATE_NFT_COLLECTION,verified:false}]},{grouping:[{group_key:'collection',group_value:OTHER}]}])assert.equal(isPirateNFT({...NFT,...x},W),false);
});
test('chain resolver sends only public verified-wallet address and exact collection; errors fail closed',async()=>{
 const req=async(url,p)=>{const {params}=JSON.parse(p.body);assert.equal(params.ownerAddress,W);assert.deepEqual(params.grouping,['collection',PIRATE_NFT_COLLECTION]);assert.equal(params.options.showUnverifiedCollections,false);assert.ok(!p.body.includes('token":"'));return Response.json({result:{items:[NFT],total:1}})};
 assert.equal(await chainAura(W,req,'fixture'),true);
 assert.equal(await chainAura(W,async()=>Response.json({result:{items:[],total:0}})),false);
 assert.equal(await chainAura(W,async()=>Response.json({result:{items:[],total:33}})),null);
 assert.equal(await chainAura(W,async()=>{throw Error('offline')}),null);
 assert.equal(await chainAura('bad',()=>{throw Error('not called')}),null);
});
const json=(status,b)=>Response.json(b,{status});
function dbFixture(){
 const now=new Date().toISOString(),until=new Date(Date.now()+120000).toISOString();
 const source={
  pvp_admin_presence:[
   {net_id:'myself12',pid:'pid1',room:'Harbor #1',updated_at:now},
   {net_id:'peer0001',pid:'pid2',room:'Harbor #1',updated_at:now,nft_aura_wallet:OTHER,nft_aura_holder:true,nft_aura_until:until},
   {net_id:'peer0002',pid:'pid3',room:'Harbor #1',updated_at:now,nft_aura_wallet:OTHER,nft_aura_holder:true,nft_aura_until:until},
   {net_id:'peer0003',pid:'pid4',room:'Harbor #1',updated_at:now,nft_aura_wallet:OTHER,nft_aura_holder:true,nft_aura_until:'2000-01-01'},
  ],
  pvp_harbor_seats:['myself12','peer0001','peer0002','peer0003'].map(net=>({seat:net+'suffix88',prefix:net==='peer0002'?'pfp-harbor-private':'pfp-harbor',copy:1,seen:now,state:'play'}))
 };
 const db={rpc:async()=>({data:true}),from:(table)=>{
  let preds=[],update=null;
  const v={select:()=>v,eq:(a,b)=>{preds.push(x=>x[a]===b);return v},gt:(a,b)=>{preds.push(x=>x[a]>b);return v},in:(a,b)=>{preds.push(x=>b.includes(x[a]));return v},or:()=>v,order:()=>v,limit:()=>v,update:(x)=>{update=x;return v},maybeSingle:async()=>({data:source[table].find(x=>preds.every(f=>f(x)))||null}),
   then:fn=>{const data=source[table].filter(x=>preds.every(f=>f(x)));if(update)for(const x of data)Object.assign(x,update);return Promise.resolve(fn({data}));}
  };return v;
 }};
 return {db,source};
}
test('actual edge action requires a signed owner for self, caches checks, returns only current same-copy eligible peers, and clears on guest',async()=>{
 const {db,source}=dbFixture();let who={pid:'pid1',wallet:W},runs=0;
 const lookup=async x=>{assert.equal(x,W);runs++;return true;};
 const invoke=async b=>{const r=await nftAuraAction({db,whoAmI:()=>Promise.resolve(who),json},b,lookup);return [r.status,await r.json()];};
 const req={net_id:'myself12',peers:['peer0001','peer0002','peer0003'],wallet:OTHER,holder:true};
 const [status,a]=await invoke(req);assert.equal(status,200);assert.equal(a.holder,true);assert.deepEqual(Object.keys(a.peers),['peer0001']);assert.ok(!JSON.stringify(a).includes(W)&&!JSON.stringify(a).includes(OTHER));
 await invoke(req);assert.equal(runs,1);
 assert.equal((await invoke({...req,net_id:'peer0001'}))[1].holder,false);assert.equal(runs,1);
 who={pid:'pid1',wallet:null};assert.equal((await invoke(req))[1].holder,false);assert.equal(source.pvp_admin_presence[0].nft_aura_wallet,null);
 who=null;assert.equal((await invoke(req))[0],401);
});
test('only the verified admin can suppress their own aura; other holders stay visible',async()=>{
 const {db,source}=dbFixture();
 let who={pid:'pid1',wallet:W,owner:false},calls=0;
 const c={db,whoAmI:async()=>who,json}, lookup=async()=>{calls++;return true;};
 const req={net_id:'myself12',peers:['peer0001']};
 const ask=async b=>(await nftAuraAction(c,b,lookup)).json();
 assert.equal((await ask({...req,showSelf:false})).holder,true);
 who={...who,owner:true};
 const off=await ask({...req,showSelf:false});assert.equal(off.holder,false);assert.ok(off.peers.peer0001>0);
 assert.equal(source.pvp_admin_presence[0].nft_aura_wallet,null);assert.equal(source.pvp_admin_presence[1].nft_aura_holder,true);
 who={pid:'pid2',wallet:OTHER,owner:false};
 const peer=await ask({net_id:'peer0001',peers:['myself12']});assert.equal(peer.peers.myself12,undefined);
 who={pid:'pid1',wallet:W,owner:true};assert.equal((await ask(req)).holder,true);assert.equal(calls,2);
});
test('existing signed token status and aura share a bounded NFT provider memo',async()=>{
 let n=0,t=100,owns=true;
 const check=makeNFTStatus(async()=>{n++;return owns;},()=>t);
 assert.deepEqual(await Promise.all([check(W),check(W),check(W)]),[true,true,true]);assert.equal(n,1);
 assert.equal(await check(W),true);assert.equal(n,1);
 t+=181000;owns=false;assert.equal(await check(W),false);assert.equal(n,2);
 assert.equal(await check('bad'),null);assert.equal(n,2);
});
test('personal switch does not clear peer glow; turn-on rechecks ownership',async()=>{
 let on=true,t=0;const self=new T.Group(),peer=new T.Group(),camera=new T.PerspectiveCamera(),calls=[];
 const c=createNftAura({local:()=>self,peers:()=>new Map([['peer0001',{pirate:{object:peer}}]]),net:()=> 'myself12',wallet:()=>W,room:()=> 'pfp-harbor-1',enabled:()=>true,showSelf:()=>on,now:()=>t,makeMaterial:()=>new T.SpriteMaterial(),call:async(a,b)=>{calls.push(b);return {ok:true,holder:b.showSelf!==false,selfTtl:1000,peers:{peer0001:1000}};}});
 await c.tick(true,camera);await c.tick(true,camera);assert.equal(self.children[0].visible,true);assert.equal(peer.children[0].visible,true);
 on=false;t+=20;const flight=c.tick(true,camera);assert.equal(self.children[0].visible,false);assert.equal(peer.children[0].visible,true);await flight;assert.equal(calls.at(-1).showSelf,false);
 on=true;t+=20;await c.tick(true,camera);await c.tick(true,camera);assert.equal(self.children[0].visible,true);assert.equal(peer.children[0].visible,true);assert.equal(calls.at(-1).showSelf,undefined);
 c.clear();
});

test('renderer uses only server-marked local/peer IDs, removes expiry, sign-out, far, and global disabled',async()=>{
 const self=new T.Group(),known=new T.Group(),others=new T.Group(),camera=new T.PerspectiveCamera();
 const ps=new Map([['peer0001',{pirate:{object:known}}],['peer0002',{pirate:{object:others},holder:true}]]);
 let t=0,w=W,active=true,realm='pfp-harbor-1',n=0;
 const m=()=>new T.SpriteMaterial();
 const ctrl=createNftAura({local:()=>self,peers:()=>ps,net:()=> 'myself12',wallet:()=>w,room:()=>realm,enabled:()=>active,now:()=>t,makeMaterial:m,call:async(a,b)=>{
  n++;assert.equal(a,'nft_aura');assert.deepEqual(Object.keys(b),['net_id','peers']);return {ok:true,holder:true,selfTtl:1000,peers:{peer0001:1000}};
 }});
 const o=g=>g.getObjectByName('verified-pirate-nft-aura');
 await ctrl.tick(true,camera);await ctrl.tick(true,camera);
 assert.equal(o(self)?.visible,true);assert.equal(o(known)?.visible,true);assert.equal(o(others),undefined);assert.equal(n,1);
 known.position.x=111;t=100;await ctrl.tick(true,camera);assert.equal(o(known).visible,false);
 t=1200;await ctrl.tick(true,camera);assert.equal(o(self).visible,false);
 w='';t=1300;await ctrl.tick(true,camera);await ctrl.tick(true,camera);assert.equal(o(self).visible,false);
 active=false;t=1400;await ctrl.tick(true,camera);assert.equal(o(known).visible,false);
 ctrl.clear();assert.equal(o(known),undefined);
});
test('wrong-wallet async reply never paints an aura',async()=>{
 const self=new T.Group();let w=W,resolve;
 const ctrl=createNftAura({local:()=>self,peers:()=>new Map(),net:()=> 'myself12',wallet:()=>w,room:()=> 'pfp-harbor-1',enabled:()=>true,now:()=>0,makeMaterial:()=>new T.SpriteMaterial(),call:()=>new Promise(r=>{resolve=r})});
 const c=new T.PerspectiveCamera(),p=ctrl.tick(true,c);await Promise.resolve();w='';await ctrl.tick(true,c);resolve({ok:true,holder:true,selfTtl:1000});await p;assert.equal(self.children.length,0);
});
test('existing signed wallet check reads both asset types, and manual rescan touches only that wallet’s aura cache',async()=>{
 const {db,source}=dbFixture(),reads=[],rates=[];
 source.pvp_holder_claims=[{wallet:W,day:'2026-12-21'}];
 source.pvp_admin_presence[0].nft_aura_wallet=W;
 source.pvp_admin_presence[0].nft_aura_until='2099-01-01';
 let permit=true, result=true,token=2;
 db.rpc=async(name,args)=>{rates.push([name,args]);return {data:permit};};
 const c={db,sessionWallet:async t=>t==='signed'?W:null,holderStatus:async(w,f)=>{reads.push(['tokens',w,f]);return{holder:token>0,sunk:0,ahoy:token}},indyDay:()=> '2026-12-21',daily:100,json};
 const nft=async(w,f)=>{reads.push(['nfts',w,f]);return result;};
 const run=(b)=>walletHolderAction(c,b,nft);
 assert.equal((await run({wallet:W,rescan:true})).status,401);assert.equal(reads.length,0);
 const ordinary=await (await run({token:'signed'})).json();assert.equal(ordinary.holder,true);assert.equal(ordinary.nftHolder,true);assert.equal(ordinary.claimed,true);assert.deepEqual(reads,[['tokens',W,false],['nfts',W,false]]);assert.equal(rates.length,0);
 token=0;result=false;const manual=await (await run({token:'signed',wallet:OTHER,rescan:true})).json();
 assert.equal(manual.holder,false);assert.equal(manual.nftHolder,false);assert.equal(manual.nftChecked,true);assert.deepEqual(reads.slice(-2),[['tokens',W,true],['nfts',W,true]]);
 assert.equal(source.pvp_admin_presence[0].nft_aura_until,null);assert.notEqual(source.pvp_admin_presence[1].nft_aura_until,null);
 permit=false;assert.equal((await run({token:'signed',rescan:true})).status,429);assert.equal(reads.length,4);
 permit=true;result=null;source.pvp_admin_presence[0].nft_aura_until='2099-01-01';
 assert.equal((await (await run({token:'signed',rescan:true})).json()).nftChecked,false);assert.equal(source.pvp_admin_presence[0].nft_aura_until,'2099-01-01');
});
test('Harbor updates actual pirate roots and warm payloads exactly once',()=>{
 const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 assert.match(src('js/dock/index.js'),/nftAura\.tick\(on&&inHarbor\(\),camera\)/);
 assert.equal(src('js/preloadList.js').split('js/dock/nftAura.js').length,2);
 assert.equal(src('sw.js').split('// BEGIN GENERATED RELEASE INTEGRITY')[0].split('js/dock/nftAura.js').length,2);
 assert.match(src('supabase/functions/pvp/index.ts'),/case "holder": return await walletHolderAction/);
 assert.match(src('js/pvpSave.js'),/api\('holder', \{ token: s.token, \.\.\.\(rescan/);
 assert.match(src('index.html'),/id="pvp-wallet-rescan"[^>]*hidden/);
 assert.match(src('js/pvp.js'),/addEventListener\('click',rescanWallet\)/);
 assert.match(src('supabase/functions/pvp/index.ts'),/case "nft_aura": return await nftAuraAction\(\{ db, whoAmI, json \}, b\)/);
});
