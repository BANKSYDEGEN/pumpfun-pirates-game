// Native V7 bind-space jewelry. Ring profiles are measured against the
// actual high and low male/female body meshes, not an estimated fist/wrist.
// Four profiles preserve the gap between individual sculpted fingers.
const RADII={
 maleR:[.012833,.013631,.014482,.014214,.014674,.013855,.013969,.01416,.014282,.013657,.013314,.013035,.012409,.01237,.012955,.013149,.013429,.013237,.012878,.012741,.013249,.013566,.012781,.01293],
 maleL:[.012887,.013502,.014115,.013747,.013614,.012963,.013157,.013854,.014347,.01437,.013409,.013289,.012663,.012741,.012321,.012243,.013437,.013551,.012957,.012681,.012821,.012683,.012344,.012819],
 femaleR:[.010736,.011636,.012615,.01259,.01256,.011637,.011232,.011265,.010716,.010375,.010382,.010625,.011244,.010668,.010339,.010546,.010738,.010703,.011377,.011846,.012059,.011629,.011399,.010638],
 femaleL:[.010404,.011184,.012151,.012364,.01202,.011958,.010903,.01073,.010429,.010427,.01081,.010822,.011173,.010835,.010943,.010359,.01051,.010885,.011433,.011569,.011726,.012245,.011128,.010387]
};
export function ringProfile(female,hand='R'){
 const h=hand==='L'?'L':'R',side=h==='L'?1:-1;
 return {side,hand:h,x:side*(female?.515:.484),y:female?.784:.696,z:female?-.0345:-.023,radii:RADII[(female?'female':'male')+h]};
}
export function treasureRing({addon,female,low,hand='R',bones,panel}){
 const p=ringProfile(female,hand),bone=bones['forearm'+p.hand],skin=[bone];
 const point=(xyz,dye,shade=1)=>({p:xyz,skin,dye,shade,edge:0});
 const silver=addon===4,metal=silver?'#d4e5ed':'#e7a63d',light=silver?'#ffffff':'#ffe9a2',dark=silver?'#8998ad':'#8f5317';
 // Closed band; outer edge stays below the measured adjacent-finger gap.
 // Even Low retains all 24 measured section radii, only rows differ.
 const rows=[[-.0022,.0008,dark],[-.0022,.0017,metal],[-.0015,.0021,light],[.0015,.0021,metal],[.0022,.0017,metal],[.0022,.0008,dark],[-.0022,.0008,dark]];
 panel(24,rows.length-1,(u,t,j,i)=>{
  const a=u*2*Math.PI,[dx,offset,dye]=rows[j],r=p.radii[i]+offset;
  return point([p.x+dx,p.y+Math.cos(a)*r,p.z+Math.sin(a)*r],dye,.74+.25*(.5+.5*Math.cos(a-.4)));
 },true,false);
 if(silver)return;
 // Real ruby cabochon and gold bezel above the dorsal finger, not a wrist
 // bracelet. Tiny faceted jewel, no clipping against neighboring fingers.
 const cy=p.y+p.radii[0]+.0021;
 const crown=[[.007,0,dark],[.008,.0014,metal],[.007,.0038,light],[.0055,.0048,metal]];
 panel(low?8:12,crown.length-1,(u,t,j)=>{const [r,y,d]=crown[j],a=u*2*Math.PI;return point([p.x+Math.cos(a)*r,cy+y,p.z+Math.sin(a)*r],d);},true,true);
 const cuts=['#541222','#a62b43','#f45571','#ffb1bd'];
 panel(8,3,(u,t,j,i)=>{
  const a=u*2*Math.PI,[r,y]=[[.0055,.0048],[.0052,.0090],[.0027,.0112],[.0001,.0118]][j];
  return point([p.x+Math.cos(a)*r,cy+y,p.z+Math.sin(a)*r],cuts[(j+i)%cuts.length]);
 },true,true);
}
export function treasureNecklace({addon,female,low,chest,waist,torsoSkin,panel,cord,stud}){
 const idol=addon===7,scale=female?.94:1,metal='#edb448',shine='#ffdf8c',dark='#80501d';
 function point(p,skin,dye,shade=1){return {p,skin,dye,shade,edge:0};}
 // Necklace follows the same coat surface and torso weights as Pearl Chain.
 const link=t=>{
  const k=2*t-1,y=waist+scale*(.135+.105*k*k);
  return point(chest(.67*k,y,.035),torsoSkin(y),metal);
 };
 cord(low?16:30,link,.005,metal);
 if(!idol){
  // Alternating cut rubies and clear gems, with a gold terminal finding.
  const beads=low?8:14;for(let i=0;i<=beads;i++){
   const {p,skin}=link(i/beads);stud(p,skin,i%2?.008:.011,i%2?'#b8daff':'#b92141');
  }
 }
 const y=waist+.079*scale,p=chest(0,y,.042),skin=torsoSkin(y),at=(a,b,c)=>point([p[0]+a*scale,p[1]+b*scale,p[2]+c*scale],skin,metal);
 const shaped=(a,b,c,d,shade=1)=>({...at(a,b,c),dye:d,shade});
 if(idol){
  // Legendary miniature gold statue, deliberately unique to the completed
  // Golden Idol recipe: silhouette, raised face, tall royal head and foot.
  const levels=[[-.055,.025,.008],[-.048,.029,.012],[-.040,.023,.014],[-.022,.018,.012],
    [.000,.027,.017],[.022,.013,.011],[.032,.022,.015],[.053,.020,.014],[.060,.010,.009]];
  panel(low?10:16,levels.length-1,(u,t,j)=>{
   const a=u*2*Math.PI,[h,w,d]=levels[j];return shaped(w*Math.sin(a),h,.018+d*Math.cos(a),j%3===0?dark:metal,.75+.25*Math.cos(a-.5));
  });
  // Engraved dark eyes and bright nose set onto the gold face.
  for(const sign of [-1,1]){const q=at(sign*.007,.043,.033);stud(q.p,skin,.0028,'#5d3b13');}
  {const q=at(0,.036,.038);stud(q.p,skin,.0038,shine);}
  for(const sign of [-1,1]){
   const q=at(sign*.021,-.002,.028);stud(q.p,skin,.004,shine);
  }
 }else{
  // Distinct jewel necklace: expanded gold setting and faceted ruby.
  const bezel=[[.043,.054,-.011,dark],[.046,.057,0,metal],[.044,.055,.004,shine],[.037,.047,.005,metal]];
  panel(low?10:18,bezel.length-1,(u,t,j)=>{
   const a=u*2*Math.PI,[rx,ry,d,dye]=bezel[j],k=1-.19*Math.cos(a);
   return shaped(rx*k*Math.sin(a),ry*k*Math.cos(a),d,dye);
  });
  const facets=['#58142a','#af2943','#ff5272','#ffb4bc'];
  panel(8,3,(u,t,j,i)=>{
   const a=u*2*Math.PI,[r,z]=[[1,.005],[.59,.023],[.20,.029],[.002,.031]][j];
   return shaped(.036*r*Math.sin(a),.046*r*Math.cos(a),z,facets[(i+j)%facets.length]);
  });
  for(const sign of [-1,1]){const q=at(sign*.032,.018,.012);stud(q.p,skin,.006,'#d0e9ff');}
 }
}
