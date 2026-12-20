// Normalized cetacean profiles for marineForms. The orca has a high, upright
// dorsal, paddle-shaped flippers and a blunt melon. The blue whale has a long
// U-shaped rostrum, shallow shoulders and a small fin far aft.
import * as T from 'three';

export const whaleForms = {
  orca: {
    skin: [0x080e17,0x16212c,0xeef5f1],
    body: [
      [-.431,.003,.006,-.005],[-.386,.015,.024,-.021],[-.324,.021,.036,-.033],
      [-.268,.029,.048,-.046],[-.211,.038,.064,-.060],[-.165,.049,.078,-.070],
      [-.105,.063,.088,-.08],[-.042,.078,.097,-.09],[.031,.087,.105,-.10],
      [.11,.096,.11,-.106],[.182,.099,.113,-.11],[.241,.096,.111,-.10],
      [.273,.093,.107,-.094],[.294,.09,.102,-.089],[.316,.086,.097,-.083],
      [.342,.081,.089,-.078],[.366,.076,.083,-.074],[.399,.068,.072,-.069],
      [.431,.062,.058,-.065],[.458,.054,.041,-.058],[.478,.043,.021,-.05],
      [.493,.025,.003,-.035],[.5,.002,-.016,-.019]],
    dorsal: [[.078,.105,-.079,.023],[.108,.079,-.071,.017],[.141,.055,-.053,.014],
      [.183,.026,-.045,.011],[.23,-.003,-.042,.008],[.264,-.021,-.043,.005],
      [.276,-.031,-.042,.003],[.278,-.038,-.04,.001]],
    flipper: [[.055,.279,.15,.023,-.046],[.101,.25,.114,.021,-.066],
      [.142,.218,.083,.02,-.085],[.167,.195,.071,.017,-.102],
      [.187,.168,.077,.013,-.115],[.20,.141,.092,.007,-.123],[.204,.118,.116,.001,-.125]],
    fluke: [[0,-.344,-.435,.015,0],[.018,-.348,-.461,.016,0],[.057,-.356,-.464,.014,.006],
      [.103,-.377,-.458,.012,.012],[.14,-.404,-.457,.008,.012],[.17,-.442,-.466,.005,.008],
      [.188,-.476,-.484,.003,.001],[.194,-.499,-.5,.001,-.006]],
    eye:[.365,-.123,.0064], blowhole:.342,
    mouth:[[.341,-.33],[.366,-.364],[.399,-.382],[.431,-.364],[.458,-.285],[.478,-.185],[.493,-.04],[.5,.033]],
  },
  blueWhale: {
    skin:[0x234456,0x517a8b,0x9cbac4],
    body:[[-.432,.003,.004,-.004],[-.391,.009,.016,-.016],[-.326,.014,.023,-.021],
      [-.269,.021,.03,-.029],[-.208,.028,.039,-.038],[-.134,.038,.05,-.051],
      [-.047,.05,.061,-.065],[.047,.061,.071,-.076],[.138,.069,.076,-.084],
      [.195,.073,.075,-.086],[.242,.074,.07,-.084],[.273,.073,.067,-.079],
      [.296,.072,.066,-.076],[.314,.071,.062,-.073],[.343,.069,.046,-.067],
      [.376,.066,.034,-.058],[.408,.062,.027,-.049],[.442,.056,.023,-.039],
      [.47,.045,.018,-.029],[.487,.032,.014,-.018],[.496,.019,.009,-.008],[.5,.002,.004,.002]],
    dorsal:[ [.026,-.161,-.278,.009],[.042,-.189,-.266,.008],[.051,-.213,-.25,.005],
      [.06,-.225,-.249,.003],[.067,-.243,-.256,.002],[.069,-.259,-.26,.001]],
    flipper:[[.043,.209,.136,.013,-.029],[.075,.187,.114,.012,-.046],
      [.102,.153,.097,.01,-.058],[.128,.116,.077,.008,-.067],[.146,.083,.058,.005,-.073],
      [.156,.057,.045,.003,-.075],[.159,.037,.036,.001,-.075]],
    fluke:[[0,-.351,-.44,.011,0],[.013,-.352,-.469,.013,.001],[.054,-.363,-.466,.012,.005],
      [.096,-.38,-.458,.01,.009],[.134,-.406,-.457,.008,.009],[.165,-.439,-.465,.006,.007],
      [.185,-.472,-.482,.003,.003],[.194,-.499,-.5,.001,-.001]],
    eye:[.286,-.11,.0042], blowhole:.296,
    mouth:[[.26,-.205],[.286,-.247],[.314,-.247],[.343,-.198],[.376,-.143],
      [.408,-.071],[.442,.012],[.47,.081],[.487,.119],[.496,.158],[.5,.18]],
  },
};

