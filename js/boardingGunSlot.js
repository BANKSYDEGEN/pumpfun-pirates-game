// The broadside uses evenly sampled original rail positions (gunList).
// A boarding opening may only replace a slot the normal volley never selects.
export function spareBoardingGunSlot(total,firing){
  if(!Number.isInteger(total)||!Number.isInteger(firing)||firing<1||total<=firing)return -1;
  const selected=new Set(Array.from({length:firing},(_,i)=>firing===1?total>>1:Math.round(i*(total-1)/(firing-1))));
  const middle=(total-1)*.5;
  return Array.from({length:total},(_,i)=>i)
    .filter(i=>i>0&&i<total-1&&!selected.has(i))
    .sort((a,b)=>Math.abs(a-middle)-Math.abs(b-middle)||a-b)[0]??-1;
}
