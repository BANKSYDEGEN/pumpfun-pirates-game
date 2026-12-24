import test from 'node:test';import A from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('..',import.meta.url));
test('owner admin menu actual delegated start and stop buttons invoke dock; guests and URL dev bypass do not mount',()=>{
 const script=`
 import {fakeDom} from './tests/helpers/fakeDom.mjs';
 const D=fakeDom({host:'game.pumpfunpirates.com',search:'?banksy=1'});
 let calls=[];
 globalThis.__ownerHint=true;globalThis.__invApi=async a=>a==='admin_status'?(process.env.TEST_OWNER==='yes'?{ok:true,owner:true}:{ok:false,status:403}):{ok:false};
 const {initAdminMenu}=await import('./js/adminMenu.js');
 const dock={on:true,startThornPractice:async()=>{calls.push('start');return{ok:true}},stopThornPractice:()=>{calls.push('stop');return{ok:true}},thornPracticeStatus:()=>({state:'idle'})};
 const a=initAdminMenu({dock:()=>dock,pvp:()=>({where:'harbor',spectating:false}),game:{}});
 await new Promise(r=>setTimeout(r,35));a.setOpen(true);const p=D.doc.getElementById('pfp-admin');
 const click=key=>{const b={dataset:{a:key},closest:()=>null};p?.dispatch('click',{target:{closest:s=>s==='button'?b:null}});};
 click('thorn-practice-start');await new Promise(r=>setImmediate(r));const closed=!a.open;
 a.setOpen(true);click('thorn-practice-stop');await new Promise(r=>setImmediate(r));
 console.log(JSON.stringify({owner:a.owner,calls,closed,button:p?.innerHTML?.includes('START PRACTICE RAID')||false,globalLocked:/disabled>START EVENT/.test(p?.innerHTML||'')}));process.exit(0);
 `;
 const run=owner=>JSON.parse(execFileSync(process.execPath,['--import','./tests/helpers/adminRegister.mjs','--input-type=module','-e',script],{cwd,encoding:'utf8',env:{...process.env,TEST_OWNER:owner}}).trim().split('\n').at(-1));
 A.deepEqual(run('yes'),{owner:true,calls:['start','stop'],closed:true,button:true,globalLocked:true});
 A.deepEqual(run('no'),{owner:false,calls:[],closed:true,button:false,globalLocked:false});
});
