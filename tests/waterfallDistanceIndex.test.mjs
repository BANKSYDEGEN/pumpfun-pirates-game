import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.location=new URL('http://local/?coast=1');
const {AREA_TERRAIN}=await import('../js/island/areas/index.js');
const src=readFileSync(new URL('../js/island/foot.js',import.meta.url),'utf8');
function section(start,end){const a=src.indexOf(start),b=src.indexOf(end,a);assert.ok(a>=0&&b>a);return src.slice(a,b);}
const segD=Function(section('function segD(', '\n')+';return segD')();
const catmull=Function(section('function catmull(','const pathLen')+';return catmull')();
const {paths,distance}=Function('AREA_TERRAIN','catmull','segD',section('const WATERFALL_WALK =','const COTTAGE_FORK_PAINT')+';return {paths:WATERFALL_WALK,distance:waterfallWalkDistance}')(AREA_TERRAIN,catmull,segD);
function reference(x,z){
 if(x<-387||x>-219||z<-222||z>-51)return Infinity;
 let d=Infinity;
 for(const p of paths)for(let i=1;i<p.length;i++)d=Math.min(d,segD(x,z,...p[i-1],...p[i])[0]);
 return d;
}
test('Waterfall distance index preserves every live distance gate and exact values within the authored envelope',()=>{
 const pts=[];
 for(let z=-225;z<=-48;z+=2)for(let x=-390;x<=-216;x+=2)pts.push([x,z]);
 for(const path of paths)for(const p of path)for(const r of [0,3.65,3.77,3.8,5.5,9.7,15,16])for(let a=0;a<4;a++)pts.push([p[0]+Math.cos(a*Math.PI/2)*r,p[1]+Math.sin(a*Math.PI/2)*r]);
 for(let x=-384;x<=-224;x+=16)for(let z=-208;z<=-64;z+=16)for(const eps of [-1e-9,0,1e-9])pts.push([x+eps,z+eps]);
 pts.push([NaN,-100],[-300,NaN],[Infinity,-100],[-300,-Infinity]);
 for(const q of pts){const a=reference(...q),b=distance(...q);if(a<=16||Number.isNaN(a))assert.equal(a,b);for(const r of [3.65,3.77,3.8,5.5,9.7,15]){assert.equal(a<r,b<r);assert.equal(a<=r,b<=r);}}
});
