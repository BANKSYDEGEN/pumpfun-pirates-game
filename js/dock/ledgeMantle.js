// Airborne, deliberate second jump. Sample only the spatially indexed
// surfaces in the direction of travel. All coordinates here are Harbor
// metres except for the final lookup in the island's collider frame.
import {onTop,topY} from '../island/climbTops.js';

export function ledgeMantle({toF,at,ground,water,layer,getLayer,blocked,clearance}){
  const radius=.22;
  return function plan(x,z,y,launch,dx,dz,mode){
    const vault=mode==='vault';
    if(!at||(!vault&&y<launch+.10)||(vault&&y>launch+1.48))return null;
    // Hand reach is relative to actual airborne feet. A normal 1.43m
    // jump still reaches at most 3.51m; a real boosted admin jump can
    // grip the higher roof it actually approached, never a remote top.
    const saved=getLayer(),reach=y+2.08;
    const [sx,sz]=toF(x,z);
    const [nx,nz]=toF(x+dx,z+dz);
    const ux=nx-sx,uz=nz-sz;
    let edge=null,lip=0,lipX=x,lipZ=z;
    try{
      for(let i=0;i<=23;i++){
        const d=.12+i*.065,fx=sx+ux*d,fz=sz+uz*d;
        const o=at(fx,fz,reach+.24,true);
        if(!o||o.vaultOnly&&!vault||onTop(o,sx,sz))continue;
        const land=topY(o,fx,fz);
        if(vault && (o.grade||land-y>1.42||land-y<.26))return null;
        if(o!==edge){edge=o;lip=land;lipX=x+dx*d;lipZ=z+dz*d;}
        // Hands must reach the near lip. The boots finish slightly uphill.
        if(lip>reach+.035||land<launch+(vault?.26:.46)||land<y-.44||land>reach+.24||
           !onTop(o,fx,fz,vault?-.038:-radius))continue;
        let a=x+dx*d,b=z+dz*d;
        layer(land);
        if(!vault&&(blocked(a,b)||water(a,b)!=null||Math.abs(ground(a,b)-land)>.045))continue;
        let finish=land,len=d;
        if(vault){
          if(d>1.05)return null;
          for(;len<2.85;len+=.07){
            if(!onTop(o,sx+ux*len,sz+uz*len,.53))break;
          }
          if(len>=2.85)return null;
          a=x+dx*len;b=z+dz*len;
          layer(y);finish=ground(a,b);
          if(!Number.isFinite(finish)||Math.abs(finish-y)>.32||water(a,b)!=null||blocked(a,b))return null;
        }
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
           !segment(0,len,t=>clear(x+dx*len*t,apex,z+dz*len*t))||
           !segment(finish-apex,0,t=>clear(a,apex+(finish-apex)*t,b)))return null;
        if(vault)return {x:a,z:b,land:finish,top:apex,clear,vault:true,duration:.23+.045*len};
        // Real ledge grip: native arms cannot reach from the ordinary
        // extended mantle probe. Find a closer physically clear body hold.
        // This never affects normal mantle or vault trajectories.
        const hangAnchor=()=>{
          const h=lip-.90;
          for(const distance of [.50,.52,.54]){
            const xx=lipX-dx*distance,zz=lipZ-dz*distance;
            if(h<y-.30||!clear(xx,h,zz))continue;
            if(!segment(h-y,Math.hypot(xx-x,zz-z),t=>clear(x+(xx-x)*t,y+(h-y)*t,z+(zz-z)*t)))continue;
            return {x:xx,y:h,z:zz};
          }
          return null;
        };
        return {x:a,z:b,land,top:apex,clear,edge:o,lip,lipX,lipZ,origin:{x,z,y},dx,dz,hangAnchor,
          shift(step,holdY=y){
            const q=plan(x-dz*step,z+dx*step,Math.min(holdY,launch+1.48),launch,dx,dz);
            return q?.edge===o&&Math.abs(q.land-land)<.13?q:null;
          },
          duration:Math.min(.61,.36+.12*Math.max(0,land-y))};
      }
      return null;
    }finally{layer(saved);}
  };
}

export function edgeActions(grab,toF,at,floor){
  return {
    vault(x,z,y,dx,dz){
      const [u,v]=toF(x+dx*.82,z+dz*.82);
      const [a,b]=toF(x+dx*.58,z+dz*.58);
      if(!at(u,v,y+1.42,true)&&!at(a,b,y+1.42,true))return null;
      return grab(x,z,y,y,dx,dz,'vault');
    },
    lower(x,z,y,dx,dz){
      const o=at(...toF(x,z),y+.04,true);
      if(!o||o.vaultOnly)return null;
      for(let i=0;i<8;i++){
        const d=.58+i*.08,u=x+d*dx,v=z+d*dz;
        const h=y-1.52;
        if(floor(u,v,h)>h-.04)continue;
        const q=grab(u,v,h,h-.26,-dx,-dz);
        if(q?.edge===o&&Math.hypot(q.x-x,q.z-z)<.43&&Math.abs(q.land-y)<.29&&q.hangAnchor())return q;
      }
      return null;
    },
  };
}
