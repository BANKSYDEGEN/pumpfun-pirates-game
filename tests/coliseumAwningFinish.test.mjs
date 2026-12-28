import './helpers/threeRegister.mjs';
import {test} from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import * as C from '../js/island/coliseum.js';import {Kit} from '../js/island/kit.js';import {t2w} from '../js/island/coast.js';
const palette=hex=>new T.Color(hex).toArray().map(Math.fround);
for(const low of [false,true])test(`${low?'Low':'High'} Coliseum canopy retains its existing cells/material and complete cloth seams`,()=>{
 const kit=new Kit();C.buildArt({k:kit,low,F:[],C:{},T:t2w,H:()=>C.FOOT.y,W:(k,g,c,mat,m)=>k.add(g,c,{mat,m,outline:false}),box:(...a)=>new T.BoxGeometry(...a),cyl:(...a)=>new T.CylinderGeometry(...a),addBox(){},addCirc(){},addDeck(){}});
 const root=kit.build({toon:new T.MeshBasicMaterial()},{}),mesh=root.children.find(m=>m.userData.visualSection==='coliseum_bowl');assert.ok(mesh);const a=mesh.geometry.attributes,m=a.aMat.array,colors=[];
 for(let i=0;i<m.length;i++)if(m[i]===12)colors.push([a.color.getX(i),a.color.getY(i),a.color.getZ(i)]);
 const cols=low?5:9,rows=low?2:4,cell=cols*rows*6;assert.equal(colors.length,12*cell);
 const accepted=(low?[0xe9c99a,0xba663e]:[0x28685d,0xa3362c]).map(palette),cream=palette(0xffe4b5);
 for(let i=0;i<colors.length;i+=cell){const fabric=colors[i];assert.ok(accepted.some(c=>c.every((v,j)=>v===fabric[j])));for(let j=0;j<cell;j++){const expected=!low&&Math.floor(j/6)%cols%2?cream:fabric;assert.deepEqual(colors[i+j],expected);}}
 root.traverse(o=>o.geometry?.dispose());
});
