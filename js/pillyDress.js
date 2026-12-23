// Fitted on the rest shape of the original PumpPill. Axes are right, up,
// forward. The same cuts can be seated on the taller playable armature.
import * as T from 'three';
const {sin,cos,abs,PI,min,max,pow}=Math,tau=PI*2;
const gold='#deb055',pale='#ffe1a0',old='#995929',ink='#101b2b',wine='#b02032',cream='#fff2cf',belt='#482c28';
const patterns=new Map();
export const pillyLooks={
 original:['none','none','none','none'],
 mate:['hat_bandana','none','none','none'],
 sailor:['hat_bandana','cloth_tshirt','sailor_trousers','boots_sea'],
 captain:['hat_tricorn','suit','classic_pants','boots_gold'],
 admiral:['privateer_bicorne','privateer_admiral','classic_pants','boots_gold'],
 corsair:['privateer_cavalier','privateer_jade','canvas_pants','boots_buckle'],
 raider:['privateer_skull','privateer_cinder','leather_breeches','boots_cavalier'],
 regent:['privateer_headdress','privateer_pearl','classic_pants','shoes_buckle'],
 crown:['crown_imperial','suit','classic_pants','boots_gold'],
 gunner:['hat_bicorne','cloth_coat','leather_breeches','boots_sea'],
 holiday:['santa_hat','shirt','canvas_pants','boots_classic']
};
export function costume(look){
 if(typeof look==='string')look=pillyLooks[look]||pillyLooks.original;
 if(Array.isArray(look))return {head:look[0],outfit:look[1],base:look[2],boots:look[3]};
 return look||{};
}
export const cutKey=a=>['head','outfit','base','boots','trim','cape','dye','hatDye'].map(k=>a[k]||'none').join('/');
const active=s=>s&&s!=='none';
const tint=(c,d)=>typeof c==='string'&&/^#[a-f\d]{6}$/i.test(c)?c:d;
function shape(a,lite){
 const {head:h,outfit:o,base:b,boots,trim,cape}=a;
 const jade=o==='privateer_jade',ivory=o==='privateer_pearl',coal=o==='privateer_cinder',admiral=o==='privateer_admiral';
 const coat=tint(a.dye,jade?'#00625f':coal?'#332937':ivory?'#f8e3bd':o==='suit'?'#9c1e36':o==='cloth_singlet'?'#90203b':'#172c4d');
 const lining=jade?'#103937':ivory?'#174a8e':admiral||coal?wine:ink;
 const fabric=o==='shirt'?cream:o==='cloth_tank'?'#136675':coat;
 const pos=[],C=[],kit=[],idx=[],tag=[],color=new Map(),n=lite?24:56,L=lite?4:7;
 let joint='body';
 function panel(cols,rows,fn,dye,kind=6){
  const start=pos.length/3;
  if(!color.has(dye))color.set(dye,new T.Color(dye));
  const rgb=color.get(dye);
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const [x,y,z,shade=1,uv]=fn(i/cols,j/rows,i,j);
    pos.push(x,y,z);kit.push(joint);
    C.push(rgb.r*shade,rgb.g*shade,rgb.b*shade);
    if(uv)tag.push(uv[0],uv[1],0,9);else tag.push(x,y,z,kind);
    if(i&&j){const k=start+j*(cols+1)+i;idx.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)}
  }
 }
 function stud(p,r,dye=gold,stretch=1,kind=8){
  panel(lite?6:10,lite?3:5,(u,v)=>{
    const t=(v-.5)*3.134,k=u*tau;
    return [p[0]+sin(k)*r*cos(t),p[1]+sin(t)*r*stretch,p[2]+cos(k)*r*cos(t),.86+.25*sin(t)+.08*cos(k-.3)]
  },dye,kind);
 }
 function cord(count,fn,r,dye=gold,kind=8){
  const dir=new T.Vector3(),x=new T.Vector3(),y=new T.Vector3(),p=new T.Vector3(),q=new T.Vector3();
  panel(lite?4:6,count,(u,t,i)=>{
    if(!i){
      dir.fromArray(fn(min(1,t+.001))).sub(q.fromArray(fn(max(0,t-.001)))).normalize();
      x.set(0,1,0);if(abs(dir.y)>.93)x.set(1,0,0);
      y.crossVectors(dir,x).normalize();x.crossVectors(y,dir).normalize();p.fromArray(fn(t));
    }
    q.copy(p).addScaledVector(x,r*cos(tau*u)).addScaledVector(y,r*sin(tau*u));
    return [q.x,q.y,q.z,.8+.18*cos(tau*u)+.08*sin(t*88)]
  },dye,kind);
 }
 function ring(fn,r,c,k=8){cord(n,t=>fn(t*tau),r,c,k)}
 function pin(x,y,z,r){
  const at=(u,k,d)=>[x+k*r*sin(u),y+k*r*cos(u),z+d];
  panel(lite?16:36,2,(u,t)=>at(u*tau,t,.001),ink,7);
  panel(lite?16:36,1,(u,t)=>at(u*tau,1,-.023*t),old,8);
  cord(lite?16:36,t=>at(t*tau,.968,.003),r*.064,gold);
  if(!lite)for(let j=0;j<12;j++)stud(at(j*tau/12,.935,.007),r*.031,pale);
  // The insignia is the shipped transparent skull. Its corners are clipped
  // by the ink disc so no rectangular plate is visible at an oblique angle.
  panel(1,1,(u,t)=>[x+(u-.5)*r*1.38,y+(t-.5)*r*1.38,z+.003,1,[u,t]],cream,9);
 }
 const cy=(u,y,r,shade=1)=>[r*sin(u),y,r*cos(u),shade];
 if(active(h)){
  const band=h==='hat_bandana',bi=h==='hat_bicorne'||h==='privateer_bicorne',jadeHat=h==='privateer_cavalier';
  const turban=h==='privateer_headdress',winter=['santa_hat','elf_hat'].includes(h),royal=h.startsWith('crown'),helm=h==='helmet_hq';
  const felt=tint(a.hatDye,band||h==='santa_hat'?wine:h==='elf_hat'||jadeHat?'#00705b':bi?'#192e55':royal?'#642444':helm?'#435439':turban?cream:h==='mask_luchador'?'#c28c1f':'#211d2a');
  if(!winter){
    panel(n,lite?8:16,(u,t)=>{
     const a=u*tau,k=t*1.5706,r=(.335+.008*cos(a*7)*(band||turban?1:.19)*sin(PI*t))*cos(k)**.77;
     return cy(a,.866+(turban?.296:.271)*sin(k),r,.69+.28*sin(k)+.05*cos(a*7+t))
    },felt,helm?8:6);
    panel(n,3,(u,t)=>cy(u*tau,.866-.007*sin(PI*t),.248+.091*t,.67),felt);
  }
  if(band||helm||turban||h==='mask_luchador'){
    const wrap=(u,t,d=0)=>cy(u,.857+.111*t+.013*sin(u+.1)+.009*cos(2*u-t),.34-.012*t+.006*sin(t*PI*3+sin(u*4))+.005*sin(t*PI)+d,.82+.135*sin(3*PI*t+sin(u*4)));
    panel(n,12,(u,t)=>wrap(u*tau,t),helm?belt:turban?'#14478b':felt,helm?7:6);
    for(const t of [.04,.94])ring(u=>wrap(u,t,.003),.0033,band?cream:gold);
    for(let j=1;j<(lite?12:24);j++){
      const k=j*tau/(lite?12:24);
      if(turban||helm)stud(wrap(k,.47,.003),turban?.013:.007,turban?cream:gold);
      else panel(4,1,(u,t)=>wrap(k+.024*t*sin(tau*u),.48+.105*t*cos(tau*u),.003),cream);
    }
    if(band){
     stud([-.257,.89,-.2],.063,felt,1,6);
     for(const s of [-1,1])panel(5,12,(u,t)=>[-.26-.126*t+.057*u+.043*s*t,.9-t*(.26+.067*s)+.04*abs(u-.5),-.19-.116*t+.042*sin(8*t)+.023*s,.7+.24*sin(u*PI)],felt,10);
    }
    if(helm)panel(n,3,(u,t)=>cy(u*tau,.86-.009*t,.332+.043*t),felt,8);
    pin(0,.915,.352,.059);
  }else if(winter){
    panel(n,16,(u,t)=>cy(u*tau,.87+.286*sin(2*t),.338*(1-t)**.8,.8+.17*cos(u*6)).map((v,i)=>i===0?v+.36*t*t:i===1?v-.21*t**4:v),felt);
    panel(n,6,(u,t)=>cy(u*tau,.847+t*.084,.336+.017*sin(t*PI)),h==='elf_hat'?wine:cream);
    stud([.36,.91,0],.069,cream,1,6);pin(0,.887,.36,.049);
  }else if(royal){
    panel(n,5,(u,t)=>cy(u*tau,.854+.112*t,.345+.003*sin(t*PI)),wine);
    for(const y of [.857,.963])ring(u=>cy(u,y,.349),.011,gold);
    for(let i=0;i<10;i++){
      const k=i*tau/10;
      if(i)stud(cy(k,.909,.352),.019,i%2?'#13ae98':'#eb5a4e',1.22,8);
      panel(8,4,(u,t)=>cy(k+(u-.5)*.62832,.963+t*(.032+.094*(1-abs(2*u-1))**2),.348+.025*t,.78+.23*sin(PI*u)),gold,8);
      stud(cy(k,1.089,.374),.016,cream);
    }
    if(h==='crown_imperial'){
      for(let i=0;i<4;i++)cord(15,t=>cy(i*PI/2,1.025+.213*sin(1.57*t),.369*cos(1.57*t)),.011,gold);
      stud([0,1.245,0],.035,wine,1.2);
    }
    pin(0,.92,.37,.065);
  }else{
    function brim(u,t,d=0){
      const s=sin(u),c=cos(u),tip=.5-.5*cos(3*u),w=sin(PI*t);
      const r=bi?.337+.019*t+.058*w:jadeHat?.335+.145*t-.09*t*((s+1)/2)**5:.337+(.013+.131*tip**2)*t+.061*w;
      const y=bi?.343-.23*abs(s)**2.6:jadeHat?.021+.234*((s+1)/2)**5+.025*sin(2*u):.311-.191*tip**.86+.018*c;
      return [(r+(bi?.168*t:0)+d)*s,.867+t*y+.008*c,(r+d)*c,.63+.31*t+.07*cos(4*u)];
    }
    panel(n,11,(u,t)=>brim(tau*u,t),felt);
    panel(n,3,(u,t)=>brim(tau*u,.756+.2*t,.005),jadeHat?wine:bi?'#a32234':'#713123');
    ring(u=>brim(u,1,.002),.011,gold);ring(u=>brim(u,.76,.006),.004,gold);
    if(!lite)for(const s of [-1,1]){
      const braid=t=>brim(s*(.205+t*.996),.662-.231*sin(PI*t),.009);
      cord(18,braid,.0036,gold);
      for(let j=1;j<=4;j++)stud(braid(j/4),.007,pale);
    }
    if(jadeHat||h==='hat_tricorn'){
      const feather=t=>[.266+.237*t+.064*t*t,1.005+.438*t-.235*t*t,.224-.214*t];
      for(let i=0;i<13;i++){
        const t=i/13,p=feather(t);
        for(const s of [-1,1])panel(4,5,(u,v)=>{
          const amt=.055*sin(PI*(t+.063))**.55;
          return [p[0]+.047*v-s*amt*v+.018*u,p[1]+.056*v+s*amt*v+.016*u,p[2]+.026*sin(v*PI)-.021*v,.67+.3*sin(v*PI)];
        },i>8?pale:jadeHat?'#ffbc40':'#df3d30',13);
      }
      cord(20,feather,.004,gold,13);
    }
    pin(0,jadeHat?.956:1.028,jadeHat?.345:bi?.416:.411,jadeHat?.059:.09);
  }
 }
 const shapeR=y=>y<.315?.332*Math.sqrt(max(.03,1-((y-.315)/.243)**2)):.332-.027*(y-.315);
 if(active(b)){
   const dye=b==='sailor_trousers'?'#1a3862':b==='canvas_pants'?'#be935d':b==='leather_breeches'?'#633829':'#3a2c30';
   panel(n,10,(u,t)=>{const y=.089+.212*t;return cy(u*tau,y,shapeR(y)+.016,.71+.24*t+.05*cos(u*20))},dye,7);
 }
 if(active(o)){
   const casual=['cloth_tank','cloth_tshirt','cloth_singlet','shirt'].includes(o);
   const top=.556,bottom=active(b)?.273:.244;
   const layer=(u,y,d)=>cy(u,y,shapeR(y)+.011+d,.77+.11*sin(u*7)+.06*cos(12*u+y*30));
   if(casual){
    const bands=o==='cloth_tshirt'?9:1;
    for(let j=0;j<bands;j++)panel(n,bands===1?10:2,(u,t)=>layer(tau*u,bottom+(top-bottom)*(j+t)/bands,0),j%2?cream:fabric);
    for(const y of [top,bottom])ring(u=>layer(u,y,.003),.007,o==='cloth_tshirt'?wine:gold);
    if(o==='shirt')for(const s of [-1,1])for(let i=0;i<3;i++)cord(5,t=>layer(s*(1-2*t)*.136,.445+.029*(i+t),.009),.004,belt,7);
    pin(.134,.471,.329,.042);
   }else{
    panel(n,9,(u,t)=>layer(u*tau,.26+.286*t,.002),admiral?wine:jade?cream:lining);
    const coatAt=(u,t,d=0)=>{
     const v=.246+.275*(1-t)**3+.105*t**5,k=v+u*(tau-2*v);
     const low=.244-.048*(1-cos(k))+.017*cos(4*k)+(coal?.018*sin(9*k):0);
     const y=low+(.552-low)*t;
     return layer(k,y,.014+d+.029*(1-t)**3);
    };
    panel(n,14,coatAtWrap,coat);
    function coatAtWrap(u,t){return coatAt(u,t)}
    cord(n,t=>coatAt(t,.012,.004),.005,gold);
    for(const side of [-1,1]){
     const at=(u,t,d)=>coatAt(side>0?u:1-u,t,d);
     panel(4,15,(u,t)=>at(u*(.014+.04*t**4),t,.004+.004*sin(PI*u)),lining);
     cord(24,t=>at(.002,t,.008),.0046,gold);
     cord(18,t=>at(.014+.041*t**4,t,.006),.003,pale);
     for(let j=0;j<3;j++){
       const t=.498+.166*j;
       const fn=u=>at(.037+.076*u,t-.029*sin(PI*u),.006);
       if(!lite)cord(7,fn,.0037,gold);
       stud(fn(0),.011,gold);if(!lite)stud(fn(1),.006,pale);
     }
     if(!lite){
      panel(9,4,(u,t)=>at(.067+.099*u,.13+.031*u+.077*t-.031*(1-abs(2*u-1))*(1-t),.017),lining);
      stud(at(.117,.182,.022),.008,gold);
     }
    }
    for(let j=0;j<3;j++)stud(layer(0,.389+.053*j,.012),.009,gold);
    ring(k=>coatAt(k/tau,1,.002),.006,gold);
   }
 }
 if(active(b)||active(trim)||active(o)&&!['cloth_tank','cloth_tshirt','cloth_singlet'].includes(o)){
   const sash=trim==='privateer_sash'||coal;
   const wrap=(k,t,d=0)=>cy(k,.267+.074*t+.009*sin(k+.34),.35+.004*sin(PI*t)+d,.75+.2*sin(PI*t));
   panel(n,6,(u,t)=>wrap(u*tau,t),sash?wine:belt,sash?6:7);
   for(let t of [.1,.91])ring(k=>wrap(k,t,.004),.0036,gold);
   if(!lite)for(let i=1;i<16;i++)stud(wrap(i*tau/16,.5,.002),.005,gold);
   pin(0,.306,.364,.054);
 }
 if(trim==='privateer_chain'){
   const fn=t=>cy((t-.5)*2.3,.449+.108*(2*t-1)**2,.371);
   cord(26,fn,.004,gold);
   for(let i=0;i<17;i++)stud(fn(i/16),.009,cream);
   stud([0,.43,.378],.03,gold,1.15);stud([0,.43,.392],.023,'#00b092',1.15);
 }
 if(active(cape)){
   const drape=(u,t)=>[(u-.5)*(.5+.31*t),.55-.406*t+.026*cos(u*11)*t,-.356-.049*t+.023*sin(u*23)];
   panel(n,12,drape,cape==='cape_royal'?wine:cape==='cape_tattered'?belt:ink,14);
   cord(n,u=>drape(u,.967),.005,gold,14);
   for(let u of [.024,.976])cord(12,t=>drape(u,t),.006,gold,14);
 }
 // The native clips swivel each foot and flipper independently.
 if(active(boots))for(const s of [-1,1]){
   joint=s>0?'foot_L':'foot_R';
   const sole=(u,t,d=0)=>[s*.145+sin(u)*(.089+d),-.011+t*.037,.01+cos(u)*(.103+d)];
   panel(24,1,(u,t)=>[s*.145+.089*t*sin(tau*u),-.011,.01+.103*t*cos(tau*u)],ink,7);
   panel(24,3,(u,t)=>sole(u*tau,t),ink,7);
   ring(k=>sole(k,.83,.001),.0035,gold);
   if(boots!=='sandals'){
     const leather=boots==='boots_gold'||boots==='boots_sea'?ink:belt;
     panel(24,10,(u,t)=>{const k=u*tau,a=-.48+2.05*t;return [s*.145+.089*sin(k)*cos(a),.06+.0865*sin(a),.01+.104*cos(k)*cos(a),.78+.19*t+.064*cos(k*3)]},leather,7);
     if(boots==='boots_gold')panel(14,5,(u,t)=>{const a=(u-.5)*1.86,k=-.39+.55*t;return [s*.145+.091*sin(a)*cos(k),.06+.087*sin(k),.01+.107*cos(a)*cos(k)]},gold,8);
     if(boots==='boots_buckle'||boots==='shoes_buckle')cord(24,t=>[s*.145+.024*sin(t*tau),.065+.015*cos(t*tau),.116],.005,gold);
     if(boots==='boots_cavalier')ring(k=>[s*.145+.071*sin(k),.112,.01+.083*cos(k)],.005,belt,7);
     stud([s*.145,.059,.113],.014,gold,.81);
   }
 }
 return {pos,C,kit,idx,tag};
}
export function dressGeometry(look,lite,rig,player=null){
 const c=costume(look),names=rig.bones.map(b=>b.name.replace(/[^A-Za-z]/g,'')),scale=player?.root.scale.x||1;
 const key=[cutKey(c),lite,!!player,player?.female,scale,...names].join('/');
 if(patterns.has(key))return patterns.get(key);
 const v=shape(c,lite),g=new T.BufferGeometry();
 if(!v.pos.length)return null;
 const pivots={},J=[],W=[],body=names.indexOf('body'),sp=names.indexOf('spine'),head=names.indexOf('head');
 for(let i=0;i<v.kit.length;i++){
   if(player){
     const k=i*3,x=v.pos[k],y=v.pos[k+1],z=v.pos[k+2],w=T.MathUtils.smoothstep(y,.32,.59),t=T.MathUtils.smoothstep(y,.29,.61);
     if(v.kit[i]!=='body'){
       const index=names.indexOf(v.kit[i]==='foot_L'?'shinL':'shinR');
       const foot=pivots[index]??=new T.Vector3().setFromMatrixPosition(rig.boneInverses[index].clone().invert());
       v.pos[k]=foot.x+(x-Math.sign(x)*.145)*1.32/scale;v.pos[k+1]=((y+.01)*1.43+.016)/scale;v.pos[k+2]=(.045+(z-.01)*1.67)/scale;
       J.push(index,0,0,0);W.push(1,0,0,0);
     }else{
       v.pos[k]=x*(1.13-(player.female?.36:.31)*(1-t))/scale;
       v.pos[k+1]=(1.75+(player.female?0:.0021*scale)+(y-1.085)*1.36)/scale;
       v.pos[k+2]=(z*(.91-.20*(1-t))-.101)/scale;
       J.push(sp,head,0,0);W.push(1-w,w,0,0);
     }
   }else{J.push(v.kit[i]==='body'?body:names.indexOf(v.kit[i].replace('_','')),0,0,0);W.push(1,0,0,0)}
 }
 g.setAttribute('position',new T.Float32BufferAttribute(v.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(v.C,3));
 g.setAttribute('pillyRest',new T.Float32BufferAttribute(v.tag,4));
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(J,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(W,4));
 g.setIndex(v.idx);g.computeVertexNormals();g.computeBoundingSphere();
 if(patterns.size>=40){const k=patterns.keys().next().value;patterns.get(k).dispose();patterns.delete(k)}
 patterns.set(key,g);return g;
}
