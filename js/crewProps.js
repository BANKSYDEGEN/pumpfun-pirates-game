import * as THREE from 'three';

// The canonical seat assembler knows the exact concatenated index ranges
// containing the captain's wheel and lookout's telescope. These are only
// hints to skip body-exclusive seats: keep the original all-three-corners
// part test and exact index order within every recorded range.
const known = new WeakMap();
export function recordCrewPropSpans(source, spans) {
  const index=source.index, part=source.attributes.aPart;
  known.delete(source);
  if(!index||!part)return;
  let last=0;
  for(const [start,end] of spans){
    if(!Number.isInteger(start)||!Number.isInteger(end)||start%3||end%3||
      start<last||end<start||end>index.count)return;
    last=end;
  }
  known.set(source,{spans,index,part,indexArray:index.array,partArray:part.array,
    indexVersion:index.version,partVersion:part.version});
}
function validSpans(source) {
  const meta=known.get(source);
  return meta&&meta.index===source.index&&meta.part===source.attributes.aPart&&
    meta.indexArray===source.index.array&&meta.partArray===meta.part.array&&
    meta.indexVersion===source.index.version&&meta.partVersion===meta.part.version ? meta.spans : null;
}
// mergeGeometries appends the lookout's index after the previous crew index.
// A foreign/cloned/edited source has no trusted spans and keeps the old scan.
export function appendCrewPropSpan(old, source, appendedCount) {
  const spans=validSpans(old);
  if(spans===null||source.index.count!==old.index.count+appendedCount)return;
  recordCrewPropSpans(source,[...spans,[old.index.count,source.index.count]]);
}
export function crewPropGeometry(source) {
  const g=new THREE.BufferGeometry();
  for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,attr);
  const parts=source.attributes.aPart, indices=source.index.array, out=[];
  const spans=validSpans(source)??[[0,indices.length]];
  for(const [start,end] of spans)for(let i=start;i<end;i+=3) {
    if(parts.getX(indices[i])>=4.5&&parts.getX(indices[i+1])>=4.5&&parts.getX(indices[i+2])>=4.5)
      out.push(indices[i],indices[i+1],indices[i+2]);
  }
  g.setIndex(new THREE.BufferAttribute(new indices.constructor(out),1));
  return g;
}
