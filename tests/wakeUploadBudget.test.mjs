import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const {createWakes}=await import('../js/wake.js');
const T=await import('three');
function reference(quality) {
  const low=quality==='low', S=low?8:16,K=low?30:44,X=low?7:9,DT=low?.21:.15;
  const px=new Float32Array(S*K),pz=new Float32Array(S*K),birth=new Float32Array(S*K).fill(-1e4),spd=new Float32Array(S*K),dist=new Float32Array(S*K);
  const slots=Array.from({length:S},()=>({owner:null,last:-1e4,beam:1,sx:1,sz:0}));
  const result=Object.fromEntries([['aPos',2],['aSide',2],['aInfo',4]].map(([n,q])=>[n,new Float32Array(q*S*K*X)]));
  function feed(sh,t){
    let si=slots.findIndex(sl=>sl.owner===sh);
    const ud=sh.mesh.userData,n=Math.sin(sh.yaw),c=Math.cos(sh.yaw),back=ud.len*.42,sx=sh.x-n*back,sz=sh.z-c*back;
    if(si<0){
      si=slots.findIndex(sl=>!sl.owner);
      if(si<0){let old=1e9;for(let i=0;i<S;i++)if(slots[i].last<t-.5&&slots[i].last<old){old=slots[i].last;si=i;}}
      if(si<0)return;
      slots[si].owner=sh;
      const b=si*K;
      for(const [a,v] of [[px,sx],[pz,sz],[birth,-1e4],[spd,0],[dist,0]])a.fill(v,b,b+K);
    }
    const slot=slots[si];slot.last=t;slot.beam=(ud.beam||ud.len*.3)*.5;slot.sx=c;slot.sz=-n;
    const b=si*K,v=sh.alive&&!(sh.sinking>0)?Math.max(0,sh.speed):0;
    if(t-birth[b+1]>=DT||birth[b+1]>t)for(const a of [px,pz,birth,spd,dist])a.copyWithin(b+1,b,b+K-1);
    px[b]=sx;pz[b]=sz;birth[b]=t;spd[b]=v;dist[b]=dist[b+1]+Math.hypot(sx-px[b+1],sz-pz[b+1]);
  }
  return {
    update(player,others,t){
      if(player)feed(player,t);
      let n=1;
      for(const sh of others){if(n>=S)break;if(sh.sinking>4)continue;feed(sh,t);n++;}
      const {aPos,aSide,aInfo}=result;
      for(let si=0;si<S;si++){
        const slot=slots[si], b=si*K;
        if(slot.owner&&t-slot.last>8)slot.owner=null;
        for(let i=0;i<K;i++){
          const a=b+Math.max(0,i-1), c=b+Math.min(K-1,i+1);
          const dx=px[a]-px[c], dz=pz[a]-pz[c], L=Math.hypot(dx,dz), sx=L>1e-3?dz/L:slot.sx, sz=L>1e-3?-dx/L:slot.sz;
          for(let j=0;j<X;j++){
            const v=(b+i)*X+j, p=b+i;
            aPos[v*2]=px[p];aPos[v*2+1]=pz[p];aSide[v*2]=sx;aSide[v*2+1]=sz;
            aInfo[v*4]=birth[p];aInfo[v*4+1]=spd[p];aInfo[v*4+2]=dist[p];aInfo[v*4+3]=slot.beam;
          }
        }
      }
      return result;
    },
    clear(){for(const slot of slots)slot.owner=null;birth.fill(-1e4);}
  };
}
const ship=i=>({x:i*3.3,z:-i*2.4,yaw:.02*i,speed:0,alive:true,sinking:0,mesh:{userData:{len:9+(i%4),beam:2+i/20}}});
for(const quality of ['low','high','ultra'])test(quality+' wakes are identical through motion, stopped/absent, slot turnover, clear and clock restart',()=>{
  const out=createWakes(quality,{value:Array.from({length:4},()=>new T.Vector4())}), attr=out.mesh.geometry.attributes;
  const old=reference(quality), ships=Array.from({length:19},(_,i)=>ship(i));
  function run(player,others,t) {
    const arrays=old.update(player,others,t);out.update(player,others,t);
    for(const key in arrays)assert.ok(Buffer.from(attr[key].array.buffer).equals(Buffer.from(arrays[key].buffer)),key+' at '+t);
    assert.equal(out.uniforms.uTime.value,t);
  }
  run(null,[],0);const version=attr.aPos.version;
  run(null,[],1.4);assert.equal(attr.aPos.version,version);
  for(let f=0;f<215;f++){
    if(f===183){out.clear();old.clear();}
    for(const [i,sh] of ships.entries())if(i%3){sh.x+=Math.cos(i+f*.045)*.21;sh.z+=Math.sin(i+f*.024)*.32;sh.speed=(i+f*.11)%9;sh.sinking=f>80&&i%5===2?6:0;sh.yaw+=.009;}
    const others=f<95?ships.slice(1,7):f<140?ships.slice(6):f<175?[]:ships.slice(12);
    run(f<140?ships[0]:null,others,f>=183?f/40-4.5:f/9);
  }
});
