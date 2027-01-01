// Seven former free prestige rewards now purchasable at lifetime XP milestones.
// Fixed quote mirrored by the inactive SQL registry; proof comes from the real
// Retail state/receipt, not the old local prestige badge or a caller's level.
export const MILESTONE_SKINS=Object.freeze([
 {id:'golden',name:'GOLDEN GALLEON',level:25,xp:23475,price:125000},
 {id:'diamond',name:'DIAMOND SHIP',level:40,xp:75300,price:200000},
 {id:'opal',name:'OPAL EMPEROR',level:50,xp:133875,price:300000},
 {id:'leviathan',name:'LEVIATHAN',level:65,xp:267825,price:400000},
 {id:'celestial',name:'CELESTIAL GALLEON',level:80,xp:469025,price:550000},
 {id:'sunking',name:'SUN KING',level:90,xp:647225,price:700000},
 {id:'poseidon',name:"POSEIDON'S THRONE",level:100,xp:865300,price:1000000},
].map(Object.freeze));
export const milestoneSkin=id=>MILESTONE_SKINS.find(s=>s.id===id)||null;
export const milestoneProduct=s=>({...s,milestone:true,goal:{all:[{stat:'accountXp',need:s.xp,label:'Account XP',fmt:'milestone',level:s.level}]}});
export function milestoneSkinView(r){
 if(r?.version!==1||!Number.isSafeInteger(r.xp)||r.xp<0||!Array.isArray(r.rows)||r.rows.length!==MILESTONE_SKINS.length)return null;
 const rows=[];
 for(const s of MILESTONE_SKINS){
  const found=r.rows.filter(v=>v?.skin===s.id);
  if(found.length!==1)return null;
  const v=found[0];
  if(v.level!==s.level||v.xp!==s.xp||v.price!==s.price||typeof v.owned!=='boolean')return null;
  rows.push({...s,owned:v.owned,eligible:r.xp>=s.xp});
 }
 return {xp:r.xp,rows};
}
export const milestoneEligible=(state,id,price)=>{
 const m=state?.milestoneSkins?.rows?.find(x=>x.id===id);
 return !!m&&!m.owned&&m.eligible&&m.price===price;
};
