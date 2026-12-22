// Read-only projection of the exact existing shipwright tiers. Never changes
// the run, prices, inventory or the server save/reconciliation path.
import {ROMAN,UPGRADES,BALL_DMG,SAIL_SPEED} from './upgrades.js';
import {PVP_DMG_MUL} from './config.js';

const cards={
 hull:{label:'Survival',tip:'Start here if you are sinking too quickly.'},
 armor:{label:'Survival',tip:'Reduces the damage you take rather than adding hull.'},
 cannons:{label:'Firepower',tip:'More damage when you can land a full broadside.'},
 reload:{label:'Firepower',tip:'Fire again sooner while holding a broadside angle.'},
 range:{label:'Firepower',tip:'Reach ships farther away without relying on point-blank shots.'},
 sails:{label:'Handling',tip:'Close distance, escape, or reach jobs sooner.'},
 rudder:{label:'Handling',tip:'Swing your broadside into position and turn away sooner.'},
};
export const TRACKS=Object.keys(cards);
const fixed=(n,d=1)=>Number(n.toFixed(d)).toLocaleString('en-US',{maximumFractionDigits:d});
const Roman=n=>n?ROMAN[n-1]:'Stock';
export function upgradeMetrics(id,s,pvp){
 const num=(name,value,suffix='')=>({name,value:`${fixed(value,2)}${suffix}`});
 switch(id){
  case 'hull':return [num('Maximum hull',s.maxHp,' HP'),num('Self-repair delay',s.regenWait,' s'),num('Hull restored every 4 s',s.regenPct*100,'%')];
  case 'armor':return [num('Damage blocked',s.armor*100,'%')];
  case 'cannons':return [num('Average full broadside',Math.round(s.cannons*s.gunDmg*(BALL_DMG[0]+BALL_DMG[1])/2*(pvp?PVP_DMG_MUL:1)),' dmg'),num('Cannons per side',s.cannons)];
  case 'reload':return [num('Reload time per side',s.reload,' s')];
  case 'range':return [num('Cannon range',s.range,' m')];
  case 'sails':return [num('Nominal speed at 3 sails',Math.round(SAIL_SPEED*3*1.2*s.speed*10)/10,' kn')];
  case 'rudder':return [num('Turn rate vs. stock',Math.round(s.turn*100),'%')];
  default:return [];
 }
}

export function shipProgression(run,gold,{pvp,statsOf,costOf}){
 const wallet=Number.isFinite(gold)?Math.max(0,Math.floor(gold)):0;
 const now=statsOf(run);
 const byId=Object.fromEntries(UPGRADES.map(u=>{
  const cap=u.tiers.length,level=Math.max(0,Math.min(cap,Math.floor(run.levels[u.id]||0)));
  const preview=i=>upgradeMetrics(u.id,statsOf({...run,levels:{...run.levels,[u.id]:i}}),pvp);
  const base=upgradeMetrics(u.id,now,pvp),next=level<cap?preview(level+1):null;
  const steps=u.tiers.map((tier,i)=>({level:i+1,label:Roman(i+1),cost:costOf(tier),value:i+1===level?base[0].value:i+1===level+1&&next?next[0].value:preview(i+1)[0].value}));
  const cost=steps[level]?.cost??null;
  return [u.id,{...cards[u.id],id:u.id,name:u.name,icon:u.icon,desc:u.desc,level,cap,owned:Roman(level),nextLabel:level<cap?Roman(level+1):null,
    base,next,cost,steps,short:cost===null?null:Math.max(0,cost-wallet),
    remaining:steps.slice(level).reduce((sum,step)=>sum+step.cost,0)}];
 }));
 const tracks=TRACKS.map(id=>byId[id]);
 return {byId,tracks,affordable:tracks.filter(t=>t.short===0).length,installed:tracks.reduce((n,t)=>n+t.level,0),
  cap:tracks.reduce((n,t)=>n+t.cap,0)};
}