const {sin,cos,abs}=Math;
const smooth=T.MathUtils.smoothstep;
const ink=new T.Color(0x080f18), carbon=new T.Color(0x142232), white=new T.Color(0xf4f6ec);
const saddle=new T.Color(0x5d7180), slate=new T.Color(0x24465a);
const mist=new T.Color(0x6992a5), pearl=new T.Color(0xb6cad0);

export function whalePigment(kind,tone,z,x,v,part,t) {
  if(kind==='orca') {
    tone.copy(ink).lerp(carbon,.63*(1-v*v));
    if(part!=='body') {
      if(part==='fluke')tone.lerp(white,.85*smooth(-v,.07,.58)*(1-smooth(t,.53,.86)));
      return;
    }
    const bib=-.62+.32*smooth(z,.251,.41)+.26*smooth(z,.43,.51);
    const sweep=((z+.204+.08*v)/.085)**2+((v+.486)/.52)**2;
    const gray=((z+.109+.077*(1-v))/.093)**2+((v-.82)/.58)**2;
    tone.lerp(saddle,.78*(1-smooth(gray,.52,1.21))*smooth(-z,.045,.104));
    const mask=Math.max((1-smooth(v,bib-.29,bib+.08))*smooth(z,-.24,-.17),
      1-smooth(sweep,.12,.94));
    tone.lerp(white,mask);
  } else {
    const wave=sin(62*z+39*x+3*v)+cos(96*z-46*x-8*v)+sin(43*z+7*v+sin(71*x));
    tone.copy(slate).lerp(mist,.57-.34*v+.078*wave);
    tone.lerp(pearl,.18*smooth(wave,.73,2.77)*(1-smooth(z,.212,.342)));
    if(part==='body'){
      tone.lerp(pearl,.65*smooth(-v,.35,.91));
      tone.lerp(mist,.87*(1-smooth(abs(x),.001,.008))*smooth(v,.72,.97)*smooth(z,.305,.366));
    } else if(part!=='dorsal')tone.lerp(pearl,.65*smooth(-v,.04,.87));
  }
}

// Sharpen the broad ventral mask after interpolation, then draw the oval
// directly in rest space. Both follow the rig, even on the coarsest mesh.
export const orcaDetail = `
  vec3 orcaBlack=vec3(.006,.013,.021)*vPigment;
  vec3 orcaWhite=vec3(.906,.922,.845)*vPigment;
  float z=vRest.z;
  float h=vRest.y+.018*smoothstep(.39,.5,z);
  float v=h/max(.008,length(vec2(1.18*vRest.x,h)));
  float bib=-.61+.43*smoothstep(.235,.401,z)+.32*smoothstep(.425,.496,z);
  bib=mix(-1.29,bib,smoothstep(-.267,-.128,z));
  vec2 crescent=vec2((z+.204+.08*v)/.085,(v+.486)/.52);
  float blaze=min(v-bib,length(crescent)-1.);
  float fringe=clamp(fwidth(blaze)*.76,.016,.174);
  if (h<.009 && z>-.323 && diffuseColor.r>.0043) {
    diffuseColor.rgb=mix(orcaWhite,orcaBlack,smoothstep(-fringe,fringe,blaze));
  }
  vec2 spot=vec2(vRest.z-.309,vRest.y-.021);
  spot.y+=.205*spot.x;
  float contour=length(spot/vec2(.048,.0168));
  float feather=clamp(fwidth(contour)*.66,.062,.35);
  diffuseColor.rgb=mix(orcaWhite,diffuseColor.rgb,smoothstep(1.-feather,1.+feather,contour));
`;
