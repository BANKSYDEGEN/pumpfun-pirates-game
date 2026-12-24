import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shipShotPalette,shotRackColor,PAINT} from '../js/shipPaint.js';
const THREE=await import('three');
const {FX,shipRoundShotSkin}=await import('../js/fx.js');
const read=f=>readFileSync(new URL('../js/'+f+'.js',import.meta.url),'utf8');
const owner=id=>({mesh:{userData:{skinId:id}}});
test('classic iron remains unchanged; each known skin has a stable distinct projectile color and valid rack color',()=>{
  assert.equal(shipShotPalette('classic'),null);assert.equal(shotRackColor('classic'),0x22252b);
  const skins=['parchment','navy','degen','kraken','commodore','pilly-slime','opal','leviathan','celestial','sunking','poseidon','diamond','ghost','golden','blood','seagreen','midnight','coral','storm','admiral','flaming'];
  assert.equal(new Set(skins.map(id=>shipShotPalette(id).body)).size,skins.length);
  assert.equal(shotRackColor('diamond'),0x22252b);assert.equal(shipShotPalette('diamond').body,0x637fd2);
  assert.notEqual(shotRackColor('pilly-slime'),shotRackColor('commodore'));
  for(const {id,hex} of PAINT.hull){const k='paint:'+id;assert.equal(shotRackColor(k),parseInt(hex.slice(1),16));assert.equal(shipShotPalette(k).body,shotRackColor(k));}
  for(const id of [null,'__proto__','constructor','x']){assert.equal(shipShotPalette(id),null);assert.equal(shipRoundShotSkin(owner(id)),'classic');}
});
test('local, remote, fleet, and reusable mesh resolve the rendered owner and keep captured material',()=>{
  const main=read('main'),pvp=read('pvp'),compile=read('upgradeVisuals'),paint=read('shipPaintLocal');
  assert.match(compile,/ball: toon\(shotRackColor\(skin.id\)\)/);
  assert.match(paint,/next.color.set\(shotRackColor\('paint:'\+preset.hull\)\)/);
  assert.match(main,/const mesh = getBall\(shooter\)/);
  assert.equal((pvp.match(/K\.getBall\(owner\)/g)||[]).length,2);
  const scene=new THREE.Scene(),fx=new FX(scene,'low');
  const src=main.slice(main.indexOf('const ballGeo ='),main.indexOf('// ---------- enemies ----------'));
  const {getBall,freeBall,ballMaterials}=new Function('THREE','fx','scene','shipRoundShotSkin',src+'return {getBall,freeBall,ballMaterials}')(THREE,fx,scene,shipRoundShotSkin);
  const a=owner('diamond'),b=owner('pilly-slime'),x=getBall(a),y=getBall(b);assert.notEqual(x.material,y.material);assert.equal(x.geometry,y.geometry);
  a.mesh.userData.skinId='golden';const z=getBall(a);assert.notEqual(z.material,x.material);assert.equal(x.material.uniforms.uTint.value.getHex(),0x637fd2);
  freeBall(y);const plain=getBall(owner('classic'));assert.equal(plain,y);assert.equal(plain.material.uniforms.uSkin.value,0);
  const p=owner('classic');p.mesh.userData.shotPaint='paint:navy';const painted=getBall(p);assert.equal(painted.material.uniforms.uTint.value.getHex(),shotRackColor('paint:navy'));delete p.mesh.userData.shotPaint;assert.equal(getBall(p).material,plain.material);
  assert.equal(ballMaterials.size,5);
});
