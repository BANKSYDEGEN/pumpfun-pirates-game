// Server-side rules. The offline tour embeds the same rules with local play money.
export const RANKS = '23456789TJQKA';
export const SUITS = '♠♥♦♣';
export const HANDS = ['High card','Pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush','Royal flush'];
export const PLAYERS = [
  [{name:'Pearl', style:'Cautious', nerve:.23}, {name:'Flint', style:'Bluffer', nerve:.8}],
  [{name:'Red Jack', style:'Bold', nerve:.65}, {name:'Maris', style:'Patient', nerve:.15}]
];
export const FACES = c => (c%13===8?'10':RANKS[c%13]) + SUITS[Math.floor(c/13)];
const rank=c=>2+c%13;
const descending=(a,b)=>b-a;
export function score(cards) {
  const ranks=cards.map(rank).sort(descending), groups=[...new Set(ranks)].map(r=>[ranks.filter(v=>v===r).length,r]).sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
  const flush=cards.every(c=>Math.floor(c/13)===Math.floor(cards[0]/13));
  const high=ranks.join()==='14,5,4,3,2'?5:groups.length===5&&ranks[0]-ranks[4]===4?ranks[0]:0;
  const n=groups[0][0], pair=groups[1][0]===2;
  const level=flush&&high?(high===14?9:8):n===4?7:n===3&&pair?6:flush?5:high?4:n===3?3:pair?2:n===2?1:0;
  const key=(high?[high]:groups.map(g=>g[1]));
  return {level, name:HANDS[level], value:Array.from({length:5},(_,i)=>key[i]||0).reduce((a,v)=>a*15+v,level)};
}
export function discards(cards) {
  const {level}=score(cards);
  if(level>=4)return [];
  if(level) return cards.filter(c=>cards.filter(x=>rank(x)===rank(c)).length===1);
  for(let s=0;s<4;s++){
    const off=cards.filter(c=>Math.floor(c/13)!==s);
    if(off.length===1)return off;
  }
  for(let hi=14;hi>=5;hi--){
    const out=cards.filter(c=>!(rank(c)<=hi&&rank(c)>=hi-4||hi===5&&rank(c)===14));
    if(out.length===1)return out;
  }
  return [...cards].sort((a,b)=>rank(a)-rank(b)).slice(0,3);
}
// Ship, Captain, Crew. Lock 6, 5 and 4 in that order, then score the cargo.
export function rollDice(prev=[],rand=Math.random) {
  const dice=[...prev];
  while(dice.length<5)dice.push(1+Math.floor(rand()*6));
  const locked=[];
  for(const v of [6,5,4]){const i=dice.indexOf(v);if(i<0)break;locked.push(dice.splice(i,1)[0]);}
  return {locked,dice,total:locked.length===3?dice[0]+dice[1]:0};
}

// One row per physical station. Only the edge function ever sees this structure.
export const STATIONS = {club_draw_1:'draw',club_draw_2:'draw',club_bess:'bar',club_tap:'bar',
 casino_blackjack_2:'blackjack',casino_dice_2:'dice'};
