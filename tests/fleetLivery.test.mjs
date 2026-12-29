import test from 'node:test';
import assert from 'node:assert/strict';
import { paintColours, trimCanvas, dressPlanks, plateColor, plateMap, fitCourse } from '../js/fleetLivery.js';
import { FLEET_CLASSES } from '../js/fleetClasses.js';
import { squarePlan } from '../js/sailPlan.js';

const looks='classic,parchment,blood,midnight,navy,degen,seagreen,coral,storm,admiral,kraken,ghost,golden,flaming,diamond,commodore,opal,celestial,sunking,leviathan,poseidon'.split(',');

// Record paths on the actual canvas interface, including both emblem sizes.
function trace(id,flag) {
  const ops=[],skull={width:792,height:798},w=512,h=flag?340:400;
  let depth=0;
  const record=(name,...args)=>{
    if(name==='save')depth++;
    if(name==='restore')assert.ok(--depth>=0);
    for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a));
    ops.push([name,...args]);
    if(name==='createLinearGradient')return {addColorStop:(t,c)=>record('stop',t,c)};
  };
  const g=new Proxy({},{
    get:(_,k)=>(...args)=>record(k,...args),
    set:(_,k,v)=>{record(k,v);return true;}
  });
  if(!['classic','commodore'].includes(id)){
    paintColours(g,id,{bg:'#8290b2'},skull,flag,w,h);
    const stamps=ops.filter(o=>o[0]==='drawImage');
    assert.equal(stamps.length,1,id);
    assert.equal(stamps[0][1],skull);
  }
  const tex={image:{getContext:()=>g,width:512,height:512}};
  trimCanvas(tex,id);
  dressPlanks(tex,id,true);
  dressPlanks(tex,id,false);
  assert.equal(depth,0,id);
  return JSON.stringify(ops);
}

test('each livery has repeatable folds, trim, seams and registered colours',()=>{
  assert.equal(looks.length,21);
  for(const flag of [false,true]){
    const unique=new Set();
    for(const id of looks){
      const first=trace(id,flag);
      assert.equal(trace(id,flag),first);
      assert.ok(Number.isInteger(plateColor(id)));
      unique.add(first);
    }
    assert.equal(unique.size,looks.length);
  }
  const borrowed={image:{}};
  assert.equal(plateMap(borrowed,'other'),borrowed);
  assert.equal(plateColor('other'),undefined);
});

test('each fleet rig has positive cloth dimensions with stock sail trim',()=>{
  assert.deepEqual(FLEET_CLASSES.map(row=>row.rank),[0,1,2,3,5,6]);
  for(const f of FLEET_CLASSES){
    for(const [i,[,factor]] of f.masts.entries()){
      const rows=squarePlan({height:14*.98*factor,beam:5.6,factor,aft:i===2,trim:{w:f.yard,h:f.cloth,top:f.top}});
      for(const row of rows.slice(0,f.rows))assert.ok(row.width>0 && row.height>0);
    }
  }
});

test('fitted crests stay centred, symmetric and monotone from Sloop to Man-o’-War',()=>{
  for(const [w,h] of [[4.32,3.43],[6.53,4.56],[9.39,5.63],[12.15,6.76],[17.09,8.29],[20.45,9.29],[6,1]]){
    const x=Array.from({length:101},(_,i)=>i/100);
    fitCourse({attributes:{uv:{count:x.length,getX:i=>x[i],setX:(i,u)=>{x[i]=u;}}}},w,h);
    assert.equal(x[0],0);assert.equal(x[50],.5);assert.equal(x[100],1);
    for(let n=1;n<x.length;n++){
      assert.ok(x[n]>x[n-1]);
      assert.ok(Math.abs(x[n]+x[100-n]-1)<1e-6);
    }
  }
});

test('all 33 phone preview entries use versioned, baked 540x300 images',async()=>{
  const {readFileSync}=await import('node:fs');
  const {BAKED_SKINS}=await import('../assets/ships/thumbs/manifest.js');
  const src=readFileSync(new URL('../js/skinPreview.js',import.meta.url),'utf8');
  assert.ok(src.includes('${skin.id}_v1345.webp'));
  assert.match(src,/BAKED_ONLY = PHONE && !/);
  assert.equal(BAKED_SKINS.pvp.length+BAKED_SKINS.solo.length,33);
  for(const [mode,ids] of Object.entries(BAKED_SKINS))for(const id of ids){
    const b=readFileSync(new URL('../assets/ships/thumbs/'+mode+'_'+id+'_v1345.webp',import.meta.url));
    assert.equal(b.toString('ascii',0,4),'RIFF');
    assert.equal(b.toString('ascii',8,16),'WEBPVP8X');
    assert.equal(b.readUIntLE(24,3)+1,540);
    assert.equal(b.readUIntLE(27,3)+1,300);
  }
});
