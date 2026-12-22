import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createVoyageHud } from '../js/hudDeclutter.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function fixture() {
  const nodes = new Map();
  let writes = 0;
  function get(id) {
    if (!nodes.has(id)) {
      const cls = new Set(), attrs = {};
      nodes.set(id, {
        attrs, cls, style:{}, parentElement:{dataset:{}},
        classList:{toggle(key, value){ if (value) cls.add(key); else cls.delete(key); }},
        querySelector(s){return get(id + s);},
        setAttribute(key,value){attrs[key]=value;writes++;},
        set textContent(text){this.text=text;writes++;},
      });
    }
    return nodes.get(id);
  }
  return { hud:createVoyageHud(get), get, writes:()=>writes,
    ship:{ speed:10, anchor:false, sail:2, cd:{port:0,star:0}, reload:2.2 } };
}

test('only one of each captain and sailing hook, with two separate reload displays', () => {
  for(const id of ['player-hp','captain-xp','gold','vital','fire-port','fire-star','anchor','steer-left','steer-right','knots','sail-level'])
    assert.equal(html.split('id="'+id+'"').length,2,id);
  assert.equal(html.split('class="load-state"').length,3);
  for(const key of ['anchor','firePort','fireStar']) assert.ok(html.includes('data-helm="'+key+'"'));
});
test('health swaps from hull to pirate, clamps to the maximum and signals repairs and critical HP', () => {
  const {get,hud}=fixture(), state=()=>get('player-hp').parentElement.dataset.state;
  hud.health(410,400,false,false);
  assert.equal(get('vital').text,'Hull 400/400'); assert.equal(state(),'ok');
  hud.health(25,100,true,false);
  assert.equal(get('vital').text,'HP 25/100'); assert.equal(state(),'low');
  hud.health(25,100,true,true); assert.equal(state(),'repair');
  assert.match(get('captain').attrs['aria-label'],/healing/);
  hud.health(-2,100,false,false); assert.equal(get('vital').text,'Hull 0/100');
});
test('port and starboard report independently, count up to the next tenth, and never consume a cooldown', () => {
  const {get,hud,ship}=fixture();
  ship.cd.port=1.1;
  hud.helm(ship,false);
  assert.equal(get('fire-port.cd').style.width,'50%');
  assert.equal(get('fire-port.load-state').text,'1.1s');
  assert.equal(get('fire-star.load-state').text,'Ready');
  assert.equal(get('fire-port').attrs['aria-disabled'],'true');
  hud.helm(ship,true);
  for(const side of ['port','star']){
    assert.equal(get('fire-'+side+'.load-state').text,'Locked');
    assert.ok(!get('fire-'+side).cls.has('ready'));
  }
  assert.equal(ship.cd.port,1.1);
  ship.cd.port=.001; hud.helm(ship,false);
  assert.equal(get('fire-port.load-state').text,'0.1s');
  ship.cd.port=0; hud.helm(ship,false);
  assert.equal(get('fire-port').attrs['aria-disabled'],'false');
});
test('anchor follows the ship, including automatic sail changes, without rewriting steady labels', () => {
  const {get,hud,ship,writes}=fixture();
  hud.helm(ship,false);
  assert.equal(get('knots').text,'12.0 kn');
  ship.anchor=true; ship.sail=0; hud.helm(ship,false);
  assert.equal(get('anchor').attrs['aria-pressed'],'true');
  assert.equal(get('anchor').attrs['aria-label'],'Raise anchor');
  assert.equal(get('sail-level').text,'0');
  hud.health(100,100,false,false);
  const initial=writes();
  for(let i=0;i<120;i++){hud.helm(ship,false);hud.health(100,100,false,false);}
  assert.equal(writes(),initial);
  ship.anchor=false;ship.sail=3;hud.helm(ship,false);
  assert.equal(get('anchor').attrs['aria-pressed'],'false');assert.equal(get('sail-level').text,'3');
});
