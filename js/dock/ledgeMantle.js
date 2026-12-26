// Airborne, deliberate second jump. Sample only the spatially indexed
// surfaces in the direction of travel. All coordinates here are Harbor
// metres except for the final lookup in the island's collider frame.
import {onTop,topY} from '../island/climbTops.js';

export function ledgeMantle({toF,at,ground,water,layer,getLayer,blocked,clearance}){
  const radius=.22;
  return function plan(x,z,y,launch,dx,dz){
    if(!at||y<launch+.10||y>launch+1.48)return null;
    const saved=getLayer(),reach=Math.min(launch+3.51,y+2.08);
    const [sx,sz]=toF(x,z);
    const [nx,nz]=toF(x+dx,z+dz);
    const ux=nx-sx,uz=nz-sz;
    let edge=null,lip=0;
    try{
      for(let i=0;i<=23;i++){
        const d=.12+i*.065,fx=sx+ux*d,fz=sz+uz*d;
        const o=at(fx,fz,reach+.24,true);
        if(!o||onTop(o,sx,sz))continue;
        const land=topY(o,fx,fz);
        if(o!==edge){edge=o;lip=land;}
        // Hands must reach the near lip. The boots finish slightly uphill.
        if(lip>reach+.035||land<launch+.46||land<y-.44||land>reach+.24||
           !onTop(o,fx,fz,-radius))continue;
        const a=x+dx*d,b=z+dz*d;
        layer(land);
        if(blocked(a,b)||water(a,b)!=null||Math.abs(ground(a,b)-land)>.045)continue;
        const apex=Math.max(y,land,lip)+.105;
        const clear=(u,h,v)=>{
          const prev=getLayer();
          try{
            layer(h);
            if(o.off||o.sup||blocked(u,v)||ground(u,v)>h+.04||!clearance(u,h,v))return false;
            // Adjacent roof tiles may slope up under a boot. A second
            // object or terrain intruding into the same space still blocks.
            for(const sign of [-1,1]){
              if(!side(u+sign*radius*dx,v+sign*radius*dz,h)||
                 !side(u-sign*radius*dz,v+sign*radius*dx,h))return false;
            }
            return true;
          }finally{layer(prev);}
        };
        function side(u,v,h){
          const g=ground(u,v);
          if(g<=h+.045)return true;
          if(!o.grade)return false;
          const [p,q]=toF(u,v);
          return onTop(o,p,q)&&Math.abs(g-topY(o,p,q))<.025&&g<=h+o.grade*radius+.045;
        }
        function segment(dy,len,fn){
          const n=Math.max(1,Math.ceil(Math.max(Math.abs(dy),len)/.09));
          for(let j=0;j<=n;j++)if(!fn(j/n))return false;
          return true;
        }
        // Sweep vertical, forward and down before committing. The walker
        // repeats the sweep against live blockers as the animation advances.
        if(!segment(apex-y,0,t=>clear(x,y+(apex-y)*t,z))||
           !segment(0,d,t=>clear(x+dx*d*t,apex,z+dz*d*t))||
           !segment(land-apex,0,t=>clear(a,apex+(land-apex)*t,b)))return null;
        return {x:a,z:b,land,top:apex,clear,
          duration:Math.min(.61,.36+.12*Math.max(0,land-y))};
      }
      return null;
    }finally{layer(saved);}
  };
}
