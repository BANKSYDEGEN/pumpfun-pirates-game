import * as THREE from 'three';
import { armoryFillMaterial } from './weaponShopFinish.js';

// Deck positions are in the same room-local frame as the counters. The
// three upstairs brokers have their work boards set back from the rear wall.
const roster = {
  musket_shop: [
    { role:'gunsmith', at:[-2.6,.26,-3.555], cloth:'#203e55',
      gear:{ outfit:'coat', hat:'tricorn', hatColor:2, skinColor:7, hairColor:2, eyeColor:4 } },
    { role:'engraver', at:[2.6,.26,-3.555], cloth:'#e8d0a3',
      gear:{ body:1, outfit:'shirt', hat:'none', skinColor:5, hairColor:3, eyeColor:2 } },
  ],
  sword_shop: [
    { role:'swordsmith', at:[0,.26,-3.395], cloth:'#4f3432',
      gear:{ outfit:'shirt', hat:'bandana', hatColor:1, skinColor:6, hairColor:1, eyeColor:5 } },
  ],
  rent_16: [
    { role:'fight_master', at:[0,.26], cloth:'#9c352e',
      gear:{ outfit:'tshirt', hat:'none', skinColor:8, hairColor:1, eyeColor:2 } },
  ],
  rent_3: [
    { role:'importer', at:[0,.26], cloth:'#6a2826',
      gear:{ outfit:'suit', hat:'bicorne', hatColor:2, skinColor:4, hairColor:9, eyeColor:3 } },
  ],
  rent_4: [
    { role:'fence', at:[1.85,.26], cloth:'#34313b',
      gear:{ outfit:'coat', hat:'bandana', hatColor:3, skinColor:7, hairColor:2, eyeColor:6 } },
  ],
  rent_1: [
    { role:'treasure_trader', at:[0,.295,-3.22], cloth:'#205f59',
      gear:{ outfit:'suit', hat:'tricorn', hatColor:1, skinColor:5, hairColor:8, eyeColor:4 } },
  ],
  // The live aviary keeps its own bird handler in dock/pumpfun.
  pet: [
    { role:'bird_keeper', at:[-.714,.01,-3.625], cloth:'#4a7750',
      gear:{ body:1, outfit:'shirt', hat:'none', skinColor:6, hairColor:5, eyeColor:3 } },
  ],
};

export const hasGuildStaff=s=>!!s&&s.id!=='pet'&&Object.hasOwn(roster,s.id);
const mounted=new WeakMap();
const noop=()=>{};
export function mountGuildFigures(parent,s,low=false,preview=false){
  if(!parent||!s||typeof document==='undefined'||!Object.hasOwn(roster,s.id))return noop;
  if(s.id==='pet'&&!preview)return noop;
  if(mounted.has(parent))return mounted.get(parent);
  const lod=new THREE.LOD(),near=new THREE.Group();
  lod.name=s.id+'_keepers';near.name=s.id+'_keepers_near';
  lod.addLevel(near,0);
  lod.addLevel(new THREE.Group(),low?34:48);
  parent.add(lod);
  let gone=false;
  function dispose(){
    if(gone)return;
    gone=true;
    mounted.delete(parent);
    parent.removeEventListener('removed',dispose);
    lod.removeFromParent();
    for(const child of near.children)child.userData.dispose?.();
    near.clear();
  }
  dispose.setVisible=visible=>{lod.visible=visible;};
  mounted.set(parent,dispose);
  parent.addEventListener('removed',dispose);
  import('../pirates.js').then(async ({pirateFigure})=>{
    if(gone)return;
    for(const {role,at,cloth,gear} of roster[s.id]){
      const [offset,step,z=-s.d/2+1.30]=at;
      const x=offset+(s.id==='musket_shop'?s.dx:0);
      const figure=pirateFigure({
        worldLitWardrobe:true,low:true,v8Display:!low,height:1.78,female:gear.body===1,clip:'idle',
        gear:{pants:'classic_pants',boots:'boots_classic',...gear},
        gearColors:{cloth,trim:'#d6ab59'},
        onReady(p,dressed){
          p.mixer.setTime(Math.abs(x*.17+z*.53));
          Promise.resolve(dressed).then(()=>{
            if(gone)return;
            p.root.traverse(o=>{
              if(!o.isMesh)return;
              if(low)o.castShadow=o.receiveShadow=false;
              if(o.userData.v7)armoryFillMaterial(o.material,true);
            });
            figure.visible=true;
          }).catch(err=>console.warn('[guild uniform]',role,err));
        }
      });
      figure.name='guild_'+role;
      figure.position.set(x,step+s.grade*x,z);
      figure.visible=false;
      near.add(figure);
      if(low&&typeof requestAnimationFrame==='function')await new Promise(requestAnimationFrame);
      if(gone)return;
    }
  }).catch(err=>console.warn('[guild keepers]',s.id,err));
  return dispose;
}
