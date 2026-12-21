import test from 'node:test';
import assert from 'node:assert/strict';
import {COLLECTION_ROWS,collectionFromCatalog,serverCollectionGear,parseCollection,collectionRows,collectionEligible,adoptCollection,sanitizeCollectionGear,confirmedScuba,collectionTrimFromWire,collectionTrimWire} from '../js/collectionAuthority.js';
import {crewGear,crewToWire,crewFromWire,CREW_DEFAULT} from '../js/crewLoadout.js';
import {ownedCrewChoices} from '../js/crewWardrobe.js';
const base={source:'live',owned:{gear:[]},collectionOwner:false,collection:{version:1,equip:true,items:COLLECTION_ROWS.map(x=>({key:x.canonical,price:123,crew:!!x.crewSlot})),equipped:{outfit:'shirtless',hat:'none',trim:'none',scuba:'none',crewoutfit:'tank',crewhat:'bandana',crewtrim:'none'}}};
test('all 12 are conditional and crew sees 11 non-scuba pieces',()=>{
 assert.equal(collectionRows(base).filter(r=>!r.free).length,12);
 assert.equal(collectionRows(base,true).filter(r=>!r.free).length,11);
 assert.equal(collectionRows({...base,source:'mock'}).length,0);
 assert.equal(collectionRows({...base,collection:undefined}).length,0);
 assert.equal(collectionRows({...base,collection:{...base.collection,equip:false}}).length,0);
});
test('unknown keys and invalid prices excluded, malformed envelope fails closed',()=>{
 const raw=structuredClone(base.collection);raw.items.push({key:'gear:outfit:counterfeit',price:0,crew:true});
 raw.items[0].price=-1;assert.equal(parseCollection(raw).items.length,11);
 delete raw.equipped.crewtrim;assert.equal(parseCollection(raw),null);
});
test('advertised price alone grants no ownership; every SKU requires authoritative receipt',()=>{
 const st=structuredClone(base);
 for(const r of COLLECTION_ROWS){
 assert.equal(collectionEligible(st,r.slot,r.id,{buy:true}),true);
 assert.equal(collectionEligible(st,r.slot,r.id),false);
 if(r.crewSlot)assert.equal(collectionEligible(st,r.crewSlot,r.id),false);
 assert.equal(collectionEligible({...st,owner:true},r.slot,r.id),false);
 st.owned.gear.push(r.canonical);assert.equal(collectionEligible(st,r.slot,r.id),true);
 assert.equal(collectionEligible(st,r.slot,r.id,{buy:true}),false);
 if(r.crewSlot){assert.equal(collectionEligible(st,r.crewSlot,r.id),true);assert.ok(ownedCrewChoices(st,r.crewSlot).includes(r.id));}
 }
});
test('only server echo can select; cached save and unsupported item never grant',()=>{
 const st=structuredClone(base);
 adoptCollection(null);assert.equal(sanitizeCollectionGear({outfit:'privateer_admiral'}).outfit,'shirtless');
 st.owned.gear.push('outfit:privateer_admiral');adoptCollection(st.collection,st.owned.gear);
 assert.equal(sanitizeCollectionGear({outfit:'privateer_admiral'}).outfit,'shirtless');
 st.collection.equipped.outfit='privateer_admiral';adoptCollection(st.collection,st.owned.gear);
 assert.equal(sanitizeCollectionGear({outfit:'privateer_admiral'}).outfit,'privateer_admiral');
 st.collection.equipped.outfit='privateer_belt';assert.equal(parseCollection(st.collection),null);
 adoptCollection(null);
});
test('scuba must be specifically owned and selected, only cosmetic flag',()=>{
 const st=structuredClone(base);st.collection.equipped.scuba='scuba_kit';adoptCollection(st.collection,[]);assert.equal(confirmedScuba(),false);adoptCollection(st.collection,['scuba:scuba_kit']);assert.equal(confirmedScuba(),true);adoptCollection(null);assert.equal(confirmedScuba(),false);
});
test('old crew wire is unchanged and new trim is independent',()=>{
 const t={...CREW_DEFAULT,crewhat:'privateer_bicorne',crewoutfit:'privateer_admiral',crewtrim:'privateer_chain'};
 const w=crewToWire(t);assert.equal(crewFromWire(w).crewhat,t.crewhat);assert.equal(crewFromWire(w).crewoutfit,t.crewoutfit);assert.equal(crewFromWire(w).crewtrim,'none');
 assert.equal(collectionTrimFromWire(collectionTrimWire(t.crewtrim)),t.crewtrim);
 assert.equal(crewGear(t).trim,t.crewtrim);
 assert.equal(collectionTrimFromWire('4'),'none');
});

test('actual Grok production v2 contract exact SKU prices and crew lanes',()=>{
 const prices=[2500,1500,1800,2200,1400,1800,2200,2500,600,1200,800,3500];
 // Mirrors exact source commit 6c6ca1b1 (test only; runtime always uses server payload).
 const cat={version:2,tag:'privateers-scuba-v1',collections:{privateers:true,scuba:true},
 items:Object.fromEntries(COLLECTION_ROWS.map((r,i)=>[r.canonical,{price:prices[i]}])),
 slots:{trim:['none','privateer_belt','privateer_chain','privateer_sash'],crewtrim:['none','privateer_belt','privateer_chain','privateer_sash'],scuba:['none','scuba_kit']},
 scuba:{graceNoKitSec:10,kitDurationSec:120,drainPerSec:10,resetsOnSurface:true}};
 const gear={outfit:'privateer_admiral',hat:'privateer_skull',trim:'privateer_chain',scuba:'scuba_kit',crewoutfit:'privateer_jade',crewhat:'privateer_headdress',crewtrim:'privateer_belt'};
 const owned=['outfit:privateer_admiral','outfit:privateer_jade','hat:privateer_skull','hat:privateer_headdress','trim:privateer_belt','trim:privateer_chain','scuba:scuba_kit'];
 const c=collectionFromCatalog(cat,gear,owned);assert.deepEqual(c.equipped,gear);
 assert.deepEqual(c.items.map(x=>x.price),prices);
 assert.deepEqual(collectionFromCatalog(cat,gear,[]).equipped,{outfit:'shirtless',hat:'none',trim:'none',scuba:'none',crewoutfit:'tank',crewhat:'bandana',crewtrim:'none'});
 assert.deepEqual(collectionFromCatalog(cat,gear,[],true).equipped,gear);
 for(const reply of [{equipped:{gear}},{acct:{equipped:{gear}}},{profile:{gear}}])assert.deepEqual(serverCollectionGear(reply),gear);
 assert.equal(serverCollectionGear({catalog:cat}),null);
 assert.equal(collectionFromCatalog({...cat,tag:'unsupported'},gear,owned),null);
 const noCrew=collectionFromCatalog({...cat,slots:{...cat.slots,crewtrim:['none']}},gear,owned);assert.equal(noCrew.equipped.crewtrim,'none');
});
