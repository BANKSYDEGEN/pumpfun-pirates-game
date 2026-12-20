import * as THREE from 'three';

// Upper dental arcade. X and Z locate the necks in the same local frame as
// the maxilla. Y is the worn cutting edge, ascending into the rock at the neck.
// Each row contains X, Z, yaw, half width, half depth, left Y, right Y.
const arcade=[
  [.90,10.35,.092,.868,.608,5.933,5.909],
  [2.53,10.12,.240,.702,.552,5.613,5.574],
  [3.98,9.60,.498,.746,.710,4.421,4.396],
  [5.10,8.62,.816,.648,.815,4.581,4.674],
  [5.94,7.28,.995,.688,.822,4.748,4.690],
  [7.28,5.78,1.216,.817,.825,4.914,4.829],
  [7.56,4.20,1.469,.725,.855,5.131,5.016]
];
// Section height, width, depth and labial displacement. A thin cutting edge
// swells into the incisor crown. The canine has a lower, rounded cusp.
const incisor=[
  [0,.75,.093,.363],[.033,.93,.245,.335],[.105,.992,.42,.326],
  [.267,1,.636,.27],[.53,.953,.86,.152],[.824,.882,1,.025],
  [1,.797,.958,0],[1.09,.71,.831,0],[1.36,.47,.57,-.014],[1.62,.17,.212,-.063]
];
const canine=[
  [0,.31,.235,.338],[.036,.55,.364,.339],[.116,.76,.562,.285],
  [.244,.945,.78,.162],[.474,.996,.953,.061],[.778,.921,1,.015],
  [1,.762,.928,0],[1.07,.672,.855,-.004],[1.227,.489,.586,-.024],[1.379,.18,.22,-.052]
];
const molar=[
  [0,.60,.711,.01],[.069,.862,.908,.016],[.192,.988,.977,.014],
  [.406,1,1,.01],[.715,.931,.95,0],[1,.857,.905,0],
  [1.078,.775,.816,0],[1.268,.592,.663,0],[1.411,.208,.28,-.045]
];
const square=x=>x*x;
const lobe=(x,k,w)=>Math.exp(-square((x-k)/w));
const power=(x,e)=>Math.sign(x)*Math.pow(Math.abs(x),e);
const tint=[0xd5c7ac,0xcbbca1,0xccbda4,0xc9baa0,0xc5b89e,0xb8ab92,0xbcaf97];

export function addDentition(emit,low=false){
  for(const side of [-1,1])arcade.forEach(([x,z,angle,w,d,left,right],i)=>{
    const blade=i<2,point=i===2,grinder=i>2;
    const profile=blade?incisor:point?canine:molar;
    const edge=side<0?left:right,neck=7.37+i*.022;
    const n=low?(i<3?10:8):(i===0||point?20:16);
    const sections=low?(grinder?[0,1,3,5,6,8]:[0,1,3,5,7,9]):profile.map((_,j)=>j);
    const yaw=angle+.017*Math.sin(i*5+side*2),cs=Math.cos(yaw),sn=Math.sin(yaw);
    const p=[],idx=[];
    function put(u,y,v){
      // The last molars are embedded in the outer wall, beyond the reveal.
      const X=x+w*u*cs+d*v*sn;
      p.push(side*(i>=5?Math.max(6.55,X):X),y,z-w*u*sn+d*v*cs);
    }
    function tri(a,b,c){if(side>0)idx.push(a,b,c);else idx.push(a,c,b);}
    for(let j=0;j<sections.length;j++){
      const [t,r,b,offset]=profile[sections[j]];
      const a=Math.max(0,1-t),e=Math.min(1,(blade?.61:point?.9:.703)+.2*t);
      for(let k=0;k<n;k++){
        const theta=2*Math.PI*k/n;
        const u=power(Math.sin(theta),e),v=power(Math.cos(theta),e);
        const scar=Math.sin(5*theta+side+3.9*i+t)*.011;
        // A central labial ridge is separated from the lateral lobes by
        // two shallow grooves. Posterior teeth have a corrugated chewing edge.
        const relief=blade?.048*lobe(u,0,.32)-.062*lobe(Math.abs(u),.46,.17)
          :point?.117*lobe(u,0,.407):-.077*lobe(u,0,.234);
        const longitudinal=1+scar+relief*Math.min(1,b*1.5)*Math.abs(v);
        const root=Math.max(0,Math.min(1,(t-.85)*5.4));
        const taper=1+root*.086*Math.cos((grinder?3:2)*theta+.28);
        const labial=v>=0?v*longitudinal:v+(blade?.138*lobe(t,.59,.245)*square(v):0);
        const corner=blade?.077*square(u)*(u>0?1.5:.7)+.026*lobe(Math.abs(u),.43,.169)
          :point?.097*Math.abs(u)*(u>0?1.3:.82)
          :i<5?.18*(1-square(v)):.112*(1-.64*square(v))+.089*lobe(u,0,.22);
        // A broad spall on one incisor and a broken cusp on one premolar.
        const chip=i===0&&side<0?.335*Math.max(0,(u-.46)/.54)
          :i===3&&side>0?.213*lobe(u,-.48,.28)
          :i===1&&side<0?.135*lobe(u,-.56,.25):0;
        const y=edge+Math.min(1,t)*(neck-edge)+Math.max(0,t-1)*(8.41-neck)/(profile.at(-1)[0]-1)
          +square(a)*(corner+chip+scar*1.62)+.047*u*a*Math.sin(i*1.65+side)
          +.059*lobe(t,1,.18)*(square(v)-.5);
        put((r*u*taper+(point?-.148:.035*side)*a*a)*(1+scar),
          y,b*labial*taper+offset);
        if(j){
          const h=(j-1)*n+k,q=(j-1)*n+(k+1)%n;
          tri(h,q,h+n);tri(q,q+n,h+n);
        }
      }
    }
    const base=p.length/3;
    put(point?-.148:.035*side,edge+(grinder?.247:.002),profile[0][3]);
    put(0,8.51,profile.at(-1)[3]);
    const top=(sections.length-1)*n;
    for(let k=0;k<n;k++){
      const q=(k+1)%n;
      tri(base,q,k);tri(base+1,top+k,top+q);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setIndex(idx);g.computeVertexNormals();
    emit(g,tint[i],'tooth');
  });
}
