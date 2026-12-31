// One durable, exact receipt per local profile. No account migration.
// Pure validation before local adoption; never apply a delta on retry.
const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const eqLevels=(a,b)=>a&&b&&[...new Set([...Object.keys(a),...Object.keys(b)])].every(k=>(a[k]??0)===(b[k]??0));
export const sameRetailBaseline=(a,b)=>a&&b&&a.gold===b.gold&&a.rev===b.rev&&a.prestige===b.prestige&&eqLevels(a.levels,b.levels);
export function planRetailReceipt(pending,result,current){
 if(!pending||!result?.ok||result.requestId!==pending.requestId||result.op!==pending.op.op||
    !sameRetailBaseline(current,pending.before)||!int(result.gold,0,10000000)||typeof result.owner!=='boolean')return null;
 const o=pending.op,b=pending.before;
 if(!result.owner&&result.rev!==b.rev+1)return null;
 if(o.op==='buy'){
  if(result.item!==o.item||result.qty!==o.qty||result.price!==o.qty*o.unitPrice||result.gold!==b.gold-result.price||!eqLevels(result.levels,b.levels))return null;
 }else if(o.op==='install'){
  if(result.track!==o.track||result.level!==o.level+1||result.price!==0||result.gold!==b.gold||
     !eqLevels(result.levels,{...b.levels,[o.track]:o.level+1}))return null;
 }else return null;
 return {...current,gold:result.gold,rev:result.owner?current.rev:result.rev,levels:{...current.levels,...result.levels}};
}
