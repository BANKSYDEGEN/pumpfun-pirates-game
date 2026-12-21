import test from 'node:test';
import assert from 'node:assert/strict';

await import('../tools/roundabout_blender/node/reg.mjs');
const F=await import('../js/island/foot.js');
const {w2t}=await import('../js/island/coast.js');
const {onPath}=await import('../js/island/battleAreas.js');
const {CLIMB:C,FOUNTAIN, WISH_AT,RB2}=await import('../js/island/areas/hillRound.js');
const {COTTAGE_FORK_PAVING,LANE}=await import('../js/island/areas/cottages.js');
const {newBody,placeBody,stepBody,jumpBody}=await import('../js/onfoot/physics.js');
const atlas=new Proxy({},{get:()=>[0,0,1,1]});
F.buildStreet(atlas,true,[]);
F.buildInland(atlas,true,[]);
F.buildCoast(atlas,true,[],false);

function near(a,b,tolerance,where){
  assert.ok(Math.abs(a-b)<=tolerance,where+' '+a+' vs '+b);
}
function ground(x,z){
  const deck=F.areaDeckAt(x,z);
  if(deck!==null)return deck;
  const h=F.H(x,z),w=onPath(...w2t(x,z));
  return h+(F.Htri(x,z)-h)*w;
}
function clear(x,z,y){
  F.setLayer(y);
  try {assert.ok(!F.hitCollider(x,z,.45),'route blocked at '+[x,z,y]);}
  finally {F.setLayer(null);}
}

test('all sides of the fountain stay walkable and the wish and lamp prompts remain reachable',()=>{
  for(let i=0;i<360;i++)for(const r of [7.2,8.8,10.2]){
    const a=i*Math.PI/180,x=FOUNTAIN.x+r*Math.cos(a),z=FOUNTAIN.z+r*Math.sin(a);
    near(F.areaDeckAt(x,z),RB2.y,.005,'plaza floor');
    clear(x,z,RB2.y);
  }
  assert.ok(F.hitCollider(FOUNTAIN.x,FOUNTAIN.z,.45),'basin must be solid');
  const rim=F.INTERACT.find(q=>q.id==='wish_fountain');
  near(rim.x,WISH_AT.rim.x,.01,'wish x');
  near(rim.z,WISH_AT.rim.z,.01,'wish z');
  near(WISH_AT.coin.y,FOUNTAIN.waterY,.01,'wish splash');
  assert.ok(Math.hypot(WISH_AT.coin.x-FOUNTAIN.x,WISH_AT.coin.z-FOUNTAIN.z)<FOUNTAIN.basinR);
  for(const id of ['wish_fountain','route_lamp_1','cottage_well']){
    const qs=F.INTERACT.filter(q=>q.id===id);
    assert.equal(qs.length,1,id);
    const {x,z,r}=qs[0];
    assert.ok(r>0);
    // The well's interaction point itself is just inside the rim collider.
    // Sample within the usable reach of the prompt, from its outside lip.
    const dx=id==='cottage_well'?.7:0;
    assert.ok(dx<r);
    clear(x+dx,z,ground(x+dx,z));
  }
});

test('the plaza landing and all curved stair lanes meet the cottage fork',()=>{
  const deck=F.AREA_DECKS.filter(d=>d.id==='rb_climb'&&!d.off);
  assert.equal(deck.length,1);
  assert.ok(C.n>0 && C.rise<.2 && C.d>.22);
  near(deck[0].ps.at(-1),C.L,.001,'deck ends at trail');
  const [x0,z0]=C.land.c, [x1,z1]=COTTAGE_FORK_PAVING[0][0];
  near(Math.hypot(C.at(C.L)[0]-x1,C.at(C.L)[1]-z1),0,.001,'cottage fork');
  for(const off of [-1.75,-1.2,0,1.2,1.75]){
    for(let z=RB2.c[1];z>=z0;z-=.08){
      near(F.areaDeckAt(x0+off,z),C.y0,.005,'level access to landing');
      clear(x0+off,z,C.y0);
    }
    let previous=C.y0;
    const count=Math.ceil(C.L/.06);
    for(let i=0;i<=count;i++){
      const s=i*C.L/count,[x,z]=C.side(s,off),y=ground(x,z);
      clear(x,z,y);
      if(s>C.d && s<C.L-.05)near(F.areaDeckAt(x,z),C.walkO(s,off),.015,'rolled walk height');
      near(y,previous,C.rise+.04,'unexpected stair lip');
      const center=(Math.min(C.n-1,Math.floor(s/C.d))+.5)*C.d;
      assert.ok(F.Htri(x,z)<=C.walkO(center,off)+.005,'terrain above tread at '+[x,z]);
      previous=y;
    }
    const [x,z]=C.side(C.L,off);
    near(previous,F.H(x,z),.08,'foot joins graded trail');
  }
});

// Densely sampled lane from the plaza through the actual winding fork to the
// Garden cottage. Use cumulative distance so the inside turn runs at the
// same speed as the wider outside lane.
function lane(off){
  const fork=COTTAGE_FORK_PAVING[0],p=[C.side(-C.back/2,off)];
  p.unshift([p[0][0],RB2.c[1]]);
  for(let s=0;s<C.L;s+=.1)p.push(C.side(s,off));
  p.push(C.side(C.L,off));
  const verge=fork.concat([LANE.at(-2),[-389.9,-119.2]]);
  for(let i=1;i<verge.length;i++){
    const [x,z]=verge[i],a=verge[i-1],b=verge[i+1]||verge[i];
    const dx=b[0]-a[0],dz=b[1]-a[1],f=off/Math.hypot(dx,dz);
    p.push([x+f*dz,z-f*dx]);
  }
  const lengths=[0];
  for(let i=1;i<p.length;i++)lengths.push(lengths.at(-1)+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));
  function at(s){
    let i=1;
    while(i<p.length-1&&lengths[i]<s)i++;
    const u=(s-lengths[i-1])/(lengths[i]-lengths[i-1]);
    return p[i].map((v,j)=>p[i-1][j]+u*(v-p[i-1][j]));
  }
  return {at,length:lengths.at(-1),jumpAt:lengths[2]+.5*C.L};
}

test('walk, sprint and jump between the fountain and cottage lane in both directions',()=>{
  const world={ground,layer:F.setLayer};
  for(const off of [-1.2,0,1.2]){
    const {at,length,jumpAt}=lane(off);
    for(const dir of [1,-1])for(const [speed,fps,jump] of [[4,60,false],[9.6,30,false],[9.6,60,true]]){
      let s=dir===1?0:length,started=false,landed=0;
      const body=newBody();
      placeBody(body,world,...at(s));
      while(dir===1?s<length:s>0){
        if(jump&&!started&&dir*(s-jumpAt)>=0){
          assert.ok(jumpBody(body,1.1));
          started=true;
        }
        s=Math.max(0,Math.min(length,s+dir*speed/fps));
        const [x,z]=at(s);
        clear(x,z,body.y);
        const event=stepBody(body,world,x,z,1/fps,speed);
        assert.notEqual(event,'fall','fall at '+[x,z]);
        if(event==='land')landed++;
      }
      assert.equal(landed,Number(jump));
      assert.equal(body.air,false);
      near(body.y,ground(...at(s)),.01,'settled at lane endpoint');
    }
  }
});
