// Botanical detail around Compass Court. Each branching point is shared by
// its stalk and its blade. UVs follow the actual leaf from the sheath (v=0)
// to the tip (v=1), even around folds, tears and twisted tips.
const {sin,cos,PI,pow,abs}=Math, circle=2*PI, golden=2.39996323;
const rainforest=[0x417a39,0x377440,0x558935,0x357440,0x537e31,0x447b3a];
const fern=[0x4c8538,0x609634,0x417a31,0x508b3c,0x6b9e3c,0x46833c];
const russet=[0x63332f,0x7d3243,0x963649,0x743d44,0x724237,0x782646];
const lime=[0x7e9a35,0x75a031,0x749732,0x7a993e,0x88a63b,0x63862c];
const flame=[0xb9361e,0xd74313,0xe95012,0xfa6a11,0xf89518,0xffbc27];
const pink=[0xa8223d,0xb91c47,0xd23256,0xeb4961,0xf77774,0xff9a84];
const tint=(c,b)=>Math.min(255,(c>>16)*b)<<16 | Math.min(255,((c>>8)&255)*b)<<8 | Math.min(255,(c&255)*b);
const sample=(a,i)=>a[Math.floor(i*a.length)];

// Dimensions are local multiples of the clump height. Plant seeds and the
// independent blade seeds keep silhouette and colour stable between LODs.
export function addPlant(g,type,x,y,z,height,seed,low=false) {
  if(!(height>0))return;
  let state=Math.imul(Math.floor(seed*65537),0x9e3779b1)^0x1725ed31;
  const rnd=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
  const phase=rnd()*circle;
  const root=[x,y,z], h=height;
  const pt=(b,a,d,t,w=0,u=.5,v=0)=>[
    b[0]+h*(sin(a)*d+cos(a)*w), b[1]+h*t,
    b[2]+h*(cos(a)*d-sin(a)*w),u,v
  ];
  const uv=(b,u,v)=>[b[0],b[1],b[2],u,v];

  // Short tapered stalks with a shaded side. The narrow petioles use a
  // single ribbon at distance. Bases extend into the soil or parent stem.
  function stem(base,tip,a,r0,r1,c,n=3){
    if(n===1){
      g.quad(pt(base,a,0,0,-r0,0),pt(tip,a,0,0,-r1,0,1),
             pt(tip,a,0,0,r1,1,1),pt(base,a,0,0,r0,1),c,'wood');
      return;
    }
    const edge=(b,j,r,v)=>pt(b,a+circle*j/n,r,0,0,j/n,v);
    for(let j=0;j<n;j++)g.quad(edge(base,j,r0,0),edge(tip,j,r1,1),edge(tip,j+1,r1,1),
      edge(base,j+1,r0,0),tint(c,.93+.07*cos(circle*j/n)),'wood');
  }

  // A parabola controls the droop. The second dimension of each section
  // rolls about the tangent so that vertical leaves also have a real fold.
  function blade(base,a,reach,lift,arch,w,c,id,n,tears=false,kind='leaf'){
    const bend=.079*sin(id*72.6+phase), roll=.72*sin(id*26.9+phase);
    const skew=.193*cos(id*19.81+phase);
    function section(t,s,split=0){
      const u=(s+1)*.5, f=t+split*.018;
      const width=w*pow(Math.max(0,sin(PI*f)),tears?.49:.73)*(1.1-.2*f);
      const tilt=skew+roll*f*f;
      const d=reach*(.67+f*.66), dy=lift+4*arch*(1-2*f);
      const norm=1/Math.hypot(d,dy);
      const crease=width*(s*sin(tilt)+.236*abs(s)-split*.27);
      return pt(base,a,reach*f*(.67+.33*f)-dy*norm*crease,
        lift*f+4*arch*f*(1-f)+d*norm*crease,
        bend*reach*f*f+s*cos(tilt)*width,u,f);
    }
    const tip=section(1,0);
    let m=uv(base,.5,0),l,r;
    for(let j=1;j<=n;j++){
      const t=j/n, k=j===n?tip:section(t,0);
      const L=j===n?tip:section(t,-1), R=j===n?tip:section(t,1);
      const light=tint(c,.78+.245*t), other=tint(light,.937);
      if(low){
        if(j===1)g.tri(m,L,R,light,kind);
        else if(j===n)g.tri(l,tip,r,light,kind);
        else g.quad(l,L,R,r,light,kind);
      } else {
        if(j===1){
          g.tri(m,L,k,light,kind);g.tri(m,k,R,other,kind);
        }else if(j===n){
          g.tri(l,k,m,light,kind);g.tri(m,k,r,other,kind);
        }else{
          g.quad(l,L,k,m,light,kind);g.quad(m,k,R,r,other,kind);
        }
      }
      // Staggered splits leave a small wedge between neighbouring sections.
      // They stop at the midrib so every fragment stays attached.
      const rip=tears&&j>1&&j<n&&sin(51.23*j+id)>-.15;
      l=rip&&cos(j*16.1+id)<0?section(t,-1,1):L;
      r=rip&&cos(j*16.1+id)>=0?section(t,1,1):R;
      m=k;
    }
  }

  function inflorescence(base,a,length,w,colors,slots){
    const top=pt(base,a,.012,length);
    stem(base,top,a,w*.236,w*.086,colors[1],low?1:3);
    for(let j=0;j<slots;j++){
      const t=j/slots, u=a+j*golden, p=pt(base,a,.012*t,length*t);
      const size=w*(1.04-.76*t*t), rise=length*(.315-.21*t);
      const l=pt(p,u,.48*size,rise*.39,-size*.6,0,.42);
      const r=pt(p,u,.48*size,rise*.39,size*.6,1,.42);
      const v=pt(p,u,size,rise,0,.5,1);
      const c=sample(colors,t);
      if(low)g.quad(p,l,v,r,c,'bloom');
      else {
        const mid=pt(p,u,size*.84,rise*.47,0,.5,.46);
        g.tri(p,l,mid,tint(c,.84),'bloom'); g.tri(p,mid,r,tint(c,.75),'bloom');
        g.tri(l,v,mid,c,'bloom');g.tri(mid,v,r,tint(c,.93),'bloom');
      }
    }
  }

  if(type==='banana'){
    const foot=pt(root,phase,0,-.082),crown=pt(root,phase,.059,.491);
    stem(foot,crown,phase,.049,.021,0x849149,low?4:7);
    // The oldest leaves hang low, with curled torn margins. At the heart
    // a pale new spear is still unfurling.
    for(let j=0;j<11;j++){
      const t=j/10,a=phase+j*golden+(rnd()-.5)*.25;
      const reach=.495-.35*t*t+.056*rnd(), rise=-.192+.542*t;
      const c=sample(j===10?lime:rainforest,rnd());
      if(low&&(j===2||j===6||j===9))continue;
      const start=pt(root,phase,.045+.014*t,.35+.141*t);
      const tip=pt(start,a,.143-.09*t,.079+.084*t);
      stem(start,tip,a,.011,.006,0x728c41,low?1:3);
      blade(tip,a,reach,rise,.123-.082*t,.097-.043*t*t,c,j,low?4:8,j<8);
    }
  }else if(type==='fern'){
    // Each pinna branches from an exact vertex on the arched rachis.
    for(let j=0;j<7;j++){
      const t=j/6,a=phase+j*golden+(rnd()-.5)*.17;
      const reach=.72-.45*t+.11*rnd(), lift=.15+.78*t, arch=.27-.18*t;
      const c=sample(fern,rnd());
      if(low&&(j===1||j===4))continue;
      const count=low?4:8;
      const pos=(v,w=0,u=.5)=>pt(root,a,v*reach,v*lift+4*v*(1-v)*arch-.036*(1-v),
        w+.052*sin(PI*v+j)*v,u,v);
      let l=pos(0,-.009,0),r=pos(0,.009,1);
      for(let i=1;i<=count;i++){
        const v=i/count,w=.009-.006*v;
        const L=pos(v,-w,0),R=pos(v,w,1);
        g.quad(l,L,R,r,tint(c,1.07),'palm');l=L;r=R;
        if(i===count||(!low&&i===1))continue;
        for(const side of [-1,1]){
          const b=uv(side<0?l:r,.5,0);
          const len=(.149+.091*sin(v*PI))*(1.38-v)*(.91+.089*sin(j+side*54.2+i));
          const d=a+side*(1.24-.59*v);
          const tilt=(lift+4*arch*(1-2*v))*.48;
          const tip=pt(b,d,len,len*(tilt-.095),0,.5,1);
          const sh=tint(c,.86+.16*v+.035*side);
          if(low){
            g.tri(b,pt(b,d,len*.64,len*(tilt*.37-.14),side*len*.73,0,.42),tip,sh,'palm');
          }else{
            const bend=len*(.47*tilt+.09);
            const edge=(sign)=>pt(b,d,len*.45,bend-.026*sign*side,sign*len*.316,(sign+1)*.5,.45);
            g.quad(b,edge(-1),tip,edge(1),sh,'palm');
          }
        }
      }
    }
  }else if(type==='grass'){
    for(let j=0;j<10;j++){
      const a=phase+j*golden, len=.53+.5*rnd(),reach=.045+.333*rnd();
      const c=sample(rnd()<.32?lime:fern,rnd());
      const p=pt(root,a,.103*rnd(),-.073), steps=low?2:3;
      if(low&&j%3===1)continue;
      const twist=sin(47.36*j+phase);
      const at=(q,d)=>pt(p,a,reach*q*q,len*q+.29*q*(1-q),(.031-.022*q)*d+twist*.138*q*q,(1+d)/2,q);
      let L=at(0,-1),R=at(0,1);
      for(let i=1;i<steps;i++){
        const l=at(i/steps,-1),r=at(i/steps,1);
        g.quad(L,l,r,R,tint(c,.68+.32*i/steps),'palm');L=l;R=r;
      }
      g.tri(L,at(1,0),R,c,'palm');
    }
  }else if(type==='ginger'){
    const colors=rnd()<.58?flame:pink;
    for(let j=0;j<2;j++){
      const a=phase+j*PI, rise=j?.536:.791, lean=j?.132:.082;
      const p=pt(root,a,lean,rise);
      stem(pt(root,a,0,-.054),p,a,.018,.011,0x507939,low?1:3);
      for(let i=0;i<7;i++){
        const t=.17+.117*i, c=sample(rainforest,rnd());
        if(low&&(i===1||i===4))continue;
        const b=pt(root,a,lean*t,t*(rise+.054)-.054);
        const d=a+PI*(i%2)+.46*sin(i*3.93+j);
        blade(b,d,.41-.213*t,.184*t-.047,.084,.067-.028*t,c,i,low?3:4);
      }
      if(!low||!j)inflorescence(p,a,j?.142:.205,j?.056:.069,colors,low?7:11);
    }
  }else if(type==='bromeliad'||type==='ti'){
    const ti=type==='ti',red=ti&&rnd()<.32, family=red?russet:rainforest;
    const count=ti?14:16;
    const stemHeight=ti?.287:.087;
    const start=pt(root,phase,0,-.05);
    stem(start,pt(root,phase,.013,stemHeight),phase,.023,.017,0x70633a,low?3:4);
    for(let j=0;j<count;j++){
      const t=j/(count-1),a=phase+j*golden+(rnd()-.5)*.32;
      const c=sample(t>.77&&!red?lime:family,rnd());
      const reach=(ti?.422:.649)*(1-.75*t)+.063*rnd();
      if(low&&j%3===1)continue;
      const lift=(ti?-.07+.76*t:.083+.522*t);
      const b=pt(start,phase,.013*t,stemHeight*t+.03);
      blade(b,a,reach,lift,(ti?.212:.23)*(1-.65*t),ti?.085:.082,c,j,low?3:ti?5:4);
    }
    if(!ti){
      const spike=pt(root,phase,.013,.614);
      stem(pt(root,phase,.013,stemHeight),spike,phase,.018,.016,0x789438,low?1:3);
      inflorescence(spike,phase,.351,.152,rnd()<.5?flame:pink,low?8:13);
    }
  }
}
