// Foot-space endpoints sampled against both coast and inland collision data.
// Every freebooter is unaffiliated. No law, faction or shared hostility flag.
export const FREEBOOTERS = [
  ['flint','Flint','Rope Bridge',[-6,-95],[14,-95],'Lost two hats crossing that bridge. Mind the gaps between the boards.'],
  ['nell','Black Nell','Northern ridge',[-100,-257],[-100,-237],'See that ledge? I slept up there through a whole broadside.'],
  ['pike','Pike','West Inlet',[-340,154],[-340,174],'A tide this low leaves a good stretch of beach for digging.'],
  ['mae','Mae Tide','South Beach',[-27,410],[-27,430],'I know who took the longboat. Buy me a drink someday and I might forget.'],
  ['rook','Rook','Northeast shore',[391,-454],[391,-434],'I reckon the gulls know where the gold is. Never seen one pay for supper.'],
  ['kit','Kit Vale','Pirate Camp',[-334,-585],[-334,-565],'Stay downwind of the campfires. Otherwise everyone knows you’ve been here.'],
  ['ash','Ash Bell','East Bay',[410,90],[410,110],'Funny how every ship that puts in here has a different name when she leaves.'],
  ['sable','Sable','Skull Peak',[98,165],[112,179],'Try a whisper up here. The skull gives it back twice.'],
  ['reed','Reed','Jungle trail',[61,-418],[61,-398],'There are three sorts of footprints on this trail. Only two wear boots.'],
  ['june','June Salt','North woods',[-455,-287],[-455,-267],'Keep your ears open. Pilly muskets carry a long way between the trees.'],
  ['bram','Bram','Smugglers’ Cove',[229,340],[243,354],'You’ve seen no boats here. And I’ve seen no captain. Fair trade?'],
  ['wren','Wren','Crimson overlook',[-290,-308],[-290,-288],'My chart blew into the ravine. I’ve been drawing a better one from memory.']
].map(([id,name,place,start,end,line],i)=>({id,name,place,start,end,line,female:!!(i%2),role:'Freebooter'}));

export const PEOPLE = new Map([
  ['mara','Mara','Chandler','Need a needle? I keep one threaded for the next sail that comes in ribbons.'],
  ['inez','Inez','Merchant','The finest silk in this market came wrapped around a very ordinary cabbage.'],
  ['tobias','Tobias','Broker','A quiet morning means somebody’s buying up all the rum.'],
  ['bea','Bea','Outfitter','Hold still a moment. You’ve got a loose stitch on your shoulder.'],
  ['otto','Otto','Shipwright','Oak talks when you bend it. A good shipwright knows when to stop.'],
  ['fin','Fin','Angler','Easy on those boards. There’s a silver flash under the pier.'],
  ['lena','Lena','Angler','My best catch this morning was a boot. Still hoping for its mate.'],
  ['barnaby','Barnaby','Stevedore','If that crate starts singing again, it’s yours.'],
  ['ada','Ada','Dockhand','One barrel short. Always one barrel short when Jack works the morning tide.'],
  ['eli','Eli','Courier','Keep walking with me and we can call this a delivery.'],
  ['rosa','Rosa','Card sharp','I’ll teach you a card trick for the price of a good story.'],
  ['jack','Jack','Deckhand','Ada’s counting barrels again. If she asks, we’ve never met.'],
  ['redcoat','Cap’n Redcoat','Harbor Plaza','I’ve work for a captain with steady hands. Ask me about the quest board.'],
  ['ned','Neon Ned','Hill Street','Some things are worth more if nobody asks where they came from.'],
  ['goldie','Goldie','Cannon Hill','Every sail that passes the headland leaves a story in its wake.']
].map(([id,name,role,line])=>[id,{id,name,role,line}]).concat(FREEBOOTERS.map(d=>[d.id,d])));

export const NEWS = [
  {title:'Lanterns out',item:'a spare wick',to:'goldie',why:'The lookout’s lamp has gone dark.'},
  {title:'A torn manifest',item:'the missing ledger page',to:'redcoat',why:'Someone tore a page from the captain’s book.'},
  {title:'A curious find',item:'a brass compass',to:'ned',why:'A compass washed up with no needle.'}
];
export function bulletin(ms,storm=false,from='') {
  const slot=Math.floor(ms/300000);
  let b=storm?{title:'Squall warning',item:'a storm signal',to:'goldie',why:'A squall is closing on the headland.'}:NEWS[slot%NEWS.length];
  if(b.to===from)b=NEWS[(NEWS.findIndex(q=>q.to===from)+1)%NEWS.length];
  return {...b,from,slot};
}

export function topicOf(text) {
  const s=text.toLowerCase();
  for(const [k,pattern] of [
    ['peace',/sorry|apologi|truce|forgive|peace/],['memory',/remember|met before|who am i|know me/],
    ['pilly',/pilly|pillies|enemies|danger|hostile/],['fish',/fish|bait|rod|catch|gill/],
    ['treasure',/treasure|loot|dig|gold|chest|shard|booty/],['weather',/weather|rain|storm|sun|snow|night/],
    ['rumor',/news|rumou?r|gossip|happening/],['job',/quest|mission|work|job|errand|task|delivery/],
    ['identity',/your name|who are you|what do you do/],['fight',/fight|attack|sword|musket|shoot|duel/],
    ['greet',/\b(hey|hi|hello|ahoy|howdy|morning|evening)\b/]
  ])if(pattern.test(s))return k;
  return 'other';
}

