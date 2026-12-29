import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group, Mesh, MeshStandardMaterial, BoxGeometry} from 'three';
import {PAINT,paintColors,normalizePaint,freshPaint} from '../js/shipPaint.js';
import {CABIN_DECOR,cabinDecorStyle,setCabinDecorStyle,applyCabinDecor,cabinDecorSaved,clearCabinDecorSession} from '../js/quartersFinish.js';
function fitted(stock){
 const ship=new Group(), cabin=new Group(), fitting=new Mesh(new BoxGeometry(),stock), chart=new Mesh(new BoxGeometry(),stock);
 cabin.name='captain-quarters';fitting.name='quarters.fittings';fitting.userData.cabinMaterial=stock;chart.name='quarters.chart-display';
 ship.userData.captainRoute={room:{half:2.4,height:3.2,length:4.4}};
 cabin.add(fitting,chart);ship.add(cabin);return {ship,fitting,chart};
}
test('cabin layout moves only the existing chart and optional flush decorations, never other ship geometry',()=>{
 const stock=new MeshStandardMaterial(), {ship,fitting,chart}=fitted(stock),remote=fitted(stock);
 const g=fitting.geometry;
 assert.equal(CABIN_DECOR.length,5);assert.equal(cabinDecorStyle(),'original');
 assert(setCabinDecorStyle(ship,'gallery'));assert.equal(cabinDecorStyle(),'gallery');
 assert.equal(fitting.geometry,g);assert.equal(fitting.material,stock);assert.equal(chart.position.y,.74);
 assert(ship.getObjectByName('cabin-decor-props'));assert.equal(remote.chart.position.y,0);
 assert(!setCabinDecorStyle(ship,'unknown'));assert(applyCabinDecor(ship,'original'));
 assert.equal(chart.position.y,0);assert(!ship.getObjectByName('cabin-decor-props'));
 clearCabinDecorSession();
});
test('own berth workbench revalidates position, uses existing actual pathways and removes separate skin prompt',()=>{
 const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),dock=file('js/dock/index.js'),dialog=file('js/shipPaintDialog.js'),skin=file('js/dock/skinPicker.js');
 assert.match(dock,/label:'WORK ON SHIP'/);
 assert.doesNotMatch(dock,/label:'CHANGE SKIN'/);
 assert.match(dock,/const canWork=\(\)=>currentOwner\(\)&&game.state==='playing'&&docking.berth\?\.id===berthId&&workReach\(\)/);
 assert.match(dock,/const workReach=\(\)=>adminProof\?adminProof\(\)&&on&&docking.mode==='docked'&&!docking.berth\?\.remote&&!!P\(\)\?\.alive&&!P\(\)\?\.sinking:!!nearbyPaintStand\(docking.berth\)/);
 assert.match(dock,/setDecor:id=>canWork\(\)&&setCabinDecorStyle\(P\(\)\?\.mesh,id,wallet\)/);
 assert.match(dialog,/if\(work&&!work.allowed\(\)\)\{close\(\);return;\}/);
 assert.match(skin,/filter\(s => canUse\(s.id\)\)/);
 assert.match(dock,/await getShopProvider\(\)\?\.equip\('skin',id\)/);
 assert.doesNotMatch(dock,/createSkinPicker|skinPick\./);
 assert.match(dialog,/class="work-skin-grid"/);
 assert.doesNotMatch(dialog,/data-open-skin/);
 assert.match(dialog,/if\(!allowed\(\)\)\{close\(\);return;\}/);
 assert.match(dialog,/work.equipSkin\('classic'\)/);
 assert.match(dialog,/writeAppliedPaint\(wallet,previous,storage\)/);
 assert.match(dock,/installUpgrade:async\(id,expectedLevel\)=>/);
 assert.match(dock,/installBerthUpgrade\(id,expectedLevel,canWork\)/);
 assert.doesNotMatch(dialog,/data-open-upgrades/);
 assert.match(dialog,/renderWorkshopUpgrades/);
 assert.match(dialog,/Upgrade with Booty\. No materials needed\./);
});

test('device decor storage is allowlisted and scoped by authenticated wallet, never guest name',()=>{
 const store=new Map(), storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}, a='A'.repeat(32), b='B'.repeat(32);
 const own=fitted(new MeshStandardMaterial());
 assert.equal(setCabinDecorStyle(own.ship,'gallery',a,storage),true);
 assert.equal(cabinDecorSaved(a,storage),'gallery');
 clearCabinDecorSession();
 assert.equal(cabinDecorStyle(a,storage),'gallery');
 assert.equal(cabinDecorStyle(b,storage),'original');
 assert.equal(cabinDecorSaved(undefined,storage),null);
 assert.equal(setCabinDecorStyle(own.ship,'raised-chart','guest',storage),true);
 assert.equal(store.size,1);
 clearCabinDecorSession();assert.equal(cabinDecorStyle(undefined,storage),'original');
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
