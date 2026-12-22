import {readFileSync} from 'node:fs';import {runInNewContext} from 'node:vm';import * as T from 'three';
const factory=runInNewContext(readFileSync(new URL('../../vendor/three-0.165.0/examples/jsm/libs/draco/gltf/draco_decoder.js',import.meta.url),'utf8')+'\nDracoDecoderModule');
const d=await factory({});
export const nodeDraco={preload(){},decodeDracoFile(ab,done,ids,types){
  const dec=new d.Decoder(),buf=new d.DecoderBuffer(),mesh=new d.Mesh(), values=new d.DracoFloat32Array(), face=new d.DracoInt32Array();
  try{
    buf.Init(new Int8Array(ab),ab.byteLength);const s=dec.DecodeBufferToMesh(buf,mesh);if(!s.ok())throw Error(s.error_msg());
    const g=new T.BufferGeometry(), ii=[];
    for(let i=0;i<mesh.num_faces();i++){dec.GetFaceFromMesh(mesh,i,face);ii.push(face.GetValue(0),face.GetValue(1),face.GetValue(2));}
    const typed={Float32Array,Uint16Array,Uint8Array,Uint32Array,Int8Array,Int16Array};
    for(const [name,id] of Object.entries(ids)){
      const a=dec.GetAttributeByUniqueId(mesh,id), components=a.num_components(), C=typed[types[name]]||Float32Array;
      dec.GetAttributeFloatForAllPoints(mesh,a,values);
      g.setAttribute(name,new T.BufferAttribute(C.from({length:mesh.num_points()*components},(_,i)=>values.GetValue(i)),components));
    }
    g.setIndex(ii);done(g);
  }finally{for(const v of [face,values,mesh,buf,dec])d.destroy(v);}
}};
