import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoyageHud,voyageRailBottom} from '../js/hudDeclutter.js';

function fixture(){
 const nodes=new Map();
 const make=id=>({id,style:{},dataset:{},hidden:false,classList:{toggle(){}},setAttribute(k,v){this[k]=v},querySelector(s){return get(id+s)}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,make(id));return nodes.get(id)};
 get('player-hp').parentElement=get('bar');
 return {get,hud:createVoyageHud(get)};
}

test('helm hull only, captain only off helm, distinct blue armor capacity',()=>{
 const {hud,get}=fixture();
 hud.health(796,796,false,false);
 assert.equal(get('vital-health').textContent,'Hull 796/796');
 assert.equal(get('player-hp').style.width,'100%');
 assert.equal(get('captain-armor-track').hidden,true);
 assert.equal(get('captain-armor-text').hidden,true);
 assert.doesNotMatch(get('captain')['aria-label'],/Armor/);
 const captain={hp:75,maxHp:100,armor:25,maxArmor:50,armorActive:true};
 hud.health(75,100,true,false,captain);
 assert.equal(get('vital-health').textContent,'HP 75/100');
 assert.equal(get('player-hp').style.width,'50%');
 assert.equal(get('captain-armor-track').hidden,false);
 assert.equal(get('captain-armor').style.width,'50%');
 assert.equal(get('captain-armor-text').textContent,'+25');
 assert.match(get('captain')['aria-label'],/Armor 25\/50/);
 hud.health(75,100,true,false,{...captain,armorActive:false});
 assert.equal(get('captain-armor-text').textContent,'+25 OFF');
 assert.match(get('captain')['aria-label'],/inactive here/);
 hud.health(75,100,true,false,captain);
 assert.equal(get('captain-armor-text').textContent,'+25');
 hud.health(20,100,true,false,{...captain,armor:0,armorActive:false});
 assert.equal(get('bar').dataset.state,'low');assert.equal(get('captain-armor').style.width,'0%');
 assert.equal(get('captain-armor-track').dataset.paused,'true');
 hud.health(398,796,false,true);
 assert.equal(get('player-hp').style.width,'50%');
 assert.equal(get('vital-health').textContent,'Hull 398/796');
 assert.equal(get('captain-armor-track').hidden,true);
 assert.equal(get('bar').dataset.state,'repair');
 assert.deepEqual(captain,{hp:75,maxHp:100,armor:25,maxArmor:50,armorActive:true});
});
test('story placement follows full rail, ignores hidden rectangles, includes active older story tracker',()=>{
 const rects={'#hud-tl':{width:210,height:180,bottom:188},'#story-obj.on':{width:200,height:45,bottom:241}};
 const doc={querySelector:s=>rects[s]&&{getBoundingClientRect:()=>rects[s]}};
 assert.equal(voyageRailBottom(doc),188);
 assert.equal(voyageRailBottom(doc,true),241);
 rects['#story-obj.on']={width:0,height:0,bottom:0};
 assert.equal(voyageRailBottom(doc,true),188);
 rects['#hud-tl']={width:0,height:0,bottom:0};
 assert.equal(voyageRailBottom(doc,true),0);
});
