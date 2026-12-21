import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import './helpers/threeRegister.mjs';
import {mergeWorld,worldOf,NFT_AURA_ID,WORLD_MAX} from '../supabase/functions/pvp/adminWorld.ts';
const cwd=fileURLToPath(new URL('..',import.meta.url));
test('admin shortcuts use the existing screens, reject non-owner/wrong Harbor/identity switch',()=>{
 const code=`
 import {fakeDom} from './tests/helpers/fakeDom.mjs';
 const D=fakeDom({host:'game.pumpfunpirates.com'});const E=D.doc.createElement('i').constructor; E.prototype.setAttribute=function(){};E.prototype.replaceChildren=function(...a){this.children=a;};
 globalThis.__ownerHint=true;
 let allow=true, delayed, hold=false,shop=false;
 globalThis.__invApi=async a=>a==='admin_status'?(hold?new Promise(resolve=>{delayed=resolve;}):{ok:allow,owner:allow}):{ok:false};
 const {initAdminMenu}=await import('./js/adminMenu.js');
 const pvp={where:'harbor',spectating:false};const a=initAdminMenu({dock:()=>({on:true}),pvp:()=>pvp,game:{}});
 await new Promise(r=>setTimeout(r,35));const calls=[];window.openShop=async x=>{calls.push(x);return shop;};
 a.setOpen(true);const p=D.doc.getElementById('pfp-admin');
 const click=key=>{const b={dataset:{a:'shop',shop:key},closest:()=>null};p.dispatch('click',{target:{closest:s=>s==='button'?b:null}});};
 const wait=()=>new Promise(r=>setImmediate(r));const checks=[];
 click('clothes');await wait();checks.push(a.open);
 shop=true;click('accessories');await wait();checks.push(a.open);
 a.setOpen(true);click('crew');await wait();checks.push(a.open);
 a.setOpen(true);click('ships');await wait();checks.push(a.open);
 allow=false;click('crew');await wait();
 allow=true;pvp.where='arena';click('crew');await wait();pvp.where='harbor';pvp.spectating=true;click('crew');await wait();pvp.spectating=false;click('__proto__');await wait();
 hold=true;click('crew');await wait();for(const f of D.win.ls['pfp-xp-identity'])f({});delayed({ok:true,owner:true});await wait();
 console.log(JSON.stringify({calls,checks,markup:/Clothing.*Accessories.*Crew.*Ship Skins/.test(p.innerHTML)}));process.exit(0);
 `;
 const out=JSON.parse(execFileSync(process.execPath,['--import','./tests/helpers/adminRegister.mjs','--input-type=module','-e',code],{cwd,encoding:'utf8'}).trim().split('\n').at(-1));
 assert.deepEqual(out,{calls:[{vendor:'clothes',tab:'gear',from:'island'},{vendor:'accessories',tab:'gear',from:'island'},{vendor:'crew',tab:'wardrobe',from:'island'},{vendor:'ships',tab:'skins',from:'island'}],checks:[true,false,false,false],markup:true});
});
test('server world record is strict boolean, separate from weather and exempt from collider cap',()=>{
 const a=NFT_AURA_ID,env={storm:.2},old={'!env':env,prop:{real:true}};
 for(const v of [false,'false',{},[false],{nftAura:0},{nftAura:'false'}])assert.equal(mergeWorld(old,{[a]:v}).error,'bad record');
 const off=mergeWorld(old,{[a]:{nftAura:false,extra:'ignored'}}).pieces;
 assert.deepEqual(off,{...old,[a]:{nftAura:false}});
 assert.deepEqual(worldOf(off),{'!env':env,[a]:{nftAura:false}});
 assert.equal(worldOf({[a]:{nftAura:'false'}})[a],undefined);
 assert.deepEqual(mergeWorld(off,{[a]:null}).pieces,old);
 const full=Object.fromEntries(Array.from({length:WORLD_MAX},(_,i)=>['!col_'+i.toString(36).padStart(4,'0'),{}]));
 assert.ok(mergeWorld(full,{[a]:{nftAura:true}}).pieces);
});
test('owner controls global aura independently of local weather with confirmed replies only',async()=>{
 const {createWorldAdmin}=await import('../js/adminWorld.js'), game={},calls=[],pokes=[];
 let own=false,ok=true,at='2026-12-21T10:00:02Z',remote={};
 const w=createWorldAdmin({dock:()=>null,game,isOwner:()=>own,send:(...a)=>pokes.push(a),toast:()=>{},invRead:async()=>({ok:true,at,world:remote}),
 call:async(action,args)=>{calls.push({action,args});return ok?{ok:true,world:args.set,at}:{ok:false};}});
 await w.fetchWorld();assert.equal(game.nftAura,true);
 await w.click({dataset:{w:'aura'}});assert.equal(calls.length,0);
 own=true;w.st.sync=false;ok=false;await w.click({dataset:{w:'aura'}});assert.equal(game.nftAura,true);
 ok=true;await w.click({dataset:{w:'aura'}});assert.equal(game.nftAura,false);
 assert.deepEqual(calls.at(-1),{action:'admin_world_put',args:{set:{[NFT_AURA_ID]:{nftAura:false}}}});
 assert.deepEqual(pokes,[['adm',{k:'aura'}]]);
 at='2026-12-21T10:00:01Z';await w.fetchWorld();assert.equal(game.nftAura,false,'stale public read cannot undo save');
 at='2026-12-21T10:00:03Z';remote={[NFT_AURA_ID]:{nftAura:true}};await w.fetchWorld();assert.equal(game.nftAura,true);
 own=false;remote={[NFT_AURA_ID]:{nftAura:false}};await w.fetchWorld();assert.equal(game.nftAura,false);
});
test('actual admin endpoint denies non-owner mutation and confirms shared aura without touching terrain rev',()=>{
 const code=`
 import {register} from 'node:module';import assert from 'node:assert/strict';
 register('./tools/roundabout_blender/node/hooks.mjs',import.meta.url);
 const {adminAction}=await import('./supabase/functions/pvp/admin.ts');
 const row={pieces:{tree:{x:5},'!env':{storm:.15}},rev:44,updated_at:'2026-12-21T09:00:00Z'};
 let writes=0;const db={from(name){assert.equal(name,'pvp_terrain');const q={select(){return q;},eq(){return q;},async maybeSingle(){return{data:{...row}};},update(v){writes++;Object.assign(row,v);const u={eq(){return u;},async select(){return{data:[{id:'island'}]};}};return u;}};return q;}};
 const ctx=who=>({db,whoAmI:async()=>who,json:(status,body)=>({status,body}),now:()=>Date.parse('2026-12-21T10:00:00Z')});
 const body={set:{'!nftaura':{nftAura:false}}};
 for(const who of [null,{owner:false}])assert.equal((await adminAction(ctx(who),'admin_world_put',body)).status,403);
 assert.equal(writes,0);
 assert.equal((await adminAction(ctx({owner:true}),'admin_world_put',body)).status,200);
 assert.equal(writes,1);assert.equal(row.rev,44);assert.deepEqual(row.pieces.tree,{x:5});
 const field=(await adminAction(ctx(null),'admin_world_get',{})).body.world;
 assert.deepEqual(field,{'!env':{storm:.15},'!nftaura':{nftAura:false}});
 assert.equal((await adminAction(ctx({owner:true}),'admin_world_put',{set:{'!nftaura':{nftAura:'false'}}})).status,400);
 assert.equal(writes,1);
 `;
 execFileSync(process.execPath,['--input-type=module','-e',code],{cwd,encoding:'utf8'});
});
