import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildChartDesk,chartDeskLayout} from '../js/chartDesk.js';
import {cabinSurface,finishPiece} from '../js/quartersFinish.js';

const hulls=[[2.091,3.582],[2.363,3.96],[2.635,4.337],[2.892,4.584],[3.212,5.075],[3.532,5.641],[3.881,6.001]];
test('north and east face the reader on all seven actual cabin desk layouts, with no stretching',()=>{
 for(const [half,length] of hulls)for(const lite of [false,true]){
  const {depth,span}=chartDeskLayout(half,length);let sheet;
  buildChartDesk({lite,box(){},add(k,g){if(k==='map')sheet=g;else g.dispose();}},{half,length});
  assert.ok(sheet);
  const {position,uv}=sheet.attributes; const D=depth-.23,W=Math.min(1.16,span-.85);
  for(let i=0;i<position.count;i++){
   assert.ok(Math.abs(position.getX(i)-(0.5-uv.getY(i))*D)<1e-6,'north is further from reader');
   assert.ok(Math.abs(position.getZ(i)-(0.5-uv.getX(i))*W)<1e-6,'east is right of reader');
  }
  const a=650/525,aspect=W/D,fw=Math.min(1,a/aspect),fh=Math.min(1,aspect/a);
  assert.ok(Math.abs(W*fw/(D*fh)-a)<1e-10,'one physical scale on both axes');
  finishPiece(sheet,'map',[half,length,2.3]);
  for(let i=0;i<uv.count;i++)assert.equal(Math.floor(uv.getX(i)/2),4);
  sheet.dispose();
 }
});
test('both cabin quality shaders bind the single shared real chart and no fictional atlas',()=>{
 let requests=0,painted=0,image;
 globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},drawImage(){painted++;}})})};
 globalThis.location=new URL('http://localhost/');
 globalThis.Image=class {set src(s){requests++;image=this;assert.match(s,/cabin-island-chart\.webp\?v=1241$/);}};
 const textures=[];
 for(const low of [false,true]){
  const m=cabinSurface(false,low);
  const s={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>\n#include <opaque_fragment>'};
  m.onBeforeCompile(s);
  assert.ok(s.uniforms.qIslandChart.value.isTexture);
  assert.equal(s.uniforms.qChart,undefined);
  assert.match(s.fragmentShader,/chartAspect=650\.\/525\./);
  textures.push(s.uniforms.qIslandChart.value);
 }
 assert.equal(requests,1);assert.equal(textures[0],textures[1]);
 const canvas=textures[0].image,version=textures[0].version;
 assert.equal(canvas.width,650);assert.equal(canvas.height,525);
 image.onload();
 assert.equal(painted,1);assert.equal(textures[0].image,canvas);
 assert.equal(textures[0].version,version+1);
 assert.equal(canvas.width,650);assert.equal(canvas.height,525);
});
