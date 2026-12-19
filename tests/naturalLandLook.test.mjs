import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const {detailTexture}=await import('../js/island/look.js');

function jumps({width:n,data},l){
 const start=l*n*n*2; let largest=0,h=0,v=0,edge=0;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const q=data[start+(y*n+x)*2], dx=Math.abs(q-data[start+(y*n+(x+1)%n)*2]),
     dy=Math.abs(q-data[start+(((y+1)%n)*n+x)*2]);
   largest=Math.max(largest,dx,dy);h+=dx;v+=dy;
   if(x===n-1)edge+=dx;
   if(y===n-1)edge+=dy;
 }
 return {largest,axis:h/v,seamRatio:edge*n/(h+v)};
}

test('natural cliff atlas has organic gradients and no heavy mortar seams on either tier',()=>{
 for(const low of [true,false]){
   const atlas=detailTexture(low);
   assert.equal(atlas.userData.bytes,low?2271915:9087659);
   for(const layer of [3,9]){
     const a=jumps(atlas.image,layer);
     assert.ok(a.largest<(low?20:11),JSON.stringify(a));
     assert.ok(a.axis>.94 && a.axis<1.06,JSON.stringify(a));
     assert.ok(a.seamRatio<1.30,JSON.stringify(a));
   }
   // Intentional dressed stone and cobblestones still have joint definition.
   const c=jumps(atlas.image,10), p=jumps(atlas.image,11);
   assert.ok(c.largest>100 && p.axis<.55);
 }
});
