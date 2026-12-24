import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const menu=read('js/adminMenu.js'), dock=read('js/dock/index.js');
test('exactly three primary owner tabs, separate scopes, portal remains on Server Actions',()=>{
 const tabs=menu.slice(menu.indexOf('<div class="adm-tabs" role="tablist"'),menu.indexOf('<div class="spawn-mode adm-item-tabs"'));
 assert.equal((tabs.match(/role="tab"/g)||[]).length,3);
 assert.match(tabs,/Server Actions/);assert.match(tabs,/My Captain/);assert.match(tabs,/Items &amp; Upgrades/);
 const server=menu.slice(menu.indexOf('<section id="adm-world"'),menu.indexOf('<section id="adm-powers"'));
 const self=menu.slice(menu.indexOf('<section id="adm-powers"'),menu.indexOf('<section id="adm-items"'));
 assert.match(server,/data-a="portal"/);assert.match(server,/id="adm-players"/);assert.match(server,/ON \(DEFAULT\) · LOCKED/);
 assert.match(self,/data-shop="wardrobe"/);assert.match(self,/data-shop="crew"/);assert.match(self,/data-tool="workshop"/);
 assert.doesNotMatch(server,/data-p="god"|data-shop="wardrobe"/);
 assert.match(menu,/data-mode="parrots"/);assert.match(menu,/data-tool="parrots"/);
});
test('admin personal shortcut requires owner endpoint, actual docked hull and valid identity; no alternate economy action',()=>{
 const fn=dock.slice(dock.indexOf('async function adminPersonalTool('),dock.indexOf('function crewOrderAvailable()'));
 assert.match(fn,/captureInventoryOwner\(\)/);
 assert.match(fn,/await invApi\('admin_status'\)/);assert.match(fn,/status\.owner!==true/);
 assert.match(fn,/docking\.mode!=='docked'/);assert.match(fn,/docking\.berth\.remote/);
 assert.match(fn,/usePaintStand\(docking\.berth\.id,inHarbor\)/);
 assert.match(fn,/walkableParrotPanel\.open\(\)/);
 assert.doesNotMatch(fn,/admin_pocket_give|\bgrant\b|setGold/);
});
