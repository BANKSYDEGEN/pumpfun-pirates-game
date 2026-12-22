import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const source=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');

test('inventory keyboard actions use the same item menu as right click and touch, then restore the represented slot',()=>{
 const ui=source('js/inventory/ui.js');
 assert.match(ui,/e\.key==='ContextMenu'\|\|\(e\.shiftKey&&e\.key==='F10'\)/);
 assert.match(ui,/g\.oncontextmenu[\s\S]{0,280}itemMenu\(/);
 assert.match(ui,/dr\.held\) \{[\s\S]{0,200}itemMenu\(i, x, y\)/);
 assert.match(ui,/menu\.setAttribute\('aria-label','Item actions'\)/);
 assert.match(ui,/\(enabled\(\)\[0\]\|\|menu\)\.focus/);
 assert.match(ui,/removeEventListener\('pointerdown',hideOutside\)/);
 assert.match(ui,/iv-slot\[data-i="\$\{i\}"\]\[data-k\][\s\S]{0,100}\.focus\(/);
});

test('Escape and controller Back dismiss the action layer without invoking bag close',()=>{
 const dock=source('js/dock/index.js'),pad=source('js/gamepad.js');
 const i=dock.indexOf("e.code === 'Escape' && inventory?.isOpen");
 const route=dock.slice(i,i+650);
 assert.ok(route.indexOf('inventory.dismissItemMenu?.()')<route.indexOf('inventory.close()'));
 assert.match(route,/inventory\.dismissItemMenu\?\.\(\)\) \{ e\.stopImmediatePropagation\(\); e\.preventDefault\(\); return;/);
 assert.match(pad,/classList\.contains\('iv-menu'\)\)\{\s*root\.dispatchEvent\(new Event\('pfp-dismiss-item-menu'\)\);\s*if\(!root\.isConnected\)setRing\(document\.activeElement\);\s*\}\s*else \{[^\n]*tap\('Escape'\)/);
 assert.doesNotMatch(pad,/contains\('iv-menu'\)\) \{ root\.remove\(\)/);
});
