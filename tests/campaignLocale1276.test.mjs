import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {languages,campaignTr,setLanguage,language,tr} from '../js/i18n.js';
import {jobs,shirts} from '../js/dock/fifthLightCampaign.js';
import {chapter2Stations} from '../js/dock/powderTrailPlayable.js';
import {stations} from '../js/dock/drownedBellPlayable.js';
import {beacons} from '../js/dock/lights.js';
import {earned} from '../js/dock/drownedBellScenes.js';
const slots=text=>(text.match(/\{[\w-]+\}/g)||[]).sort();
const story=[...jobs.flatMap(j=>[j.title,j.line,j.name,j.place,j.task,...(j.steps||[]).flatMap(s=>[s[1],s[2],...(s[4]||[]).map(a=>a[1])])].filter(Boolean)),...Object.values(chapter2Stations).map(s=>s[0]),...Object.values(stations).map(s=>s[0]),...Object.values(shirts),...beacons.map(b=>b.title),...earned({stage:30,cycle:0}).map(f=>f.title)];
const generic=['SELECT','BACK','R STICK','The Fifth Light','The Powder Trail','The Drowned Bell','Chapter One','Chapter Two','Chapter Three','Chapter Two unlocked','Chapter Three unlocked','Story complete','All three chapters complete','Early access · Device save. Normal activity rewards work. Chapter bonus XP, Booty and free weapon vouchers are pending.','Could not save this journal on this device.','Your account changed. Confirm the action again.','The shirt counter could not confirm this action. Try again when connected.','That answer does not fit the evidence. Read the clue and try again.','Watch scenes when safely ashore with your ship moored.','Checking the ship’s log…','Talk to {name} to start this mission.','{done} / {total} lit','{done} / {total} different guards defeated','{done} / {total} escort guards defeated','From the helm','Fold the map','Pilot’s treasure map','Scene ready · watch when safely ashore.','Close scenes','Scenes & playback','Turn cutscenes on','Skip cutscenes','The Mercy’s crew made it home. Kit and his mother are together under the bell at the Gilded Kraken.'];
test('every language retains generic journal actions, templates and early-access disclaimer; Spanish/Japanese cover all authored job/clue/choice strings',async()=>{
 let common;
 for(const locale of Object.keys(languages).filter(l=>l!=='en')){
  const pack=await import('../js/languages/'+locale+'.js'),map=new Map(pack.campaign);
  assert.equal(map.size,pack.campaign.length);assert.equal(new Map(pack.default).size,pack.default.length);
  for(const key of generic)assert.ok(map.has(key.toLowerCase()),locale+' '+key);
  for(const [k,v] of map){assert.equal(k,k.toLowerCase());assert.ok(v.trim());assert.deepEqual(slots(v),slots(k),locale+' '+k);assert.ok(!/[<>]/.test(v));}
  await setLanguage(locale,false);
  for(const key of ['Missions','Accept mission','Close conversation','Free','Step'])assert.equal(campaignTr(key),new Map(pack.default).get(key.toLowerCase()),locale+' '+key);
  assert.ok(campaignTr('Talk to {name} to start this mission.',{name:'TEST'}).includes('TEST'));
  assert.ok(campaignTr('{done} / {total} lit',{done:1,total:4}).includes('1'));
  assert.ok(!campaignTr('{done} / {total} lit',{done:1,total:4}).includes('{'));
  if(['es','ja'].includes(locale))for(const s of story)assert.ok(map.has(s.toLowerCase()),locale+' missing '+s);
  else assert.equal(campaignTr(jobs[9].steps[0][2]),jobs[9].steps[0][2]);
 }
 await setLanguage('en',false);
 assert.equal(campaignTr('Missions'),'Missions');assert.equal(campaignTr('Talk to {name} to start this mission.',{name:'Mara'}),'Talk to Mara to start this mission.');
});
test('selected lazy campaign pack and base language update atomically, even through rapid switches',async()=>{
 await Promise.all([setLanguage('es',false),setLanguage('ja',false),setLanguage('en',false)]);
 assert.equal(language(),'en');assert.equal(campaignTr(jobs[9].steps[0][4][1][1]),'Powder · broken left wing');
 await setLanguage('es',false);assert.equal(campaignTr('Powder · broken left wing'),'Pólvora · ala izquierda rota');
 assert.equal(campaignTr('Rum · broken right wing'),'Ron · ala derecha rota');
 await setLanguage('ja',false);assert.equal(campaignTr('Powder · broken left wing'),'火薬 · 左の翼が折れている');
 assert.equal(campaignTr('Rum · broken right wing'),'ラム酒 · 右の翼が折れている');
 await setLanguage('en',false);
});

