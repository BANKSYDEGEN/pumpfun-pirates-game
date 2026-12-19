import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const THREE=await import('three');
const text=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
const a=text.indexOf('const _mp = new THREE.Vector3();'), b=text.indexOf('function updateBalls(',a);
test('outward clearance changes shot position but the visible flash stays with the moving game model socket',()=>{
  const scene=new THREE.Scene(), hull=new THREE.Group(), model=new THREE.Group(), muzzle=new THREE.Object3D();
  scene.add(hull);hull.add(model);model.add(muzzle);muzzle.position.set(2.5,1.25,0);
  hull.userData.beam=6;
  const calls=[];
  const fx={muzzle:(p,d)=>calls.push([p.clone(),d.clone()])};
  const sideDir=(o)=>new THREE.Vector3(Math.cos(o.yaw),0,-Math.sin(o.yaw));
  const run=new Function('THREE','fx','scene','window','gunList','sideDir',text.slice(a,b)+'return launchBall;')
    (THREE,fx,scene,{},()=>[muzzle],sideDir);
  for (const [x,y,z,yaw,roll] of [[0,0,0,0,0],[12,.2,2,.65,.04],[17,-.7,-8,1.1,.30]]){
    hull.position.set(x,y,z);hull.rotation.y=yaw;model.rotation.z=roll;
    const owner={x,z,yaw,mesh:hull}, mesh=new THREE.Object3D(), v=sideDir(owner).multiplyScalar(17);v.y=1;
    const shot={owner,muzzle,mesh,v:v.clone(),side:'port'};
    run(shot);
    const socket=muzzle.getWorldPosition(new THREE.Vector3());
    assert.ok(calls.at(-1)[0].distanceTo(socket)<1e-9);
    assert.ok(shot.mesh.position.distanceTo(socket)>.2);
    assert.deepEqual(shot.v.toArray(),v.toArray());
    assert.deepEqual(shot.spawnAt.toArray(),shot.mesh.position.toArray());
  }
  const remoteHull=new THREE.Group();scene.add(remoteHull);
  const mesh=new THREE.Object3D();mesh.position.set(5,.78,0);
  const localLaunch=new Function('THREE','fx','scene','window','gunList','sideDir',text.slice(a,b)+'return launchBall;')
     (THREE,fx,scene,{},()=>[],sideDir);
  localLaunch({owner:{mesh:remoteHull,x:0,z:0,yaw:0},muzzle:null,mesh,v:new THREE.Vector3(18,0,0)});
  assert.deepEqual(calls.at(-1)[0].toArray(),mesh.position.toArray());
});
