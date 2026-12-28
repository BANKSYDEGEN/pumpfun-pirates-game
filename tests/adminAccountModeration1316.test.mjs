import test from 'node:test';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
test('real owner admin menu confirms canonical account ban and unban, refuses cancellation and identity loss',()=>{
 const cwd=fileURLToPath(new URL('..',import.meta.url));
 const out=execFileSync(process.execPath,['--import','./tests/helpers/adminRegister.mjs','tests/moderation-real-menu.mjs'],{cwd,encoding:'utf8'});
 assert.match(out,/Real initAdminMenu.*owner click/);
});

test('confirmed banned ticket and unavailable moderation validation cannot become a public socket',async()=>{
 const {Room}=await import('../js/net.js');
 const old=globalThis.WebSocket;let sockets=0;
 globalThis.WebSocket=class{constructor(){sockets++;throw Error('no network allowed')}};
 try{
  for(const ticket of [{banned:true,state:'banned'},{moderationUnavailable:true}]){
   const client=new Room('pfp-party-test',{ticket:async()=>ticket,requirePrivate:true});
   await assert.rejects(client.connect());assert.equal(sockets,0);
   client.open=true;client.isPrivate=true;let closed=0,status='';client.close=()=>closed++;client.onStatus=v=>status=v;
   await client.refresh();assert.equal(closed,1);assert.equal(status,'limit');
  }
  const legacy=new Room('pfp-party-test',{ticket:async()=>null});assert.equal(await legacy.ticket(),null);
 }finally{globalThis.WebSocket=old;}
});
