import * as T from 'three';
import { assembly } from './cottageBatch.js';
import { local } from './cottageWalks.js';
import { addEntry,addWindow } from './cottageJoinery.js';
import { addBorder,addPlanter } from './cottagePlanting.js';

const pi=Math.PI, signs=[-1,1], cool=0x392c26, iron=0x383434;
const wood=0x68432f, trim=0xffedcc, ashlar=0xb9b2a6, coping=0xe0d1b3;
const paints=[0x225779,0x47654d,0x15615e,0x8e3930];
const flowers=[0xf04458,0xffbf38,0xf27342,0xe44576];
const lime=[0xffe9c1,0xf3d6a4,0xcce0d8,0xffd5ac];
const boards=[0x755039,0x815238,0x72412b,0x8b654b];
const roof=[0xc8552e,0xb8472a,0xd2693a,0xa94428];
const fired=[0x97432d,0xb3593c,0x94422b,0xd1744c,0xa95034];
const plane=(e,w,h,x,y,z,color,kind)=>e(new T.PlaneGeometry(w,h).translate(x,y,z),color,kind);
function poly(e,v,c,type){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();e(g,c,type);
}
// Model both ends right up to the soffit. Rotate the whole truss 90 degrees
// for the green house. Winding stays outward at both ends.
function truss(e,w,d,top,pitch,tint,tier,finish){
  const run=d*.5+.74, len=run/Math.cos(pitch), rise=run*Math.tan(pitch), width=w+1.07;
  const far=tier==='far',near=tier==='near',peak=top+rise;
  for(const s of signs){
    const end=e.at(s*w/2,top,0,s*pi/2), a=d/2, b=rise-a*Math.tan(pitch);
    poly(end,[-a,0,0, a,0,0, a,b,0, -a,0,0,a,b,0,0,rise,0, -a,0,0,0,rise,0,-a,b,0],finish,'lime');
    // Keep the main body of the roof exactly the same in all tiers.
    // Close the vertical strip between the wall head and the pitched soffit.
    plane(e.at(0,top,s*d/2,s===1?0:pi),w,b,0,b/2,0,finish,'lime');
    const side=e.at(0,peak-rise/2,run*s/2,s<0?pi:0,pitch);
    side.box(width,.21,len,0,0,0,roof[tint],'tile');
    if(far)continue;
    const eve=len/2;
    side.box(width+.05,.23,.134,0,-.074,eve,cool,'wood');
    side.box(width+.07,.056,.132,0,-.116,eve+.017,coping,'paint');
    for(const x of signs)side.box(.125,.23,len+.075,x*(width*.5-.032),-.035,-.004,wood,'wood');
    const teeth=Math.round(w/(near?.72:1.65));
    for(let i=0;i<=teeth;i++)side.box(.128,.17,.91,w*(i/teeth-.5),-.18,eve-.51,i%2?wood:cool,'wood');
    if(near){
      // Real barrel profiles catch the light across the pan tiles. Small
      // overlaps run down the pitch, with narrow shadows at the course ends.
      const count=Math.round(width/.338),step=(width-.16)/count;
      for(let i=0;i<=count;i++){
        const x=step*(i-count*.5);
        const barrel=new T.CylinderGeometry(.084,.095,len+.07,3,1,true,0,Math.PI);
        barrel.rotateY(-pi/2).rotateX(-pi/2).translate(x,.108,0);
        side(barrel,fired[(i*i+3*i+tint+(s+1))%5],'tile');
      }
      const rows=Math.round(len/.52);
      for(let j=0;j<rows;j++){
        const z=eve-(j+.04)*len/rows;
        // Narrow crosswise course line is flush on the tile crowns; no hidden solid box faces.
        side(new T.PlaneGeometry(width-.08,.072).rotateX(-pi/2).translate(0,.182,z),fired[(j+2*tint)%5],'tile');
      }
    }
    end.box(d+.16,.21,.16,0,-.025,0,wood,'wood');
    for(const t of signs){
      end.box(a/Math.cos(pitch)+.12,.16,.17,t*a*.5,(rise+b)*.5-.194,.012,wood,'wood',0,0,-t*pitch);
      if(near)end.box(.127,b+Math.tan(pitch)*a*.46,.12,t*a*.54,(b+Math.tan(pitch)*a*.46)*.5,.02,wood,'wood');
    }
    if(rise>1.65){
      end(new T.CircleGeometry(.466,16).translate(0,rise*.43,.032),0x362b27,'glass');
      end(new T.TorusGeometry(.46,.078,near?5:3,near?18:10).translate(0,rise*.43,.078),trim,'lime');
      for(let i=near?-2:-1;i<=(near?2:1);i++)end.box(2*Math.sqrt(.395**2-(i*.14)**2),.065,.08,0,rise*.43+i*.14,.084,paints[tint],'paint',0,.36);
    }
  }
  e(new T.CylinderGeometry(.21,.21,width+.12,6).rotateZ(pi*.5).translate(0,peak+.04,0),roof[(tint+1)%4],'tile');
  if(near)for(let i=0;i<width/.64;i++)e(new T.CylinderGeometry(.229,.224,.064,6).rotateZ(pi*.5).translate(-width/2+i*.64,peak+.04,0),fired[i%5],'tile');
  const cx=(tint===1?-.29:.27)*w;
  const chimney=e.at(cx,peak, -d*.19);
  chimney.box(.96,3,.87,0,-.52,0,ashlar,'stone');
  chimney.box(1.21,.25,1.12,0,.97,0,0x84796b,'stone');
  if(!far){
    for(const t of [-.05,.64,1.108])chimney.box(1.05,.082,.98,0,t,0,coping,'stone');
    for(const x of [-.25,.25]){
      chimney(new T.CylinderGeometry(.152,.188,.51,8).translate(x,1.36,0),0x995239,'tile');
      chimney(new T.CylinderGeometry(.19,.19,.09,8).translate(x,1.616,0),0xb55a38,'tile');
      chimney(new T.CircleGeometry(.13,8).rotateX(-pi/2).translate(x,1.665,0),cool,'metal');
    }
  }
}
function post(e,x,z,h,base,paint=wood){
  const m=e.at(x,base,z);
  m.box(.155,h-base,.155,0,(h-base)/2,0,paint,'wood');
  m.box(.31,.63,.31,0,.172,0,ashlar,'stone');
  for(const [y,size] of [[.49,.35],[.602,.22],[h-base-.18,.25],[h-base-.073,.33]])m.box(size,.103,size,0,y,0,coping,'stone');
}
function balcony(e,w,h,base,tier,paint){
  e.box(w+.16,.19,1.77,0,h, .81,boards[0],'wood');
  e.box(w+.25,.094,.165,0,h-.084,1.682,trim,'lime');
  if(tier==='far')return;
  for(const y of [.25,1.03,1.105])e.box(w,.074,.112,0,h+y,1.57,y>1.07?wood:paint,'paint');
  for(const i of [-1,-.365,.365,1]){
    const x=i*(w/2-.16);
    post(e,x,1.48,h,base(x,1.48),trim);
    e.box(.16,1.11,.155,x,h+.63,1.56,trim,'paint');
    e.box(.23,.107,.23,x,h+1.22,1.56,wood,'wood');
    for(const sign of signs)if(Math.abs(i)<1||sign*i<0)e.box(.12,1.06,.12,x+.39*sign,h-.457,1.48,wood,'wood',0,0,-sign*.84);
  }
  const count=tier==='near'?28:15;
  for(let j=1;j<count;j++){
    const x=(j/count-.5)*(w-.32);
    e.box(.056,.79,.066,x,h+.636,1.57,paint,'paint');
    if(tier==='near')e.box(.13,.13,.076,x,h+.662,1.57,trim,'paint',0,0,.785);
  }
  for(const s of signs){
    const r=e.at((w/2-.155)*s,h,0);
    for(const y of [.24,1.06])r.box(.11,.096,1.5,0,y,.78,paint,'paint');
    for(let j=1;j<7;j++)r.box(.063,.8,.06,0,.651,.214*j,paint,'paint');
  }
}
function veranda(e,c,tier,ground){
  const large=c.kind==='gabled', w=large?5.28:c.kind==='garden'?4.2:3.8;
  const d=large?2.61:2.02,h=c.kind==='garden'?3.28:3.62;
  const roofdeck=e.at(0,h+.204,d*.45,0,.185);
  roofdeck.box(w,.163,d+.24,0,0,0,fired[c.tint],'tile');
  if(tier==='far'){
    // Keep the posts and header silhouette when the detailed veranda swaps
    // out. The plain spans share the existing house batch and floor survey.
    const z=d-.235, beamBottom=h-.245;
    const soffit=h+.204-(z-d*.45)*Math.tan(.185)-.0815/Math.cos(.185);
    const beamTop=soffit+.045;
    e.box(w-.14,beamTop-beamBottom,.158,0,(beamTop+beamBottom)/2,z,wood,'wood');
    for(const s of signs){
      const x=(w/2-.295)*s, base=ground(x,z), postBottom=base+.28, postTop=h-.19;
      e.box(.155,postTop-postBottom,.155,x,(postBottom+postTop)/2,z,wood,'wood');
      // Bury the plinth through the coarse terrain tier as well.
      e.box(.30,1.00,.30,x,base-.16,z,ashlar,'stone');
    }
    return;
  }
  roofdeck.box(w+.025,.147,.13,0,-.087,d*.5+.13,cool,'wood');
  for(let x=-w/2+.11;x<w*.5;x+=.242){
    roofdeck.box(.114,.075,d+.276,x,.105,0,0xba5e3b,'tile');
  }
  e.box(w-.14,.15,.158,0,h-.167,d-.235,wood,'wood');
  for(const s of signs){
    const x=(w/2-.295)*s;
    post(e,x,d-.235,h-.2,ground(x,d-.235));
    e.box(.148,.78,.13,x-s*.265,h-.484,d-.235,wood,'wood',0,0,s*.77);
    e.box(.128,.92,.13,x,h-.491,d-.55,wood,'wood',0,-.78);
  }
}
// Pair of projecting glazed bays, each with its own gable and bargeboards.
function dormers(e,w,d,top,style,tier){
  for(const s of signs){
    const bay=e.at(s*w*.224,top+.959,d/2-.07);
    bay.box(2.22,1.91,3.54,0,.25,-1.48,0xffedcb,'lime');
    poly(bay,[-1.12,1.2,.29,1.12,1.2,.29,0,1.982,.29],0xf4e4c4,'lime');
    for(const r of signs)bay.box(1.62,.158,3.96,r*.65,1.556,-1.4,0x9c4328,'tile',0,0,-r*.57);
    if(tier==='far')continue;
    for(const r of signs){
      bay.box(1.68,.143,.175,r*.65,1.522,.583,wood,'wood',0,0,-r*.57);
      bay.box(.103,1.91,.098,r*1.03,.25,.35,wood,'wood');
    }
    bay.box(2.23,.115,.19,0,1.126,.36,wood,'wood');
    bay.box(1.55,1.41,.18,0,.353,.35,style.paint,'paint');
    for(const r of signs)bay.box(.57,1.09,.024,r*.317,.354,.45,0x573e2c,'glass');
    for(let j=-1;j<=1;j++)bay.box(1.27,.035,.038,0,.344+.294*j,.472,trim,'wood');
  }
}
export function houseFrame(c,shape,H){
  const {w,d}=shape;
  const surface=(x,z)=>H(...local(c,x,z));
  const bottom=Math.max(...[-1,0,1].map(x=>surface(x,d/2+.10)))+.126;
  return {w,d,bottom,surface,top:bottom+.55+shape.ground+shape.loft};
}
export function* buildHouse(k,c,shape,H,tier){
  const {w,d,bottom,surface,top}=houseFrame(c,shape,H);
  const i=c.tint, far=tier==='far', near=tier==='near', fz=d/2;
  const style={wood,trim,paint:paints[i],brass:0xd49d48,flower:flowers[i]};
  const front=(x,z)=>surface(x,z+fz)-bottom;
  const y=top-bottom;
  const endFloor=Math.min(bottom,...signs.flatMap(a=>signs.map(b=>surface(a*w/2,b*d/2))))-.85-bottom;
  const floor=(e)=>e.at(c.x,bottom,c.z,c.ry);
  const make=(name,fn)=>assembly(k,c.id+'-'+name,e=>fn(floor(e)));
  make('masonry',e=>{
    e.box(w,y-.5,d,0,(y+.5)/2,0,lime[i],'lime');
    e.box(w+.135,.62-endFloor,d+.135,0,(.62+endFloor)/2,0,ashlar,'stone');
    e.box(w+.236,.131,d+.236,0,.66,0,coping,'stone');
    if(far)return;
    for(const side of signs)for(const back of signs){
      const courses=near?Math.floor(y/.59):1;
      for(let j=0;j<courses;j++){
        const h=(y-.68)/courses,t=j%2===0?.49:.325;
        e.box(t,h-.014,.81-t,side*(w/2-t/2+.097),.68+h*(j+.5),back*(d/2-(.81-t)/2+.097),[0xd6c6a9,0xebddc4,0xe3d3ba][(j+i)%3],'stone');
      }
    }
    for(const [l,h,b,cl] of [[y-.15,.205,.21,wood],[y-.316,.076,.14,trim]])e.box(w+b,h,d+b,0,l,0,cl,'wood');
    if(i!==3){
      e.box(w+.185,.215,d+.185,0,3.781,0,i===1?wood:coping,'stone');
      e.box(w+.262,.077,d+.262,0,3.645,0,wood,'wood');
    }
    if(i===1)for(const x of [-3.94,-.12,3.94])e.box(.164,2.76,.134,x,5.186,fz+.056,wood,'wood');
  });
  if(!far)yield;
  make('roof',e=>{
    if(i===2)truss(e.at(0,0,0,-pi*.5),d,w,y,.649,i,tier,lime[i]);
    else truss(e,w,d,y,[.532,.71,0,.576][i],i,tier,lime[i]);
    if(i===1)dormers(e,w,d,y,style,tier);
  });
  if(!far)yield;
  make('gallery',e=>{
    const f=e.at(0,0,fz);
    if(i===0)balcony(f,w,3.77,front,tier,style.paint);
    else veranda(f,c,tier,front);
    if(far){
      plane(f,1.82,2.72,0,1.49,.16,style.paint,'paint');
      for(const s of signs)for(const h of i===3?[1.96]:[1.96,5.36])plane(f,1.67,1.66,s*w*.303,h,.109,style.paint,'paint');
      return;
    }
    addEntry(f,tier,style);
    const a=i===3?2.388:i===1?2.655:w*.322;
    for(const s of signs)addWindow(f.at(s*a,1.951,0),tier,style,i!==3);
    if(i!==3){
      for(const n of [-1,0,1]){
        if(i===1&&n===0)continue;
        addWindow(f.at(n*(i===1?1.902:2.712),i===1?4.998:5.411,0),'low',style,i!==0&&i!==1);
      }
    }
  });
  if(far)return;
  yield;
  // Rear garden and both approaches get real windows as well.
  make('returns',e=>{
    for(const s of [-1,0,1]){
      const face=e.at(s*w*.5,0,s?0:-fz,s?s*pi*.5:pi);
      const span=(s?d:w)*.227;
      const rise=Math.max(0,surface(s*w*.5,s?0:-fz)-bottom);
      for(const side of signs){
        const h=Math.min(2.539,1.934+rise*.87);
        if(i===1 && surface(s*w*.5-(s?0:side*span),s?-s*side*span:-fz)-bottom>1.23){
          const light=face.at(side*span,3.014,0);
          light.box(1.546,.96,.105,0,0,0,style.paint,'paint');
          for(const f of signs)plane(light,.54,.67,f*.308,0,.061,0x384541,'glass');
          light.box(1.685,.08,.239,0,-.485,.064,coping,'stone');
        }else if(near||!s)addWindow(face.at(side*span,h,0),'low',style,false);
        else plane(face,1.23,1.65,side*span,h,.121,style.paint,'paint');
        if(i!==3){
          if(near)addWindow(face.at(side*span,5.357,0),'low',style,false);
          else plane(face,1.23,1.65,side*span,5.357,.121,style.paint,'paint');
        }
      }
    }
  });
  yield;
  make('stoop',e=>{
    for(const s of signs){
      // Each jamb sits on the local contour. No platforms over the walking surface.
      const u=s*(i===2?3.38:i===3?2.78:3.2),v=i===0?1.96:1.29;
      addPlanter(e.at(u,front(u,v),fz+v),tier,style,i*2+s+5);
      const x=s*(w*.5-.46),z=fz-.76;
      const a=e.at(x,surface(x,z)-bottom,z,s*pi/2);
      if(near)addBorder(a.at(0,.02,.774),tier,style,i*4+7+s);
    }
    const dz=.334,base=front(0,dz);
    e.box(2.154,.093-base,.532,0,(base-.095)/2,fz+dz,0xa19683,'stone');
  });
}
