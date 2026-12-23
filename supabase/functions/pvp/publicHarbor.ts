// Public directory only. Do not accept a caller-selected prefix, seat, player,
// code or protocol, and never expose raw rows. Legacy + compatible copies
// count toward the same public directory; actual admission remains separate.
const CAP=8, MAX_COPIES=60, MAX_SEATS=CAP*MAX_COPIES;
export async function readPublicHarborDirectory(db:any, now=Date.now()){
 const {data,error}=await db.from("pvp_harbor_seats").select("copy")
  .eq("prefix","pfp-harbor").eq("state","play")
  .gte("seen",new Date(now-20_000).toISOString()).limit(MAX_SEATS+1);
 if(error||!Array.isArray(data)||data.length>MAX_SEATS)throw Error("public Harbor directory unavailable");
 const counts=new Map<number,number>();
 for(const row of data){
  const copy=row?.copy;
  if(!Number.isInteger(copy)||copy<1||copy>MAX_COPIES)throw Error("invalid public Harbor copy");
  const n=(counts.get(copy)||0)+1;
  if(n>CAP)throw Error("invalid public Harbor occupancy");
  counts.set(copy,n);
 }
 return {ok:true,cap:CAP,pirates:data.length,copies:[...counts].sort((a,b)=>a[0]-b[0])};
}
