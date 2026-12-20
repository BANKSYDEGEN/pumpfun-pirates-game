import * as T from 'three';

// One set of packed triangle runs per named assembly. Kit still owns batching,
// editor bounds, texture IDs and the daylight/weather shader. No per-box Mesh.
const surface={lime:7,stone:3,path:10,tile:4,wood:2,leaf:6};
const cube=new T.BoxGeometry(1,1,1);
const p=new T.Vector3(), n=new T.Vector3(), axes=new T.Matrix3(), tint=new T.Color();
const euler=new T.Euler(), m=new T.Matrix4();
function place(x,y,z,ry,rx,rz){
  return m.makeRotationFromEuler(euler.set(rx,ry,rz,'YXZ')).setPosition(x,y,z);
}
export function assembly(kit,key,draw){
  const batches=new Map();
  function write(g,hex,kind,world){
    const slot=kind==='glow'?'glow':'toon';
    if(!batches.has(slot))batches.set(slot,{pos:[],normal:[],color:[],layer:[]});
    const {pos,normal,color,layer}=batches.get(slot), mat=surface[kind]||0;
    if(!g.attributes.normal)g.computeVertexNormals();
    const P=g.attributes.position,N=g.attributes.normal,I=g.index?.array;
    tint.setHex(hex);axes.getNormalMatrix(world);
    for(let j=0,l=I?.length||P.count;j<l;j++){
      const i=I?I[j]:j;
      p.fromBufferAttribute(P,i).applyMatrix4(world);
      n.fromBufferAttribute(N,i).applyNormalMatrix(axes);
      pos.push(p.x,p.y,p.z);normal.push(n.x,n.y,n.z);layer.push(mat);
      const f=slot==='glow'?1:1+Math.min(0,n.y)*.26;
      color.push(tint.r*f,tint.g*f,tint.b*f);
    }
  }
  function emitter(root){
    const out=(g,hex,kind)=>write(g,hex,kind,root);
    out.at=(x,y,z,ry=0,rx=0,rz=0)=>emitter(new T.Matrix4().multiplyMatrices(root,place(x,y,z,ry,rx,rz)));
    out.box=(w,h,d,x,y,z,hex,kind,ry=0,rx=0,rz=0)=>{
      place(x,y,z,ry,rx,rz).scale(p.set(w,h,d)).premultiply(root);
      write(cube,hex,kind,m);
    };
    return out;
  }
  draw(emitter(new T.Matrix4()));
  kit.detail('court-'+key,()=>{
    for(const [bucket,b] of batches){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(b.normal,3));
      g.setAttribute('color',new T.Float32BufferAttribute(b.color,3));
      kit.add(g,0xffffff,{bucket,keepPaint:true,mat:0,outline:false});
      g.attributes.aMat.array.set(b.layer);
    }
  });
}
