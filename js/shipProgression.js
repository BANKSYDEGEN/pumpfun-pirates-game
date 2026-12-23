// Read-only projection of the exact existing shipwright tiers. Never changes
// the run, prices, inventory or the server save/reconciliation path.
import {ROMAN,UPGRADES,BALL_DMG,SAIL_SPEED} from './upgrades.js';
import {PVP_DMG_MUL} from './config.js';
import {fleetClass,stormGunCap,stormCannonHull,stormCannonAllowed} from './fleetClasses.js';

const fleetCards={
 hull:{label:'Fleet class & survival',tip:'Six physical hull classes. The IV and V plank tiers share the same ship class; V still improves HP and repairs. Storage remains available in the captain’s cabin chest on compact ships.'},
 armor:{label:'Survival',tip:'Reduces the damage you take rather than adding hull.'},
 cannons:{label:'Firepower',tip:'The fitted hull limits the number of real barrel mounts. Existing purchased broadside power is retained: extra shots ripple from the fitted guns.'},
 reload:{label:'Firepower',tip:'Fire again sooner while holding a broadside angle.'},
 range:{label:'Firepower',tip:'The hull class determines the lookout and optical zoom; cannon range upgrades retain their existing combat effect.'},
 sails:{label:'Handling',tip:'Close distance, escape, or reach jobs sooner.'},
 rudder:{label:'Handling',tip:'Swing your broadside into position and turn away sooner.'},
};
const cards={...fleetCards,hull:{label:'Survival',tip:'Start here if you are sinking too quickly.'},cannons:{label:'Firepower',tip:'More damage when you can land a full broadside.'},range:{label:'Firepower',tip:'Reach ships farther away without relying on point-blank shots.'}};
export const TRACKS=Object.keys(cards);
const fixed=(n,d=1)=>Number(n.toFixed(d)).toLocaleString('en-US',{maximumFractionDigits:d});
const Roman=n=>n?ROMAN[n-1]:'Stock';
export function upgradeMetrics(id,s,pvp,levels={},storm=false){
 const f=fleetClass(levels.hull||0);
 const num=(name,value,suffix='')=>({name,value:`${fixed(value,2)}${suffix}`});
 switch(id){
  case 'hull':return [num('Maximum hull',s.maxHp,' HP'),num('Self-repair delay',s.regenWait,' s'),num('Hull restored every 4 s',s.regenPct*100,'%'),...(storm?[{name:'Hull class',value:f.name},num('Gun capacity / side',stormGunCap(levels.hull))]:pvp?[{name:'Hull class',value:f.name},num('Upper-deck mount capacity / side',f.gunCap),{name:'Storage access',value:f.rank<3?'Cabin sea chest':'Lower cargo hold'}]:[])];
  case 'armor':return [num('Damage blocked',s.armor*100,'%')];
  case 'cannons':return [num('Average full broadside',Math.round(s.cannons*s.gunDmg*(BALL_DMG[0]+BALL_DMG[1])/2*(pvp?PVP_DMG_MUL:1)),' dmg'),num(pvp?'Broadside shots / side (all decks)':'Cannons per side',s.cannons),...(storm?[num('Hull mount capacity / side',stormGunCap(levels.hull))]:pvp?[num('Upper-deck mount capacity / side',f.gunCap)]:[])];
  case 'reload':return [num('Reload time per side',s.reload,' s')];
  case 'range':return [num('Cannon range',s.range,' m'),...((pvp||storm)?[{name:'Tightest optical field of view',value:f.fovs.at(-1)+'°'}]:[])];
  case 'sails':return [num('Nominal speed at 3 sails',Math.round(SAIL_SPEED*3*1.2*s.speed*10)/10,' kn')];
  case 'rudder':return [num('Turn rate vs. stock',Math.round(s.turn*100),'%')];
  default:return [];
 }
}

export function shipProgression(run,gold,{pvp,statsOf,costOf,storm=false}){
 const wallet=Number.isFinite(gold)?Math.max(0,Math.floor(gold)):0;
 const now=statsOf(run);
 const byId=Object.fromEntries(UPGRADES.map(u=>{
  const cap=u.tiers.length,level=Math.max(0,Math.min(cap,Math.floor(run.levels[u.id]||0)));
  const requires=i=>storm&&u.id==='cannons'&&!stormCannonAllowed(run.levels.hull,i)?fleetClass(stormCannonHull(i)).name:null;
  const preview=i=>{const levels={...run.levels,[u.id]:i};if(requires(i))levels.hull=Math.max(levels.hull||0,stormCannonHull(i));return upgradeMetrics(u.id,statsOf({...run,levels}),pvp,levels,storm);};
  const base=upgradeMetrics(u.id,now,pvp,run.levels,storm),next=level<cap?preview(level+1):null;
  const steps=u.tiers.map((tier,i)=>({level:i+1,label:Roman(i+1),requiresHull:requires(i+1),cost:costOf(tier),value:i+1===level?base[0].value:i+1===level+1&&next?next[0].value:preview(i+1)[0].value}));
  const cost=steps[level]?.cost??null;
  return [u.id,{...((pvp||storm)?fleetCards:cards)[u.id],...(storm&&u.id==='cannons'?{tip:'Every tier adds one real gun per side. Upgrade the hull to fit more barrels; full broadside power is preserved.'}:{}),id:u.id,name:u.name,icon:u.icon,desc:u.desc,level,cap,owned:Roman(level),nextLabel:level<cap?Roman(level+1):null,
    base,next,cost,steps,blocked:steps[level]?.requiresHull??null,short:cost===null?null:Math.max(0,cost-wallet),
    remaining:steps.slice(level).reduce((sum,step)=>sum+step.cost,0)}];
 }));
 const tracks=TRACKS.map(id=>byId[id]);
 return {byId,tracks,affordable:tracks.filter(t=>t.short===0&&!t.blocked).length,installed:tracks.reduce((n,t)=>n+t.level,0),
  cap:tracks.reduce((n,t)=>n+t.cap,0)};
}
