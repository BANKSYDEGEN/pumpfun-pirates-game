import {test} from 'node:test';
import assert from 'node:assert/strict';
globalThis.location=new URL('http://localhost/?guilds=0');
const {loadHillArmoryArt}=await import('../js/island/hillStreet.js');

const model=(lot,noun,low)=>{
  const names=new Set(['door_'+noun,'sign_'+noun,'hill_'+lot+'_LOD1',...(!low?['hill_'+lot+'_LOD0']:[])]);
  const node={userData:{empty:'door_'+noun,sign:'sign_'+noun,colliders:'[["b",0,0,1,1]]'},
    getObjectByName:n=>names.has(n)?{}:null};
  return {scene:{getObjectByName:n=>n==='hill_'+lot?node:null}};
};
for(const [id,rev,lot,noun] of [['hill_sword_shop','ironhall','R3','swords'],['hill_musket_shop','armory','R2','muskets']]){
  for(const low of [false,true]) test(id+' keeps one optional replacement request on success and exact fallback on failure (Low='+low+')', async()=>{
    const calls=[], alt=id+'_'+rev+(id==='hill_musket_shop'?'_v2':'_v1'), prior=id==='hill_musket_shop'?[id+'_'+rev+'_v1']:[], valid=model(lot,noun,low), legacy={old:true};
    const https = result=>async name=>{
      calls.push(name);if(name===id)return legacy;if(result instanceof Error)throw result;return result;
    };
    assert.equal(await loadHillArmoryArt(id,low,https(valid)),valid);
    assert.deepEqual(calls.splice(0),[alt]);
    assert.equal(await loadHillArmoryArt(id,low,https(Error('404'))),legacy);
    assert.deepEqual(calls.splice(0),[alt,...prior,id]);
    assert.equal(await loadHillArmoryArt(id,low,https({scene:{getObjectByName:()=>null}})),legacy);
    assert.deepEqual(calls.splice(0),[alt,...prior,id]);
    if(prior.length){
      assert.equal(await loadHillArmoryArt(id,low,async name=>{calls.push(name);if(name===alt)throw Error('404');return valid;}),valid);
      assert.deepEqual(calls.splice(0),[alt,...prior]);
    }
    assert.equal(await loadHillArmoryArt(id,low,https(valid),true),legacy);
    assert.deepEqual(calls.splice(0),[id]);
  });
}
test('other Hill Street asset paths are unchanged',async()=>{
  const stem='hill_street', calls=[], legacy={ok:true};
  const r=await loadHillArmoryArt(stem,true,name=>{calls.push(name);return legacy;});
  assert.equal(r,legacy);assert.deepEqual(calls,[stem]);
});
