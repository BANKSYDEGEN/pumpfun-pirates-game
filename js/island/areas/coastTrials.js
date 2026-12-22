// Small, replayable local skill challenges. Never write wallet, gold or XP.
const mod=n=>(n%8+8)%8;
export const gears=[[1,-1,0],[0,1,-1],[2,0,1]];
export const rotate=(dials,which,sign=1)=>dials.map((n,i)=>mod(n+gears[which][i]*sign));
export const solved=d=>d.every(n=>n===0);
let depths=null;
const index=d=>d[0]+8*d[1]+64*d[2];
// A backwards breadth-first search gives a shortest hint for all 512 states.
export function par(dials){
 if(!depths){
  depths=new Int16Array(512).fill(-1);depths[0]=0;
  const q=[[0,0,0]];
  for(let i=0;i<q.length;i++)for(let w=0;w<3;w++)for(const dir of [-1,1]){
    const next=rotate(q[i],w,dir),j=index(next);
    if(depths[j]<0){depths[j]=depths[index(q[i])]+1;q.push(next);}
  }
 }
 return depths[index(dials)];
}
export function nextMove(dials){
 for(let w=0;w<3;w++)for(const dir of [-1,1])if(par(rotate(dials,w,dir))<par(dials))return [w,dir];
 return null;
}
export function makeWinch(random=Math.random){
 let d=[2,4,5];
 for(let i=0;i<30;i++){
  const v=[0,0,0].map(()=>Math.floor(8*random()));
  if(par(v)>=4&&par(v)<=7){d=v;break;}
 }
 const first=[...d],history=[];
 return {get dials(){return [...d]},get done(){return solved(d)},get count(){return history.length},goal:par(first),
  turn(i,k){if(this.done||!Number.isInteger(i)||!gears[i]||Math.abs(k)!==1)return false;
   history.push(d);d=rotate(d,i,k);return true;},
  undo(){if(history.length&&!this.done)d=history.pop();},
  reset(){history.length=0;d=[...first];}
 };
}
export function makeSignal(random=Math.random){
 const seq=[];
 for(let i=0;i<5;i++){
  let c=Math.floor(random()*4);
  if(i&&c===seq.at(-1))c=(c+1+Math.floor(random()*3))%4;
  seq.push(c);
 }
 let n=3,p=0,errors=0,stage='ready';
 return {get round(){return n-2},get hits(){return p},get mistakes(){return errors},get stage(){return stage},
  play(){if(stage==='done')return [];stage='watch';p=0;return seq.slice(0,n);},
  listen(){if(stage==='watch')stage='repeat';},
  press(k){
   if(stage!=='repeat'||!Number.isInteger(k)||k<0||k>3)return false;
   if(k!==seq[p]){p=0;errors++;stage='retry';return false;}
   if(++p===n){if(n===5)stage='done';else {n++;p=0;stage='next';}}
   return true;
  }
 };
}
export const seals=['thornwatch','cape_ember','bell_bone','southstar_lh','crimson_lh'];
export function createLog(storage,id='guest'){
 const key='pfp.south.log.1.'+id;
 let done=new Set(),best={};
 try{const v=JSON.parse(storage?.getItem(key)||'null');
  if(v){done=new Set(seals.filter(s=>v.done?.includes(s)));
   for(const s of seals)if(Number.isFinite(v.best?.[s])&&v.best[s]>=0)best[s]=v.best[s];}
 }catch{}
 return {has:s=>done.has(s),get size(){return done.size},best:s=>best[s]??null,
  stamp(s,value){
   if(!seals.includes(s))return false;
   const fresh=!done.has(s);
   if(!fresh&&(!Number.isFinite(value)||value<0||value>=(best[s]??Infinity)))return false;
   done.add(s);
   if(Number.isFinite(value)&&value>=0)best[s]=Math.min(value,best[s]??Infinity);
   try{storage?.setItem(key,JSON.stringify({done:[...done],best}));}catch{}
   return fresh;
  }
 };
}
let previous,scope;
export function voyage(id){
 const name=id||'guest';if(name!==scope||!previous){
  scope=name;let storage;try{storage=globalThis.localStorage;}catch{}
  previous=createLog(storage,scope);
 }
 return previous;
}
