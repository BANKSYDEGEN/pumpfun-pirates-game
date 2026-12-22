import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { addCrew, applyShipCrewRoster, dressCrew } from '../js/crew.js';
import { changeRoster, cleanRoster, rosterSeats } from '../js/shipCrewRoster.js';

function ship(){
 const body=new THREE.Group();
 const lod=addCrew(body,{guns:[{x:1,y:0,z:2,sx:1,i:0},{x:-1,y:0,z:2,sx:-1,i:0}],helm:{x:0,y:0,z:5}});
 body.add(lod);
 return {body,lod,seats:lod.userData.seats,mesh:lod.children[0]};
}

test('swap only one rendered station, keep the captain, outfit, count and positions',()=>{
 const {body,lod,seats,mesh}=ship(), before=mesh.geometry, stations=seats.map(x=>x.o);
 let disposed=0;before.addEventListener('dispose',()=>disposed++);
 dressCrew(body,'classic');
 assert.deepEqual(rosterSeats(seats).map(x=>x.key),['port:1','starboard:1']);
 assert.equal(applyShipCrewRoster(body,{'starboard:1':'inez'}),true);
 assert.equal(disposed,1); assert.notEqual(mesh.geometry,before);
 assert.deepEqual(seats.map(x=>x.lookV),[undefined,43,undefined]);
 assert.deepEqual(seats.map(x=>x.o),stations);
 assert.equal(lod.userData.outfit,'classic');
 const selected=mesh.geometry;applyShipCrewRoster(body,{'starboard:1':'inez'});
 assert.equal(mesh.geometry,selected);
 applyShipCrewRoster(body,{}); assert.ok(seats.every(x=>x.lookV===undefined));
});
test('validated browser data replays on a replacement hull and never edits another ship',()=>{
 const a=ship(), b=ship(); let roster=changeRoster({},'port:1','mara');
 roster=changeRoster(roster,'starboard:1','silas');
 assert.deepEqual(cleanRoster(JSON.parse(JSON.stringify(roster))),roster);
 applyShipCrewRoster(a.body,roster);assert.ok(b.seats.every(x=>x.lookV===undefined));
 applyShipCrewRoster(b.body,roster);assert.deepEqual(b.seats.map(x=>x.lookV),[34,49,undefined]);
 assert.deepEqual(changeRoster(roster,'captain:1','inez'),roster);
 assert.deepEqual(cleanRoster({'port:1':'bad','port:0':'mara','__proto__':'mara'}),{});
 assert.deepEqual(changeRoster(roster,'port:1',''),{'starboard:1':'silas'});
});
