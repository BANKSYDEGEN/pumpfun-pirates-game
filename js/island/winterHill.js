import { clearGuildDoor } from './guildSites.js';
import { inMainAlley } from './coliseum.js';

// Pairs of opposing balconies along the climb. Leave the Rum Row alley
// free of mounts. The side swags span its two real corner buildings.
export const HILL_CROSSINGS=Object.freeze([-70,-81,-92,-104,-123,-134,-144,-155,-165,-176,-186,-196]);
const up=(p,h)=>[p[0],p[1]+h,p[2]];

export function winterHill({CO,ground,low}){
  const at=(lx,lz,y)=>{const [x,z]=CO.t2w(lx,lz);return [x,y,z];};
  const hooks=HILL_CROSSINGS.map((lz,i)=>{
    const y=ground(...CO.t2w(6,lz))+6.84+(i%2?.025:.22);
    return {lz,y,ends:[at(-.14,lz,y),at(12.14,lz,y)]};
  });
  return [0,4,8].map((start,part)=>{
    const [x,z]=CO.t2w(6,(hooks[start].lz+hooks[start+3].lz)*.5);
    return {id:['hill_quay','hill_market','hill_crown'][part],x,z,r:38,
      build(b){
        // Wrap the very same lamp standards placed by buildStreet. These
        // have a 30 cm solid foot. Keep the greenery inside that footprint.
        for(let z=-64-part*48;z>-112-part*48;z-=16)for(const side of [-1,1]){
          const x=6+side*6.4;
          if(clearGuildDoor(side,z)||(side>0&&inMainAlley(x,z,1)))continue;
          const y=ground(...CO.t2w(x,z));
          const centre=at(x,z,y);
          const rings=low?20:32;
          let q;
          for(let j=0;j<=rings;j++){
            const phase=j/rings*6*Math.PI, d=.15+.05*(1-j/rings);
            const p=at(x+Math.cos(phase)*d,z+Math.sin(phase)*d,y+.43+2.53*j/rings);
            if(q)b.rod(q,p,.074,j%3?0x19563e:0x28764a);
            if(j%2===0)b.bulb(p,j%6===0?0xff2142:0xffca68,.056);
            q=p;
          }
          b.bow(up(centre,3.04),[0,0,1],.36);
          const lamp=up(centre,3.75);
          b.bulb(lamp,0xffc768,.165,1.18);
          // The curb lamps stand on the 11% uphill grade.
          b.pool(at(x-side*.56,z,y+.068),1.97,.11);
        }
        for(let i=start;i<start+4;i++){
          const {lz,y,ends}=hooks[i];
          const design=['star',null,'flake',null,'star',null,'flake',null,'star',null,'flake','star'][i];
          b.string(...ends,{sag:design?1.14:1.42,spacing:.56,palette:'rainbow',flags:true,pendant:design});
          for(let side=0;side<2;side++){
            const a=ends[side],mount=at(side?14.65:-2.65,lz,y),knee=at(side?12.85:-.85,lz,y);
            b.rod(mount,a,.058,0x44291a);
            b.rod(up(mount,-.94),knee,.046,0x4e3524);
            b.rod(up(a,-.24),up(a,.19),.076,0xbd8841);
            b.bulb(up(a,.21),0xffda78,.095);
            if(i%2===0){
              b.rod(up(a,-.12),up(a,-.62),.022,0xa98649);
              b.wreath(up(a,-1.00),[0,0,1],.40);
            }else b.bow(up(a,-.12),[0,0,1],.33);
            if(i+1<hooks.length){
              const end=hooks[i+1].ends[side];
              b.string(a,end,{palette:'warm',spacing:low?.57:.45,sag:i===3?.95:.63,pine:true,icicles:true});
            }
          }
        }
      }};
  });
}
