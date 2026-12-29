// Headless checks use the same ship compiler and support queries as the client.
import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const T=await import('three');

const gradient={addColorStop(){}};
const context=new Proxy({}, {get:(_,name)=>{
  if(name==='createLinearGradient'||name==='createRadialGradient')return ()=>gradient;
  if(name==='getImageData')return ()=>({data:new Uint8ClampedArray(64)});
  if(name==='measureText')return ()=>({width:4});
  return ()=>{};
}});
globalThis.document={createElement:()=>({getContext:()=>context}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};
globalThis.addEventListener=()=>{};
globalThis.window=globalThis;
globalThis.fetch=async()=>{throw Error('Local geometry only');};
globalThis.Image=class{set src(v){this.onerror?.();}};

const {KIT}=await import('../js/shipKit.js');
const {compilePreview}=await import('../js/upgradeVisuals.js');
await import('../js/pvpSkins.js'); // Register the additional fleet skins.
const {getSkin}=await import('../js/skins.js');
const {deckSurfaces}=await import('../js/dock/deckWalk.js');
const {disposeShip,setShipDetail}=await import('../js/ships.js');
for(const quality of ['low','high'])test(quality+' Poseidon bowsprit, upgrade stays and cabin access on all six classes',()=>{
  KIT.ready=true;
  setShipDetail(quality==='low');
  const opts={quality,pvp:true,skin:getSkin('poseidon'),flagMap:new T.Texture()};
  for(const hull of [0,1,2,3,5,6])for(const sails of [0,6]){
    const ship=compilePreview({hull,sails,cannons:hull,range:6,armor:6},opts);
    try{
      const u=ship.userData,layout=u.layout,jib=u.jibPts;
      const {heel,end,reachFactor}=layout.trident;
      const axis=new T.Vector3(...end).sub(new T.Vector3(...heel));
      assert.ok(Math.abs(axis.length()-(reachFactor+.5)*layout.bsL)<1e-6);
      assert.ok(Math.abs(axis.normalize().y-Math.sin(.35))<1e-6);
      assert.ok(heel[2]<layout.zAt(1)&&layout.zAt(1)<end[2]);
      if(jib){
        const outer=new T.Vector3(...jib.jbB);
        if(layout.sailTop)outer.addScaledVector(new T.Vector3(...jib.dir),jib.bsL*.3);
        assert.ok(outer.distanceTo(new T.Vector3(...end))<1e-5);
      }else assert.equal(reachFactor,.5);

      const S=deckSurfaces(u),r=S.route,p=r.plan,d=r.door;
      assert.equal(!!p.opening,hull>=3);
      assert.ok(!S.layers(0,d.z).some(q=>q.stage==='passage'));
      d.closed=false;
      let y=d.y;
      for(let z=d.z+.48;z>p.z+.62;z-=.055){
        const next=S.at(0,z,y);
        assert.ok(next&&Math.abs(next.y-y)<.45,'supported through the doorway '+hull+' '+z);
        y=next.y;
      }
      assert.ok(ship.userData.rudder,'v1343 rudder preserved');
      assert.ok(ship.getObjectByName('quarters.fittings'));
    }finally{disposeShip(ship);}
  }
});

test('Poseidon mobile preview uses the new versioned 540x300 WebP without enabling phone WebGL previews',async()=>{
 const {readFileSync}=await import('node:fs');
 const src=readFileSync(new URL('../js/skinPreview.js',import.meta.url),'utf8');
 assert.match(src,/extra\?\.pvp && skin\.id==='poseidon' \? '\.\.\/assets\/ships\/thumbs\/pvp_poseidon_v1344\.webp'/);
 assert.match(src,/BAKED_ONLY = PHONE && !/);
 const img=readFileSync(new URL('../assets/ships/thumbs/pvp_poseidon_v1344.webp',import.meta.url));
 assert.equal(img.toString('ascii',0,4),'RIFF');assert.equal(img.toString('ascii',8,12),'WEBP');
 assert.equal(img.toString('ascii',12,16),'VP8X');
 assert.equal(img.readUIntLE(24,3)+1,540);assert.equal(img.readUIntLE(27,3)+1,300);
});
