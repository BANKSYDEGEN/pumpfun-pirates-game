import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const src=read('js/dock/plaza.js'),start=src.indexOf('const boardFrustum='),end=src.indexOf('export function createPlaza');
assert.ok(start>=0&&end>start);
// Exact exported gate, without importing the unrelated browser-only world/UI
// modules into Node. The browser fixture exercises the entire createPlaza.
const threeURL=new URL('../vendor/three-0.165.0/build/three.module.min.js',import.meta.url).href;
const {plazaBoardDemand:demand}=await import('data:text/javascript;base64,'+Buffer.from('import * as THREE from '+JSON.stringify(threeURL)+';\n'+src.slice(start,end)).toString('base64'));
const parent=new T.Group(),mesh=new T.Mesh(new T.PlaneGeometry(10.62,6.38));
parent.position.set(212,4,49);parent.rotation.y=.43;parent.add(mesh);
const center=mesh.getWorldPosition(new T.Vector3()),cam=new T.PerspectiveCamera(55,16/9,.1,3000);
function move(distance,facing){cam.position.copy(center).add(new T.Vector3(0,0,distance));cam.lookAt(center.clone().add(new T.Vector3(facing?0:1000,0,facing?0:distance)));cam.updateMatrixWorld(true);}
test('far offscreen physical board consumes no polling demand',()=>{move(400,false);assert.equal(demand(mesh,cam),false);});
test('near board warms even facing away, distant frustum remains live',()=>{move(45,false);assert.equal(demand(mesh,cam),true);move(400,true);assert.equal(demand(mesh,cam),true);});
test('hidden tab wins; explicit panel, optics, unknown camera preserve demand',()=>{move(400,false);assert.equal(demand(mesh,cam,{scope:true,hidden:true}),false);assert.equal(demand(mesh,cam,{panelOpen:true}),true);assert.equal(demand(mesh,cam,{scope:true}),true);assert.equal(demand(mesh,null),true);});
test('dock passes actual camera and alternate-view fallback; existing three sources and 60s cadence remain',()=>{const dock=read('js/dock/index.js');assert.match(dock,/plaza\.update\(shown,[^\n]+camera,scope:!!\(landScope\|\|deckWalk\?\.scope\|\|tut\|\|renderer\?\.xr\?\.isPresenting\)/);assert.match(src,/now - lastBoards > 60000/);assert.match(src,/ready\.every\(Boolean\)&&ticket===boardTicket/);assert.match(src,/boardDeferred&&!busyB&&previews\.size/);assert.match(src,/readPlayerProgress\(\{board:true\}\)/);assert.match(src,/fetchKillsTop\('all'\)/);assert.match(src,/leaderboard\.getTop\(n,'all'\)/);});
