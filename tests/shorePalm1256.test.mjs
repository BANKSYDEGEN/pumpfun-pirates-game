import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {shorePalm} from '../js/island/shorePalm.js';
// Exact v1256 old geometry fingerprint and bounds; no fixture path dependency.
const baseline={"0:0":{"hash":"a00915b62bcf8093fb0ae935c7040446a8bb3b22d2f0aca9b3706b6a88b1b42d","tri":1526,"verts":2031,"box":[[-2.1144680976867676,-0.8500000238418579,-4.461129665374756],[6.467973709106445,12.307534217834473,4.620079517364502]]},"0:1":{"hash":"58fab06c275b44bac9028d6595d6eb53a42dd1b3794c7aebccaa4021a26f514f","tri":355,"verts":637,"box":[[-2.13333797454834,-0.8500000238418579,-4.488376140594482],[6.580860614776611,12.30859375,4.695503234863281]]},"0:2":{"hash":"4567b2f6de9a94c85aab6b274570ec94f79818d5a53020c59816db23da146061","tri":106,"verts":124,"box":[[-2.0396931171417236,-0.8500000238418579,-4.411345958709717],[6.4193644523620605,12.301298141479492,4.575880527496338]]},"1:0":{"hash":"436cbd0f9e99bb177cb83cf7378fd5d5947a4095316af4272e75f6f360df0582","tri":1526,"verts":2031,"box":[[-3.084080934524536,-0.8500000238418579,-4.474911212921143],[6.03373908996582,14.09348201751709,4.624595642089844]]},"1:1":{"hash":"c0786f38cd7a2f98111165d385f623f92d08d580191de9f4d5a987b6f6e3c7a4","tri":355,"verts":637,"box":[[-3.063108444213867,-0.8500000238418579,-4.542367458343506],[6.09437370300293,14.094388008117676,4.637402057647705]]},"1:2":{"hash":"17cdb29e60a3430d7ef1158342ccca3cd02247593c5cfc05b83f1dcf1e940d63","tri":106,"verts":124,"box":[[-3.0022165775299072,-0.8500000238418579,-4.429108619689941],[6.020745754241943,14.083394050598145,4.622768402099609]]},"2:0":{"hash":"f8eb950acea843738a294075b7b2497f3debe9d219297cd209e8814aeb8c069d","tri":1526,"verts":2031,"box":[[-1.8883615732192993,-0.8500000238418579,-4.42802619934082],[7.298110485076904,15.130558967590332,4.613210678100586]]},"2:1":{"hash":"1fdd14db0aa2b9bad9f97b949168ddac8e3502b6a25041b7318e4ea1bc87728b","tri":355,"verts":637,"box":[[-1.9384758472442627,-0.8500000238418579,-4.441068649291992],[7.352463722229004,15.130915641784668,4.677439212799072]]},"2:2":{"hash":"662771d6721a2340d7378e3453415ada1ecd07b112d9d37444678ab75f612110","tri":106,"verts":124,"box":[[-1.8425405025482178,-0.8500000238418579,-4.391276836395264],[7.164280891418457,15.119767189025879,4.519224643707275]]}};
function fingerprint(g){
 const h=createHash('sha256');
 for(const [k,v] of Object.entries(g.attributes).sort((a,b)=>a[0].localeCompare(b[0]))){
  assert.ok(v.array.every(Number.isFinite),k+' finite');
  h.update(k);h.update(Buffer.from(v.array.buffer,v.array.byteOffset,v.array.byteLength));
 }
 h.update(Buffer.from(g.index.array.buffer,g.index.array.byteOffset,g.index.array.byteLength));
 return h.digest('hex');
}
for(let v=0;v<3;v++)for(let tier=0;tier<3;tier++){
 test('palm '+v+' tier '+tier+' topology and LOD budget',()=>{
  const g=shorePalm(v,tier),p=g.attributes.position,m=g.attributes.aMat,I=g.index.array,n=p.count,b=baseline[v+':'+tier];
  const h=fingerprint(g);let zero=0,maxLeaf=0;
  for(let k=0;k<I.length;k+=3){
   const a=I[k],b0=I[k+1],c=I[k+2];
   assert.ok(a<n&&b0<n&&c<n&&a>=0&&b0>=0&&c>=0,'index range');
   assert.equal(m.getX(a),m.getX(b0),'no leaf-to-bark face');
   assert.equal(m.getX(a),m.getX(c),'no leaf-to-bark face');
   if(a===0||b0===0||c===0)zero++;
   const d=(i,j)=>Math.hypot(p.getX(i)-p.getX(j),p.getY(i)-p.getY(j),p.getZ(i)-p.getZ(j));
   const lengths=[d(a,b0),d(b0,c),d(c,a)],s=lengths.reduce((x,y)=>x+y,0)/2;
   assert.ok(s*lengths.reduce((x,y)=>x*(s-y),1)>1e-12,'nondegenerate face');
   if(m.getX(a)===1)maxLeaf=Math.max(maxLeaf,...lengths);
  }
  assert.equal(zero,2,'root vertex belongs only to two original trunk triangles');
  if(tier===0){
   assert.equal(I.length/3,1446);assert.equal(n,2427);assert.ok(I.length/3<b.tri,'bounded triangles');
   assert.ok(maxLeaf<2,'no crown-to-ground spike')
   const bb=[g.boundingBox.min.toArray(),g.boundingBox.max.toArray()];
   for(let i=0;i<2;i++)for(let axis=0;axis<3;axis++)assert.ok(Math.abs(bb[i][axis]-b.box[i][axis])<.15,'preserve crown envelope');
  }else{
   assert.equal(h,b.hash,'untouched mid/far exact geometry, normals, colors, UV and index');
   assert.equal(I.length/3,b.tri);assert.equal(n,b.verts);
  }
 });
}
