import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const read = path => readFileSync(new URL('../'+path,import.meta.url));
function boxes(b) {
  const out = {};
  for (let off=0;off<b.length;) {
    const len=b.readUInt32BE(off), type=b.toString('ascii',off+4,off+8);
    assert.ok(len>=8 && off+len<=b.length, type);
    assert.ok(!(type in out), 'single '+type);
    out[type]=b.subarray(off+8,off+len);
    off+=len;
  }
  return out;
}
for(const [name,w,h,level] of [['wide',1920,960,40],['compact',1280,640,31],['portrait',720,1280,31]]) {
  test('silent fast-start '+name+' preserves all 990 presentation times and seek points',()=>{
    const data=read('assets/passage/montage-hd-'+name+'.mp4');
    const file=boxes(data);
    assert.deepEqual(Object.keys(file),name==='wide'?['ftyp','moov','free','mdat']:['ftyp','moov','mdat']);
    if(name==='wide'){assert.equal(file.free.length,0);assert.ok(data.length<=11500000,'wide transport size ceiling');}
    const movie=boxes(file.moov), track=boxes(movie.trak), media=boxes(track.mdia);
    assert.equal(media.hdlr.toString('ascii',8,12),'vide');
    const scale=media.mdhd.readUInt32BE(12);
    assert.equal(media.mdhd.readUInt32BE(16)/scale,41.25);
    const tab=boxes(boxes(media.minf).stbl);
    const avc=boxes(tab.stsd.subarray(8)).avc1;
    assert.equal(avc.readUInt16BE(24),w); assert.equal(avc.readUInt16BE(26),h);
    const config=boxes(avc.subarray(78)).avcC;
    assert.equal(config[1],100);assert.equal(config[3],level);
    assert.equal(tab.stts.readUInt32BE(4),1);assert.equal(tab.stts.readUInt32BE(8),990);
    const tick=tab.stts.readUInt32BE(12);
    assert.equal(scale/tick,24);
    const start=boxes(track.edts).elst.readInt32BE(12);
    const times=[];
    for(let i=8;i<tab.ctts.length;i+=8){
      const n=tab.ctts.readUInt32BE(i), delay=tab.ctts.readUInt32BE(i+4);
      for(let j=0;j<n;j++)times.push(times.length+(delay-start)/tick);
    }
    assert.deepEqual(times.sort((a,b)=>a-b),Array.from({length:990},(_,i)=>i));
    const keys=[];
    for(let i=8;i<tab.stss.length;i+=4)keys.push(tab.stss.readUInt32BE(i));
    assert.equal(keys[0],1);keys.push(991);
    for(let i=1;i<keys.length;i++)assert.ok(keys[i]-keys[i-1]<=48);
    assert.equal(tab.stsz.readUInt32BE(8),990);
    let bytes=0;for(let i=12;i<tab.stsz.length;i+=4)bytes+=tab.stsz.readUInt32BE(i);
    assert.equal(bytes,file.mdat.length);
    assert.equal(tab.stco.readUInt32BE(8),file.mdat.byteOffset-data.byteOffset);
  });
}
test('worker pins the exact installed player',()=>{
 const hash=createHash('sha256').update(read('js/passage.js')).digest('hex');
 assert.ok(read('sw.js').toString().includes('"./js/passage.js": "'+hash+'"'));
});
