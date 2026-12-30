// Mobile-only close-up of the physical table. No change to table data or actions.
// Fit a table-local box into the unoccupied canvas, preserving the real raycast.
import * as THREE from 'three';
export const mobileTableView = () => typeof matchMedia === 'function' &&
  (matchMedia('(pointer: coarse)').matches || matchMedia('(max-width: 600px)').matches);

export function closeTableCamera(cam, canvas, group, region, hud, rotated = false) {
  const saved = {near:cam.near, zoom:cam.zoom, view:cam.view?{...cam.view}:null,
    up:cam.up.clone(), aspect:cam.aspect};
  const p=new THREE.Vector3(),target=new THREE.Vector3(),up=new THREE.Vector3(),corner=new THREE.Vector3();
  let next=0, key='', current=null, revision=0;
  function tick(now=performance.now()) {
    if (now<next && current) return;
    next=now+120;
    const r=canvas.getBoundingClientRect(), W=r.width,H=r.height;
    if(W<1||H<1)return;
    const [x0,x1,y,z0,z1]=region(), rotate=typeof rotated==='function'?rotated():rotated;
    let l=10,t=10,b=H-10,rr=W-10;
    for(const node of hud()){
      const q=node?.getBoundingClientRect();
      if(!q||q.width<1||q.height<1)continue;
      const ql=q.left-r.left,qt=q.top-r.top,qb=q.bottom-r.top;
      if(W>H&&ql>W*.46&&q.height>H*.35)rr=Math.min(rr,ql-10);
      else if(qt<H*.30)t=Math.max(t,qb+8);
      else if(qb>H*.60)b=Math.min(b,qt-8);
    }
    if(rr-l<60||b-t<60)return;
    const k=[W,H,l,t,rr,b,x0,x1,y,z0,z1,rotate,cam.fov].join(':');
    if(k===key&&current)return;
    key=k;group.updateWorldMatrix(true,false);
    const cx=(x0+x1)/2,cz=(z0+z1)/2;
    // Keep camera below ceiling and use optical magnification, not oversized props.
    const d=Math.max(1.25,Math.min(3.1,Math.max(x1-x0,z1-z0)*1.15));
    group.localToWorld(target.set(cx,y,cz));
    group.localToWorld(p.set(cx,y+d,cz+d*.10));
    up.set(rotate?1:0,0,rotate?0:-1).transformDirection(group.matrixWorld);
    cam.position.copy(p);cam.up.copy(up);cam.lookAt(target);
    cam.near=Math.max(saved.near,d-1.05);cam.zoom=1;cam.view=null;cam.aspect=W/H;
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(const x of [x0,x1])for(const z of [z0,z1]){
      corner.set(x,y,z);group.localToWorld(corner);corner.project(cam);
      minX=Math.min(minX,corner.x);maxX=Math.max(maxX,corner.x);
      minY=Math.min(minY,corner.y);maxY=Math.max(maxY,corner.y);
    }
    const scale=.94*Math.min((rr-l)/W*2/Math.max(.001,maxX-minX),(b-t)/H*2/Math.max(.001,maxY-minY));
    const sx=(rr+l)/W-1-(minX+maxX)*scale/2,sy=1-(b+t)/H-(minY+maxY)*scale/2;
    cam.zoom=scale;cam.view={enabled:true,fullWidth:W,fullHeight:H,width:W,height:H,offsetX:-sx*W/2,offsetY:sy*H/2};
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true);current=true;revision++;
  }
  return {tick,get revision(){return revision;},dispose(){cam.near=saved.near;cam.zoom=saved.zoom;cam.view=saved.view;const rect=canvas.getBoundingClientRect();cam.aspect=rect.width&&rect.height?rect.width/rect.height:saved.aspect;cam.up.copy(saved.up);cam.updateProjectionMatrix();}};
}
