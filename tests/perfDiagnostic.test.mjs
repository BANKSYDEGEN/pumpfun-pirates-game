import test from 'node:test';import assert from 'node:assert/strict';import {createPerfDiagnostic,installPerfDiagnostic,PERF_DIAG_KEY,drawCategory} from '../js/perfDiagnostic.js';
const make=()=>{let t=0,writes=0,data;const storage={getItem(k){assert.equal(k,PERF_DIAG_KEY);return data;},setItem(k,v){assert.equal(k,PERF_DIAG_KEY);writes++;data=v;},removeItem(){data=null;}};return{storage,clock:()=>t,step:v=>t+=v,get data(){return data;},get writes(){return writes;}};};
const meta={quality:'low',mode:'out',gameT:20,sail:3,kn:25.3,snow:true,parallel:false,pr:.375,width:270,height:151,yaw:-12,pitch:8,programs:108,triangles:555000,calls:221,textures:88,geometries:210,username:'PRIVATE',wallet:'not wanted',url:'do not retain'};
test('default disabled performs no storage access, wrapping, source or network',()=>{
 const storage={getItem(){throw Error('must not access');}};assert.equal(createPerfDiagnostic({mode:'',storage}),null);
 const renderer={renderBufferDirect(){}};const original=renderer.renderBufferDirect;
 installPerfDiagnostic(renderer,null);assert.equal(renderer.renderBufferDirect,original);
});
test('real frame stages, optional shader query and actual draw category persist only local bounded numbers',()=>{
 const f=make(),x=createPerfDiagnostic({mode:'1',...f,snapshot:()=>meta});
 x.begin();f.step(30);x.mark('draw');const q=x.drawStart({name:'sea_shark'}, {type:'MeshPhongMaterial'});
 f.step(251);x.uniforms(250);x.drawEnd(q);x.mark('afterDraw');f.step(120);x.uniforms(120);x.end();
 const events=x.report().current;assert.equal(events.filter(e=>e.type==='uniforms').length,2);
 assert.equal(events.find(e=>e.type==='uniforms').category,'shark');
 assert.equal(events.find(e=>e.type==='draw').meta.pr,.375);
 assert.equal(events.filter(e=>e.type==='uniforms')[1].stage,'afterDraw');
 assert.equal(events.filter(e=>e.type==='uniforms')[1].category,'other');
 assert.equal(f.writes,1);
 assert.ok(!f.data.includes('PRIVATE')&&!f.data.includes('wallet')&&!f.data.includes('do not retain'));
 assert.equal(f.data.includes('sea_shark'),false);
 for(let i=0;i<100;i++){f.step(200);x.begin();x.end();}
 assert.equal(x.report().current.length,48);
 assert.ok(JSON.parse(f.data).records.length<=48);
});
test('reload read-only keeps previous sanitized trace and cannot write or wrap',()=>{
 const f=make(),x=createPerfDiagnostic({mode:'1',...f,snapshot:()=>meta});
 x.begin();f.step(200);x.failed('TypeError');x.end();
 const y=createPerfDiagnostic({mode:'read',...f,snapshot:()=>({username:'not allowed'})});
 const report=y.report();assert.ok(report.previous.some(r=>r.type==='frame-error'&&r.errorKind==='TypeError'));
 assert.equal(report.current.length,0);
 const before=f.writes;y.begin();y.mark('draw');y.end();y.failed('PRIVATE');y.lost();y.suspend();
 assert.equal(f.writes,before);assert.equal(y.report().current.length,0);
});
test('suspended hidden time does not invent a frozen-frame gap',()=>{
 const f=make(),x=createPerfDiagnostic({mode:'1',...f,snapshot:()=>meta});
 x.begin();f.step(16);x.end();x.suspend();f.step(600000);
 x.begin();f.step(16);x.end();
 assert.ok(!x.report().current.some(r=>r.type==='gap'));
});
test('opt-in renderer wrapper preserves exact arguments/return, error, receiver, and shader query',()=>{
 const f=make(),diag=createPerfDiagnostic({mode:'1',...f,snapshot:()=>meta});
 const gl={ACTIVE_UNIFORMS:35718,getProgramParameter(p,q){assert.equal(this,gl);f.step(60);return p+q;}};
 const renderer={getContext:()=>gl,renderBufferDirect(...a){assert.equal(this,renderer);assert.equal(a.length,6);return gl.getProgramParameter(1,gl.ACTIVE_UNIFORMS);}};
 installPerfDiagnostic(renderer,diag,f.clock);diag.begin();diag.mark('draw');
 assert.equal(renderer.renderBufferDirect({}, {}, {}, {type:'MeshPhongMaterial'}, {name:'harbor-rig'}, null),35719);
 diag.end();assert.equal(diag.report().current.find(r=>r.type==='uniforms').category,'ship-rig');
 assert.equal(diag.report().current.find(r=>r.type==='draw').category,'ship-rig');
 assert.equal(drawCategory({name:'player-private-name'}),'other');
});
test('tampered local entries are sanitized and not emitted as arbitrary JSON',()=>{
 const storage={getItem:()=>JSON.stringify({schema:1,records:[{type:'gap',ms:200,stage:'PRIVATE',category:'PRIVATE',meta:{wallet:'private',quality:'PRIVATE'}},{type:'bogus',name:'private'}]})};
 const x=createPerfDiagnostic({mode:'read',storage});const r=x.report();assert.equal(r.previous.length,1);
 assert.equal(r.previous[0].stage,'start');assert.equal(r.previous[0].meta.quality,'other');assert.ok(!JSON.stringify(r).includes('PRIVATE'));assert.ok(!JSON.stringify(r).includes('wallet'));
});
