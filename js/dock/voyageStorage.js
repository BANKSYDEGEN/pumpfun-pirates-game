// Cutover keeps old campaign bytes and all XP/payout ledgers intact. Prior
// side activities are read from the old save until their own next write.
export const CHAPTER_KEY='pfp.chapterOne.harbor.v1.';
export const SIDE_KEY='pfp.storySideActivities.v1';
export function createSideStoryStorage(store=()=>localStorage){
 const decode=(io,key)=>{try{const raw=io.getItem(key);return raw?JSON.parse(raw):null;}catch{return null;}};
 return {
   read(){
    try{
      const io=store(),side=decode(io,SIDE_KEY);
      if(side?.v===1)return side;
      const old=decode(io,'pfp_story_voyage_v1'),prior=decode(io,'pfp_story_v1');
      const legacy=(old?.v===1&&old.ch?.voyage===1)?old:prior;
      return legacy?.v===1?{v:1,lq:legacy.lq,cave:legacy.cave,greeted:true}:null;
    }catch{return null;}
   },
   write(data){
    try{store().setItem(SIDE_KEY,JSON.stringify({v:1,lq:data.lq,cave:data.cave,greeted:true}));return true;}catch{return false;}
   }
 };
}
export const chapterKey=scope=>CHAPTER_KEY+String(scope||'device');
