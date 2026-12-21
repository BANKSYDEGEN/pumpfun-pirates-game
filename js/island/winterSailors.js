// Two snow pirates on the seaward side of the fir. Decorations share the
// district batch and have no physics, interaction radius or animation loop.
import { HARBOR_HOLIDAY_SITE } from './harborHolidayTree.js';

const tau=2*Math.PI, snow=0xf1faff, frost=0xb4d3eb, coal=0x151925;
const gold=0xffc45a, red=0xcf1530, navy=0x182439, pine=0x037369;

export function winterSailors({CO,FM,ground,low}) {
  const {lx,lz}=HARBOR_HOLIDAY_SITE;
  const [x,z]=CO.t2w(lx,lz+3.44);
  return {id:'winter-sailors',x,z,r:3,detailOnly:true,build(b){
    // The shore height mesh is lower than the walkable plaza slab.
    const deck=FM?.PV?.STREET_Y ?? (CO.QUAY?.y ?? 2.6)+.13;
    const terrain=ground?.(x,z) ?? FM?.H?.(x,z);
    const y=Number.isFinite(terrain)?Math.max(deck,terrain):deck;
    const n=low?9:14;
    function pirate(captain,u,v,scale,turn) {
      const s=Math.sin(turn),c=Math.cos(turn);
      function at(a,h,d){
        const [px,pz]=CO.t2w(lx+u+scale*(c*a+s*d),lz+v+scale*(c*d-s*a));
        return [px,y+h*scale,pz];
      }
      const rod=(a,d,r,col,r1=r,sides=low?4:5)=>b.rod(at(...a),at(...d),r*scale,col,r1*scale,sides);
      // Join circular sections with a cool underside and a warm, softly
      // modelled sunward side. A zero-radius section ends in a single tip.
      function skin(rings,col,count=n) {
        const row=([a,h,d,w,depth=w,bend=0])=>Array.from({length:count},(_,i)=>{
          const t=tau*i/count,roll=bend*Math.cos(3*t);
          return at(a+Math.sin(t)*(w+roll),h-roll*.84,d+Math.cos(t)*(depth+roll));
        });
        let p=row(rings[0]);
        for(let k=1;k<rings.length;k++){
          const q=row(rings[k]);
          for(let i=0;i<count;i++){
            const j=(i+1)%count, shade=.58+.46*k/(rings.length-1)+.135*Math.cos(tau*(i+.5)/count+.6);
            if(rings[k-1][3])b.triangle(p[i],p[j],q[i],col,shade);
            if(rings[k][3])b.triangle(q[i],p[j],q[j],col,shade);
          }
          p=q;
        }
      }
      function ball(a,h,d,w,ry,rz,col,count=n,steps=low?5:7) {
        const rings=[];
        for(let j=0;j<=steps;j++){
          const f=Math.PI*j/steps, radius=j===0||j===steps?0:Math.sin(f);
          rings.push([a,h-ry*Math.cos(f),d,w*radius,rz*radius]);
        }
        skin(rings,col,count);
      }
      const pebble=(a,h,d,r,col=coal)=>ball(a,h,d,r,r,.81*r,col,low?5:7,low?2:3);
      // Rolled snow, a flattened contact shadow and a low drift.
      skin([[0,.004,0,.72,.56],[0,.048,0,.60,.5],[0,.139,0,.43,.38]],frost);
      ball(0,.43,0,.516,.478,.496,snow);
      ball(0,1,0,.407,.406,.392,snow);
      ball(0,1.59,0,.356,.335,.352,snow);
      for(const h of [.85,1.02,1.17])pebble(0,h,.39*Math.sqrt(1-((h-1)/.406)**2),.043);
      for(const side of [-1,1]){
        const outside=side===(captain?-1:1);
        const elbow=[side*.535,1.075,.03],palm=[side*(outside?.794:.649),outside?1.37:1.182,.145];
        const twig=(a,h,d)=>[palm[0]+side*a,palm[1]+h,palm[2]+d];
        rod([side*.26,1,.01],elbow,.041,0x613922,.031);
        rod(elbow,palm,.034,0x653922,.023);
        rod(palm,twig(.13,.115,0),.024,0x673b23,.009);
        rod(palm,twig(-.027,.145,.044),.021,0x583621,.009);
        if(!low)rod(palm,twig(.158,.009,.05),.018,0x684628,.008);
        if(captain&&outside){
          // A tiny hanging ship lantern in the raised fork.
          const tip=twig(.126,.11,0), drop=h=>[tip[0],tip[1]-h,tip[2]];
          rod(tip,drop(.16),.012,gold);
          rod(drop(.16),drop(.21),.025,navy,.092,6);
          rod(drop(.21),drop(.354),.067,0xffbd56,.067,6);
          rod(drop(.354),drop(.40),.092,navy,.018,6);
          b.bulb(at(...drop(.28)),0xffbe4d,.091);
        }
      }
      // A folded wool scarf, two stripes and short fringes.
      const wool=captain?red:pine,side=captain?-1:1;
      skin([[0,1.202,0,.262],[0,1.25,0,.335],[0,1.356,0,.32],[0,1.384,0,.249]],wool);
      const tail=t=>[side*(.157+.125*t),1.315-.48*t,.285+.061*Math.sin(t*Math.PI)];
      for(const [a,d,col] of [[0,.56,wool],[.56,.66,gold],[.66,.76,wool],[.76,.86,gold],[.86,1,wool]])
        rod(tail(a),tail(d),.08,col,.08,6);
      for(const k of [-1,0,1]){
        const [a,h,d]=tail(1);rod([a+k*.042,h,d],[a+.018+k*.05,h-.091,d],.019,wool,.012);
      }
      for(const k of [-1,1]) {
        if(k===-1&&captain)continue;
        pebble(.133*k,1.65,.316,.041);
        if(!low)pebble(.133*k-.011,1.664,.347,.01,snow);
      }
      rod([0,1.586,.308],[.014,1.57,.475],.064,0xff8b29,.038,7);
      rod([.014,1.57,.475],[.032,1.583,.609],.039,0xf47723,.004,7);
      for(let i=-2;i<=2;i++)pebble(i*.057,1.456+i*i*.012,.319-i*i*.002,.018);
      if(captain){
        // Patch follows the head back to the brim. Tricorn corners flare
        // outwards while the intervening brim curls up towards the crown.
        for(let j=0;j<6;j++){
          const strap=i=>{const t=-1.36+i*.38;return [.359*Math.sin(t),1.663+.068*Math.sin(t),.357*Math.cos(t)];};
          rod(strap(j),strap(j+1),.022,coal);
        }
        ball(-.133,1.644,.321,.098,.095,.044,coal,8,4);
        skin([[0,1.755,0,.282],[0,1.839,0,.341],[0,2.115,0,.25],[0,2.145,0,0]],navy);
        const a=[0,1.95,0,.454,.454,.122],d=[0,1.996,0,.457,.457,.122],m=low?15:24;
        skin([[0,1.776,0,.25],a],navy,m);
        skin([a,d],gold,m);skin([d,[0,1.85,0,.265]],navy,m);
        // Little ivory skull on the brass-edged front.
        ball(0,1.974,.327,.073,.065,.055,snow,7,3);
        for(const k of [-1,1])pebble(k*.026,1.985,.374,.014);
        rod([0,1.904,.34],[0,1.951,.34],.04,snow,.044,6);
      }else{
        skin([[0,1.796,0,.331],[0,1.987,0,.30],[.103,2.156,0,.194],[.294,2.167,0,.104],[.468,1.963,.028,0]],red);
        ball(0,1.797,0,.36,.107,.36,snow,n,4);
        ball(.456,1.95,.03,.117,.124,.117,snow,low?7:10,4);
      }
    }
    pirate(true,-.77,3.45,1.04,.215);
    pirate(false,.59,3.48,.819,-.214);
  }};
}