// Exact worker fetch and activation paths with prior selected-language bytes.
// No force-clearing caches or real network; older offline pack remains usable.
test('returning browser receives the new lazy dictionary online; offline prior dictionary gives a coherent English clue bundle',async()=>{
 const vm=await import('node:vm'),fs=await import('node:fs/promises'),os=await import('node:os'),path=await import('node:path'),{pathToFileURL}=await import('node:url');
 const base='https://game.test/pirates/',file='./js/languages/es.js',full=url=>new URL(url.url||url,base).href;
 const worker=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 const version=worker.match(/const VERSION = '([^']+)'/)[1];
 const previous='pfp-v'+(Number(version.match(/\d+$/)[0])-1);
 const fresh=readFileSync(new URL('../js/languages/es.js',import.meta.url),'utf8');
 const old=fresh.split('\n// Campaign journal copy; consumed only by the selected language.')[0];
 const hooks={},maps=new Map(),deleted=[],network=[];
 let online=true;
 const self={location:new URL(base+'sw.js'),navigator:{},registration:{scope:base},clients:{claim:async()=>{}},addEventListener:(type,cb)=>hooks[type]=cb};
 const caches={async open(name){if(!maps.has(name)){const entries=new Map();maps.set(name,{async match(req,options){const u=full(req);if(!options?.ignoreSearch)return entries.get(u)?.clone();const strip=x=>x.split('?')[0];return [...entries].find(([k])=>strip(k)===strip(u))?.[1].clone();},async put(req,res){entries.set(full(req),res);},async keys(){return [...entries.keys()].map(url=>({url}));}});}return maps.get(name);},async keys(){return [...maps.keys()];},async delete(name){deleted.push(name);return maps.delete(name);}};
 await (await caches.open(previous)).put(file,new Response(old));
 const ctx=vm.createContext({URL,URLSearchParams,Response,self,caches,async fetch(req){network.push(full(req));if(!online)throw new TypeError('offline');return new Response(fresh);}});
 vm.runInContext(worker,ctx);
 let work;hooks.activate({waitUntil(p){work=p;}});await work;
 assert.ok(deleted.includes(previous));assert.equal(await (await caches.open(version)).match(file),undefined);
 async function request(){let reply,wait=[];hooks.fetch({request:{url:full(file),method:'GET',headers:{has:()=>false}},respondWith(p){reply=p;},waitUntil(p){wait.push(p);}});const r=await reply;await Promise.all(wait);return r.text();}
 online=false;assert.equal(await request(),old);
 online=true;assert.equal(await request(),fresh);
 assert.equal(await (await (await caches.open(version)).match(file)).text(),fresh);
 assert.equal(network.length,2,'a single offline attempt and one real online fetch');
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'campaign-old-language-'));
 try{
  const dir=path.join(temp,'languages');await fs.mkdir(dir);
  await fs.writeFile(path.join(temp,'i18n.mjs'),readFileSync(new URL('../js/i18n.js',import.meta.url),'utf8'));
  await fs.writeFile(path.join(dir,'es.js'),old);await fs.writeFile(path.join(temp,'package.json'),'{"type":"module"}');
  const i=await import(pathToFileURL(path.join(temp,'i18n.mjs')));
  assert.equal(await i.setLanguage('es',false),true);assert.equal(i.tr('Missions'),'Misiones');
  const clue=jobs[9].steps[0];assert.equal(i.campaignTr(clue[2]),clue[2]);
  for(const [,v] of clue[4])assert.equal(i.campaignTr(v),v);
 }finally{await fs.rm(temp,{recursive:true,force:true});}
});
