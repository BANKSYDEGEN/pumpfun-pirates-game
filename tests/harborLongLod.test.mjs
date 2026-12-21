import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createTradeRow,TRADE_DETAIL_RANGE} from '../js/island/tradeRow.js';
import {TRADE_Z} from '../js/island/tradeConfig.js';
import {t2w} from '../js/island/coast.js';
import {STREET_Y} from '../js/island/plazaTown.js';
import {buildLighthouse,tickLighthouse,BEACON_BODY_RANGE} from '../js/lighthouseKit.js';
import {gfxFlags} from '../js/phoneMode.js';
const tri=g=>g.geometry.index.count/3;
const pos=(lx,lz,y=2)=>{const [x,z]=t2w(lx,lz);return new T.Vector3(x,STREET_Y+y,z);};
for(const low of [true,false]){
 test('all four shop fronts gain detail farther out without growing room or staff caps: '+(low?'Low':'High'),()=>{
  const root=new T.Group(),row=createTradeRow(root,low,STREET_Y);
  const ranges=TRADE_DETAIL_RANGE[low?'low':'high'];let t=0,maxTri=0, maxShadow=0,maxRooms=0,maxVisible=0;
  const update=(p,n=1)=>{for(let i=0;i<n;i++){row.update(p,t);t+=.075;}
   let tris=0,shadow=0;for(const h of row.halls){assert.equal(h.shell.visible,!h.room?.visible);const m=h.room?.visible?h.room.children[0]:h.shell.children[0];tris+=tri(m);if(m.castShadow)shadow+=tri(m);}
   const resident=row.halls.filter(h=>h.room||h.build).length,visible=row.halls.filter(h=>h.room?.visible).length,crew=row.halls.filter(h=>h.crew).length;
   assert(resident<=(low?2:3));assert(visible<=(low?1:2));assert(crew<=(low?1:2));
   maxTri=Math.max(maxTri,tris);maxShadow=Math.max(maxShadow,shadow);maxRooms=Math.max(maxRooms,resident);maxVisible=Math.max(maxVisible,visible);
  };
  for(const h of row.halls){
   // From the water-facing side, approach at a depth where the old tier was a facade.
   const d=low?17:30, p=pos(h.site.lx,TRADE_Z+6+d);
   update(p,50);assert.ok(h.room?.visible,'distant room '+h.site.id);
   assert.ok(!h.room.children[0].castShadow,'no new distant shadow submission');
   update(pos(h.site.lx,TRADE_Z+5),25);assert.ok(h.room?.visible);
   update(pos(500,300));t+=12;update(pos(500,300));assert(row.halls.every(h=>!h.room&&!h.build&&!h.crew));
  }
  assert(maxTri<=(low?30000:84000),'upper bound includes four shells and capped full rooms: '+maxTri);
  console.log({low,ranges,maxTri,maxShadow,maxRooms,maxVisible});
 });
 test('playable and offshore lighthouse silhouettes remain single-mesh with farther near and middle ranges '+(low?'Low':'High'),()=>{
   const old=gfxFlags.lodBias;gfxFlags.lodBias=1;
   try{const r=BEACON_BODY_RANGE[low?'low':'high'];for(const opt of [{climbable:true,height:20,style:'bands',base:'none'},{sandWalk:{entryY:-.49},height:14,style:'stone',base:'apron'},{height:19,style:'bands',base:'rock',hut:true}]){
    const g=buildLighthouse({...opt,low});g.updateMatrixWorld(true);
    const body=g.getObjectByName('lh_body'),mid=g.getObjectByName('lh_mid'),far=g.getObjectByName('lh_horizon');const range=(d)=>tickLighthouse(g,1,new T.Vector3(d,3,0));
    range(low?80:135);
    assert.equal(far.visible,false);assert.equal(mid?mid.visible:body.visible,true);assert.ok(tri(mid||body)<8500);
    assert.equal((mid||body).castShadow,false);
    range(r.far+10);assert.equal(far.visible,true);assert.ok(tri(far)<1300);
    range(10);assert.equal(body.visible,true);if(mid){assert.equal(mid.visible,false);assert.equal(far.visible,false);}
   }}finally{gfxFlags.lodBias=old;}
 });
}