export function relationship(m) {
  return m.grudge?'Wary':m.favors>=2?'Trusted':m.favors?'Friendly':m.visits>1?'Familiar':'New face';
}

export function answer(id,topic,m,ctx) {
  const c=PEOPLE.get(id), b=ctx.news, dest=PEOPLE.get(b.to);
  const rumor=b.why+' '+dest.name+' needs '+b.item+' at '+dest.role+'.';
  const job=ctx.job, target=job&&PEOPLE.get(job.to);
  switch(topic){
    case 'peace':return m.grudge?'A truce, then. Keep that blade in its sheath.':'No quarrel between us, Captain.';
    case 'memory':return m.grudge?'I remember your weapon better than your face.':m.favors?
      'You helped with '+m.favors+(m.favors===1?' delivery.':' deliveries.')+' I don’t forget a favor.':
      m.visits>1?'We’ve spoken '+(m.visits-1)+(m.visits===2?' time':' times')+' before.'+(m.last?' We talked about '+m.last+'.':''):'First time we’ve talked, far as I recall.';
    case 'identity':return c.name+'. '+(c.place?'I keep to '+c.place+'. ':c.role+'. ')+c.line;
    case 'rumor':return rumor;
    case 'job':return job?(job.to===id?'That’s for me. Hand it over when you’re ready.':'Carry '+job.item+' to '+target.name+' at '+target.role+'.'):
      ctx.story?'You have a quest underway. Check your current clue in the mission log. '+rumor:
      'Redcoat gives out quests on Harbor Plaza. I’ve a smaller favor, if you have time. '+rumor;
    case 'fish':return 'Visit Gilly at the lake for tackle. Equip a rod, find a clear stretch of water and cast.'+(c.role==='Angler'?' I like the pier just after dawn.':'');
    case 'pilly':return 'Pilly attack on sight. When the marksman takes aim, move sideways or put a tree between you.';
    case 'treasure':return m.favors?'Here’s one I kept for a friend. Search the sand on the west inlet and take a look around the pirate camp.':
      'Start with Redcoat in the plaza. Follow his first clue toward the west shore and look for a mark in the sand.';
    case 'fight':return c.place?'Draw steel if you like. Hit me and I’ll answer with mine.':'Pirates out on the trails will leave you be if you do the same. Pilly won’t.';
    case 'weather':return ctx.storm?'Squall coming through. I’d leave the fishing for calmer water.':ctx.snow?'Snow on the boards. Take care on the pier.':ctx.hour<6||ctx.hour>=19?'It’s dark enough for a quiet crossing. Watch for muzzle flashes.':'Clear enough to see the headland from here.';
    case 'greet':return m.grudge?'You again. Come to make peace, or to start another fight?':
      (m.favors?'Good to see a friend. ':m.visits>1?'Back again, Captain? ':'')+c.line;
    default:return c.line+' Ask me about the island, work, fishing or the Pilly.';
  }
}

// Only bounded social counters and a topic are saved. No voice/chat transcripts.
const nouns={pilly:'Pilly',treasure:'treasure',weather:'weather',rumor:'harbor news',job:'work',fight:'dueling',fish:'fishing',peace:'a truce'};
export function journal(store,key){
  let data;
  try{data=JSON.parse(store?.getItem(key)||'{}');}catch{}
  if(!data||typeof data!=='object'||Array.isArray(data))data={};
  const count=n=>Math.min(999,Math.max(0,n|0));
  const save=()=>{try{store?.setItem(key,JSON.stringify(data));}catch{}};
  function get(id){
    if(!PEOPLE.has(id))throw new Error('Unknown pirate');
    const m=data[id]||{};
    return data[id]={visits:count(m.visits),favors:count(m.favors),grudge:!!m.grudge,last:Object.values(nouns).includes(m.last)?m.last:''};
  }
  function record(id,event) {
    const m=get(id);
    if(event==='visit')m.visits=count(m.visits+1);
    if(event==='attack')m.grudge=true;
    if(event==='peace')m.grudge=false;
    if(nouns[event])m.last=nouns[event];
    save();return m;
  }
  function current(){
    const j=data._job;
    if(!j||!PEOPLE.has(j.from)||!Number.isSafeInteger(j.slot)||j.slot<0||j.slot>1e9)return null;
    return bulletin(j.slot*300000,!!j.storm,j.from);
  }
  function take(id,ms,storm){
    if(current()||data._done===Math.floor(ms/300000))return null;
    const b=bulletin(ms,storm,id);
    data._job={slot:b.slot,from:id,storm:!!storm};save();return b;
  }
  function hand(id,ms){
    const j=current();if(!j||id!==j.to)return false;
    for(const who of [id,j.from]){const m=get(who);m.favors=count(m.favors+1);m.grudge=false;}
    data._done=Math.floor(ms/300000);delete data._job;save();return true;
  }
  return {get,record,take,hand,current,cancel(){delete data._job;save();},done:ms=>data._done===Math.floor(ms/300000)};
}
