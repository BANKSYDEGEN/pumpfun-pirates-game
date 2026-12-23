import * as T from 'three';

// One small dynamic mesh only in sight of the centerpiece. Wings fold in 3D
// about the body. Stable phase offsets keep the flock independent of frame rate.
export function createMotion(theme,low){
  const petal=theme==='valentine',bat=theme==='halloween';
  if(!petal&&!bat&&theme!=='easter')return null;
  const n=petal?(low?20:42):bat?(low?4:8):(low?9:17);
  const outline=petal?[[0,-.8],[.9,.2],[.66,.84],[.12,.92],[-.51,.55],[-.47,-.38]]:
    bat?[[0,-.58],[.39,-.22],[.63,-.36],[.73,.05],[1,.48],[.55,.43],[0,.17]]:
        [[0,-.52],[.62,-.64],[.75,-.13],[.48,.09],[1,.46],[.88,.88],[.44,.78],[0,.18]];
  const sides=petal?[1]:[-1,1], count=n*outline.length*3*sides.length;
  const pos=new T.BufferAttribute(new Float32Array(3*count),3).setUsage(T.DynamicDrawUsage);
  const col=new T.BufferAttribute(new Float32Array(3*count),3);
  const colors=(petal?[0xff4470,0xffbbb9,0xffd8e2]:bat?[0x6a398b,0x512277,0x35234b]:
    [0xffae50,0xff78ce,0x5beeff,0xfffdad]).map(h=>new T.Color(h));
  for(let i=0;i<count;i++){
    const color=colors[Math.floor(i*n/count)%colors.length],edge=i%3!==0;
    const f=edge?(bat?.37:.77):1.22;
    col.setXYZ(i,color.r*f,color.g*f,color.b*f);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',pos);geo.setAttribute('color',col);
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,4,0),7);
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,toneMapped:false});
  const mesh=new T.Mesh(geo,mat);mesh.name=theme+(bat?'_bats':petal?'_petals':'_butterflies');
  const {sin,cos}=Math;
  function update(t,camera){
    mesh.visible=camera.x**2+camera.z**2<(low?43:78)**2;
    if(!mesh.visible)return;
    let k=0;
    for(let i=0;i<n;i++){
      const a=i*2.39996+t*((bat?1.02:petal?.56:.64)+.14*sin(i*71.53));
      const life=(t*.146+i*.618034)%1;
      const r=(bat?3.75:petal?2.38:2.68)+.59*sin(a*1.64+i);
      const x=r*cos(a),z=r*sin(a);
      const y=petal?6.6-life*6.49:bat?4.95+1.37*sin(a*2.28+i):3.06+1.71*cos(a*2.04+3*i);
      const flap=.19+.85*sin(t*(bat?14:24)+i*7.3),yaw=petal?t*2.4+i:a;
      const width=(petal?.094*Math.min(1,life*9,(1-life)*10):bat?.389:.18)*(1+.21*sin(i*38));
      const U=width*cos(yaw),V=width*sin(yaw);
      for(const side of sides)for(let j=0;j<outline.length;j++){
        pos.setXYZ(k++,x,y,z);
        for(let corner=0;corner<2;corner++){
          const [u,v]=outline[(j+corner)%outline.length];
          const out=u*side*(petal?1:cos(flap)),ahead=petal?.31*u*u:v;
          pos.setXYZ(k++,x+U*out-V*ahead,y+width*(petal?v:u*sin(flap)+.22*v),z+V*out+U*ahead);
        }
      }
    }
    pos.needsUpdate=true;
  }
  return {mesh,update,dispose:()=>mat.dispose()};
}
