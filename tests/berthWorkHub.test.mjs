import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group, Mesh, MeshStandardMaterial, BoxGeometry} from 'three';
import {PAINT,paintColors,normalizePaint,freshPaint} from '../js/shipPaint.js';
import {CABIN_DECOR,cabinDecorStyle,setCabinDecorStyle,applyCabinDecor,cabinDecorSaved,clearCabinDecorSession} from '../js/quartersFinish.js';
function fitted(stock){
 const ship=new Group(), fitting=new Mesh(new BoxGeometry(),stock);
 fitting.name='quarters.fittings'; fitting.userData.cabinMaterial=stock;ship.add(fitting);
 return {ship,fitting};
}
test('session cabin fabrics are reversible, local, and do not alter geometry, remote stock or paid state',()=>{
 const stock=new MeshStandardMaterial();stock.name='quarters.low';stock.customProgramCacheKey=()=> 'stock';
 stock.onBeforeCompile=s=>{s.fragmentShader='#include <color_fragment>\nfloat keep=1.;';};
 const {ship,fitting}=fitted(stock), remote=fitted(stock);
 const g=fitting.geometry;
 assert.equal(CABIN_DECOR.length,3);assert.equal(cabinDecorStyle(),'garnet');
 assert.equal(setCabinDecorStyle(ship,'navy'),true);assert.equal(cabinDecorStyle(),'navy');
 assert.equal(fitting.geometry,g);assert.notEqual(fitting.material,stock);assert.equal(remote.fitting.material,stock);
 assert.equal(fitting.userData.cabinMaterial,stock);
 const shader={};fitting.material.onBeforeCompile(shader,null);assert.match(shader.fragmentShader,/floor\(qKind\+\.5\)==7\./);assert.match(shader.fragmentShader,/keep=1\./);
 assert.equal(fitting.material.customProgramCacheKey(),'stock-decor-navy');
 assert.equal(setCabinDecorStyle(ship,'not-a-style'),false);
 assert.equal(applyCabinDecor(remote.ship,'garnet'),true);assert.equal(remote.fitting.material,stock);
 const rebuilt=fitted(stock);assert.equal(applyCabinDecor(rebuilt.ship),true);assert.equal(rebuilt.fitting.material,fitting.material);
 assert.equal(setCabinDecorStyle(ship,'garnet'),true);assert.equal(fitting.material,stock);
});
test('own berth workbench revalidates position, uses existing actual pathways and removes separate skin prompt',()=>{
 const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),dock=file('js/dock/index.js'),dialog=file('js/shipPaintDialog.js'),skin=file('js/dock/skinPicker.js');
 assert.match(dock,/label:'WORK ON SHIP'/);
 assert.doesNotMatch(dock,/label:'CHANGE SKIN'/);
 assert.match(dock,/const canWork=\(\)=>currentOwner\(\)&&game.state==='playing'&&docking.berth\?\.id===berthId&&!!nearbyPaintStand\(docking.berth\)/);
 assert.match(dock,/setDecor:id=>canWork\(\)&&setCabinDecorStyle\(P\(\)\?\.mesh,id,wallet\)/);
 assert.match(dialog,/if\(work&&!work.allowed\(\)\)\{close\(\);return;\}/);
 assert.match(skin,/filter\(s => canUse\(s.id\)\)/);
 assert.match(dock,/await getShopProvider\(\)\?\.equip\('skin',id\)/);
 assert.doesNotMatch(dock,/createSkinPicker|skinPick\./);
 assert.match(dialog,/class="work-skin-grid"/);
 assert.doesNotMatch(dialog,/data-open-skin/);
 assert.match(dialog,/if\(!allowed\(\)\)close\(\)/);
 assert.match(dialog,/work.equipSkin\('classic'\)/);
 assert.match(dialog,/writeAppliedPaint\(wallet,previous,storage\)/);
 assert.match(dock,/upgrades:\(\)=>canWork\(\)&&!!window.PFP_OPEN_UPGRADES\?\.\(\)/);
 assert.match(dialog,/data-open-upgrades/);assert.match(dialog,/Installing with parts at the berth|installing purchased parts/);
});

test('device decor storage is allowlisted and scoped by authenticated wallet, never guest name',()=>{
 const store=new Map(), storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}, a='A'.repeat(32), b='B'.repeat(32);
 const own=fitted(new MeshStandardMaterial());
 assert.equal(setCabinDecorStyle(own.ship,'sea-green',a,storage),true);
 assert.equal(cabinDecorSaved(a,storage),'sea-green');
 clearCabinDecorSession();
 assert.equal(cabinDecorStyle(a,storage),'sea-green');
 assert.equal(cabinDecorStyle(b,storage),'garnet');
 assert.equal(cabinDecorSaved(undefined,storage),null);
 assert.equal(setCabinDecorStyle(own.ship,'navy','guest',storage),true);
 assert.equal(store.size,1);
 clearCabinDecorSession();assert.equal(cabinDecorStyle(undefined,storage),'garnet');
});

test('expanded palette preserves standard presets, old save IDs, and allowlisted values',()=>{
 assert.deepEqual(original(),freshPaint());
 assert.deepEqual(Object.values(PAINT).map(xs=>xs.length),[10,10,10,10]);
 assert.deepEqual(normalizePaint({hull:'teal',trim:'rose',sails:'storm',flag:'#123456'}),
                  {hull:'teal',trim:'rose',sails:'storm',flag:'black'});
 assert.deepEqual(paintColors({hull:'navy',trim:'copper',sails:'charcoal',flag:'blue'}),
                  {hull:'#365676',trim:'#be795b',sails:'#545763',flag:'#446b93'});
 function original(){return {hull:'walnut',trim:'brass',sails:'flax',flag:'black'};}
});