export const randomUnit=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const pip=rand=>1+Math.floor(6*rand());
const active=r=>r.seats.filter(s=>s.inHand&&!s.fold);
const humans=r=>r.seats.filter(s=>!s.bot&&!s.gone);
const limit=r=>r.game==='bar'?3:5;
const need=(ok,msg='Move no longer available')=>{if(!ok)throw new Error(msg);};
const nameOf=(name)=>String(name||'Pirate').replace(/[^a-zA-Z0-9 ._-]/g,'').trim().slice(0,16)||'Pirate';
export function newRoom(id){
 need(Object.hasOwn(STATIONS,id),'Unknown station');
 return {id,game:STATIONS[id],round:0,phase:'open',end:0,seats:[],pot:0,award:0,result:'',deck:[],dealer:[],dice:[]};
}
export function blackjackScore(cards){
 let aces=0,total=0;
 for(const c of cards){if(c%13===12)aces++;total+=c%13===12?11:Math.min(10,rank(c));}
 while(total>21&&aces-->0)total-=10;
 return total;
}
function boot(r,now,rand){
 r.round++; r.result='';r.award=0;r.dice=[];r.dealer=[];r.pot=0;
 r.deck=Array.from({length:52},(_,i)=>i);
 for(let i=51;i>0;i--){const j=Math.floor(rand()*(i+1));[r.deck[i],r.deck[j]]=[r.deck[j],r.deck[i]];}
 r.seats=humans(r);
 const players=r.seats.filter(p=>p.ready);
 if(!players.length){r.phase='open';r.end=0;return;}
 let bots=r.game==='bar'?[{name:r.id==='club_tap'?'Gulliver':'Bess'}]:PLAYERS[+(r.id==='club_draw_2')];
 // Fill vacancies only when the table has fewer than three ready captains.
 for(const bot of bots){
   if(players.length>=3||r.seats.length>=limit(r))break;
   const p={...bot,bot:true,chips:100,ready:true,seq:0};
   r.seats.push(p);players.push(p);
 }
 for(const p of r.seats){
   Object.assign(p,{cards:[],fold:false,inHand:p.ready,done:false,wager:0,ready:false,move:'Waiting',roll:null,rolls:0,won:0,choice:''});
   if(!p.inHand)continue;
   if(p.chips<10)p.chips=100;
   p.move='Playing';
   if(r.game==='draw'||r.game==='blackjack'){
     p.cards=r.deck.splice(-(r.game==='draw'?5:2));
     p.chips-=2;p.wager=2;
     if(r.game==='draw')r.pot+=2;
   }
 }
 if(r.game==='blackjack')r.dealer=r.deck.splice(-2);
 phase(r,({draw:'draw',bar:'roll',dice:'pick',blackjack:'hit'})[r.game],now,rand);
}
function barRoll(p,rand){
 p.roll=rollDice(p.roll?.locked||[],rand);p.rolls++;
 p.done=p.rolls===3||p.roll.total===12;
 p.move=p.done?'Kept '+p.roll.total:'Roll '+p.rolls+' of 3';
}
function phase(r,id,now,rand){
 r.phase=id;r.end=now+({draw:24000,openBet:16000,call:14000,hit:30000,roll:26000,pick:16000})[id];
 for(const p of active(r)){
   p.done=id==='call'&&p.wager===8;
   if(p.done)continue;
   if(id==='hit'&&blackjackScore(p.cards)===21){p.done=true;p.move='Natural';continue;}
   if(!p.bot)continue;
   if(id==='draw'){
     const out=discards(p.cards);
     p.cards=p.cards.map(c=>out.includes(c)?r.deck.pop():c);
     p.move=out.length?'Drew '+out.length:'Stood pat';
   }
   if(id==='hit'){
     while(blackjackScore(p.cards)<(p.nerve>.5?17:16))p.cards.push(r.deck.pop());
     p.move=blackjackScore(p.cards)>21?'Bust':'Stand';
   }
   if(id==='roll'){do{barRoll(p,rand);}while(!p.done&&p.roll.total<8);p.move='Kept '+p.roll.total;}
   if(id==='pick'){p.choice=rand()<.5?'under':'over';p.move=p.choice;p.chips-=2;p.wager=2;}
   if(id==='openBet'||id==='call'){
     const {level}=score(p.cards);
     if(level>=2||rand()<(level?p.nerve*.6+.29:p.nerve*.42)){
       p.chips-=6;p.wager+=6;r.pot+=6;p.move=id==='call'?'Call':'Bet 6';
     }else if(id==='call'){p.fold=true;p.move='Fold';}
     else p.move='Check';
   }
   p.done=true;
 }
}
function finish(r,now,rand){
 const a=active(r);
 if(r.game==='draw'||r.game==='bar'){
   const value=p=>r.game==='draw'?score(p.cards).value:p.roll?.total||0;
   const best=Math.max(...a.map(value)),wins=a.filter(p=>value(p)===best);
   const label=p=>r.game==='bar'?'Cargo '+value(p):a.length>1?score(p.cards).name:'Uncalled';
   if(!wins.length){r.result='Round closed';for(const p of r.seats)p.chips+=p.wager;}
   else if(r.game==='bar'&&!best)r.result='No cargo · draw';
   else{
     r.result=wins.map(p=>p.name).join(' + ')+' · '+label(wins[0])+(r.pot?' · '+r.pot+' chips':'');
     wins.forEach((p,i)=>{p.won=r.game==='draw'?Math.floor(r.pot/wins.length)+Number(i<r.pot%wins.length):1;p.chips+=p.won;});
   }
   r.award=r.pot;r.pot=0;
 }else if(r.game==='blackjack'){
   while(blackjackScore(r.dealer)<17)r.dealer.push(r.deck.pop());
   const d=blackjackScore(r.dealer),bj=d===21&&r.dealer.length===2;
   r.result='Dealer '+(d>21?'busts':d);
   for(const p of a){
     const n=blackjackScore(p.cards),natural=n===21&&p.cards.length===2;
     p.won=n>21?0:natural?bj?2:5:bj?0:d>21||n>d?p.wager*2:n===d?p.wager:0;
     p.chips+=p.won;p.move=(n>21?'Bust':String(n))+' · '+(p.won>p.wager?'Win':p.won?'Push':'Lost');
   }
 }else{
   r.dice=[pip(rand),pip(rand)];const total=r.dice[0]+r.dice[1];
   r.result='Roll '+total+(r.dice[0]===r.dice[1]?' · Doubles':'');
   for(const p of a){
     const win={under:total<7,over:total>7,seven:total===7,doubles:r.dice[0]===r.dice[1]}[p.choice];
     if(win)p.won={under:4,over:4,seven:8,doubles:10}[p.choice];
     p.chips+=p.won;p.move=!p.choice?'Sat out':p.choice+(win?' · Win':' · Lost');
   }
 }
 r.phase='show';r.end=now+5600;
}
function settle(r,now,rand){
 for(let i=0;i<6;i++){
   if(r.phase==='open')return;
   if(r.phase==='show'){
     if(now<r.end)return;
     r.seats=humans(r);r.phase='open';r.end=0;r.dice=[];r.dealer=[];r.deck=[];
     for(const p of r.seats){p.inHand=false;p.cards=[];p.wager=0;p.roll=null;p.move='Waiting';p.won=0;}
     return;
   }
   if(r.phase==='count'){
     if(now<r.end)return;
     boot(r,now,rand);continue;
   }
   const a=active(r);
   if(r.game==='draw'&&a.length<2){finish(r,now,rand);return;}
   if(now<r.end&&a.some(p=>!p.done))return;
   for(const p of a.filter(p=>!p.done)){
     if(r.phase==='call'){p.fold=true;p.move='Fold';}
     else p.move='Time';
     p.done=true;
   }
   if(r.phase==='draw')phase(r,'openBet',now,rand);
   else if(r.phase==='openBet'&&active(r).some(p=>p.wager===8))phase(r,'call',now,rand);
   else {finish(r,now,rand);return;}
 }
}
export function applyRoom(r,pid,b,now=Date.now(),rand=randomUnit){
 const op=b.op||'watch';
 for(const p of humans(r))if(now-p.seen>45000){p.gone=true;p.fold=true;p.ready=false;}
 settle(r,now,rand);
 if(r.phase==='open'||r.phase==='count')r.seats=humans(r);
 if(op==='watch')return;
 let p=humans(r).find(x=>x.pid===pid);
 if(op==='join'&&!p){
   if(r.seats.length>=limit(r))return;
   p={pid,name:nameOf(b.name),chips:100,seq:0,seen:now,move:'Waiting',ready:false,cards:[],wager:0};
   r.seats.push(p);
 }
 if(!p){if(op==='sync'||op==='leave')return;throw new Error('Take a seat first');}
 if(now-p.seen>=10000)p.seen=now;
 if(op==='sync'||op==='join')return;
 if(op==='leave'){p.gone=true;p.fold=true;p.ready=false;p.move='Left';settle(r,now,rand);return;}
 // Other seats may still have the open-phase snapshot when the first Ready
 // starts the same round's countdown. Their own seat revision still has to match.
 const samePhase=b.phase===r.phase||(op==='ready'&&b.phase==='open'&&r.phase==='count');
 need(b.round===r.round&&samePhase&&b.seq===p.seq,'Table changed · try again');
 if(op==='ready'){
   need((r.phase==='open'||r.phase==='count')&&!p.ready);
   p.ready=true;p.move='Ready';
   if(r.phase==='open'){r.phase='count';r.end=now+6000;r.result='';r.award=0;}
 }else{
   need(p.inHand&&!p.fold&&!p.done);
   if(r.phase==='draw'&&op==='swap'){
     const a=b.cards;
     need(Array.isArray(a)&&a.length<=3&&new Set(a).size===a.length&&a.every(i=>Number.isInteger(i)&&i>=0&&i<5),'Choose up to three cards');
     for(const i of a)p.cards[i]=r.deck.pop();
     p.done=true;p.move=a.length?'Drew '+a.length:'Stood pat';
   }else if((r.phase==='openBet'&&['check','bet'].includes(op))||(r.phase==='call'&&['call','fold'].includes(op))){
     if(op==='bet'||op==='call'){need(p.chips>=6);p.chips-=6;p.wager+=6;r.pot+=6;}
     p.fold=op==='fold';p.move=({bet:'Bet 6',call:'Call',check:'Check',fold:'Fold'})[op];p.done=true;
   }else if(r.phase==='roll'&&(op==='roll'||op==='keep')){
     if(op==='keep'){need(p.roll?.total);p.done=true;p.move='Kept '+p.roll.total;}
     else barRoll(p,rand);
   }else if(r.phase==='hit'&&['hit','stay','double'].includes(op)){
     if(op==='double'){need(p.cards.length===2&&p.chips>=2);p.chips-=2;p.wager+=2;}
     if(op!=='stay')p.cards.push(r.deck.pop());
     const n=blackjackScore(p.cards);p.done=n>=21||op!=='hit';p.move=n>21?'Bust':p.done?'Stand':'Hit';
   }else if(r.phase==='pick'&&['under','over','seven','doubles'].includes(op)){
     p.choice=op;p.move=op;p.done=true;p.wager=2;p.chips-=2;
   }else throw new Error('Move unavailable');
 }
 p.seq++;
 settle(r,now,rand);
}
// Explicit allow-list. The hidden dealer card, folded cards, raw identities,
// future cards, discarded cards and all other private hands stay on the server.
export function viewRoom(r,pid,now=Date.now()){
 const shown=r.phase==='show';
 return {id:r.id,game:r.game,round:r.round,now,phase:r.phase,end:r.end,result:r.result,
   pot:r.pot,award:r.award,dice:r.dice,capacity:limit(r),
   dealer:shown?r.dealer:r.dealer.map((c,i)=>i?null:c),
   seats:r.seats.map(p=>{
     const me=!!pid&&pid===p.pid&&!p.gone;
     const face=me||r.game==='blackjack'||(shown&&!p.fold&&active(r).length>1);
     return {name:p.name,bot:!!p.bot,me,seq:me?p.seq:undefined,ready:p.ready,playing:!!p.inHand,fold:!!p.fold,
       done:!!p.done,chips:p.chips,wager:p.wager,won:p.won||0,move:p.move,
       roll:p.roll||null,rolls:p.rolls||0,cards:face?p.cards:p.cards.map(()=>null)};
   })};
}
