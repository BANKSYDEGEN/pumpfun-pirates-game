import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {drawOceanTile,ATLAS_INK} from '../js/mapAtlas.js';

function recorder(){
 const calls=[],stack=[];let path=[];
 const g={globalAlpha:1,lineCap:'butt',lineWidth:1,strokeStyle:'',
  save(){stack.push([this.globalAlpha,this.lineCap,this.lineWidth,this.strokeStyle])},
  restore(){[this.globalAlpha,this.lineCap,this.lineWidth,this.strokeStyle]=stack.pop()},
  beginPath(){path=[]},moveTo(...p){path.push(p)},quadraticCurveTo(...p){path.push(p)},
  setLineDash(){},stroke(){calls.push({path:[...path],alpha:this.globalAlpha,width:this.lineWidth,color:this.strokeStyle,cap:this.lineCap})}};
 return {g,calls,stack};
}
test('ocean backing is deterministic, uses original subdued colored wave ink, and wraps strokes at tile edges',()=>{
 const {g,calls,stack}=recorder(),w=820,h=800,k=.625;
 drawOceanTile(g,k,w,h);
 assert.equal(stack.length,0);assert.equal(g.globalAlpha,1);assert.equal(g.lineCap,'butt');
 assert.ok(calls.length>600&&calls.length<900,'same ~600 engraved mark density plus double strokes/wraps');
 assert.ok(calls.every(x=>x.alpha>=.055&&x.alpha<=.245&&x.color===ATLAS_INK.colored.shoal&&Math.abs(x.width-.92/k)<1e-9&&x.cap==='round'));
 assert.ok(calls.every(x=>x.path.length===3&&x.path[0].length===2&&x.path[1].length===4&&x.path[2].length===4));
 const another=recorder();drawOceanTile(another.g,k,w,h);assert.deepEqual(another.calls,calls);
 // At least one horizontal stroke wraps exactly to the opposite side.
 let wrap=false;
 for(const a of calls){
  const x=a.path[0][0];if(x>=0&&x<w)continue;
  const dx=x<0?w:-w;
  const peer=calls.find(b=>Math.abs(b.path[0][0]-x-dx)<1e-6&&Math.abs(b.path[0][1]-a.path[0][1])<1e-6&&b.alpha===a.alpha);
  if(peer){wrap=true;break;}
 }
 assert.ok(wrap);
});
test('colored extension is a single cached atlas-space background painted before land/icons; no alternate style or radar update',()=>{
 const s=readFileSync(new URL('../js/islandMap.js',import.meta.url),'utf8');
 const frame=s.slice(s.indexOf('  function frame() {'),s.indexOf('  function drawAdminChart'));
 assert.match(frame,/c\.fillRect\(0, 0, Wc, Hc\);[\s\S]*if \(!SH && th === THEMES\.colored\) drawChartOcean\(c,Wc,Hc,ox,oz,k\);\s*baseAt\(ox, oz, k\);\s*publicLayer/);
 assert.equal((s.match(/drawChartOcean\(/g)||[]).length,2,'one helper and one full-map call only');
 assert.match(s,/if\(!oceanPattern\)\{[\s\S]*oceanPattern=c\.createPattern\(tile,'repeat'\)/);
 assert.match(s,/c\.translate\(ox,oz\);c\.scale\(scale,scale\);c\.fillStyle=oceanPattern/);
});
