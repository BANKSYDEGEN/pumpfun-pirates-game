// Authored maker palette and enamel medallions. One small mip chain per
// visible livery, shared across hull sizes and cabin previews. The weather deck
// gets a coordinated material pigment without another shader or texture.
import * as THREE from 'three';

// laid deck, mahogany/painted panels, upholstery, bullion, silks, dark enamel
const stains = {
  classic:   'b08254 673a24 8b3526 e9bb66 367570 311d19',
  parchment: 'cda470 884826 b2512c fbd680 f2ce95 4b2517',
  blood:     '864638 501b1d b21e32 f4bb58 ec5543 340f1b',
  midnight:  '625458 252537 322e57 c4d5e7 819fc6 141628',
  navy:      '9b6743 152d4e 972b32 f4c367 e44b3a 0a213e',
  degen:     '715636 123928 188454 ddca70 60f99d 0a261d',
  seagreen:  '96744b 135951 16726c cce4ac 77d9bf 073838',
  coral:     'bd7851 813744 c34954 f8d094 f68d83 552031',
  storm:     '776358 233854 284677 d8edff 80bcfc 18263e',
  admiral:   'c09260 213659 283b63 f8c260 e5dfcb 152345',
  kraken:    '795144 402041 6d3480 e4b4ee b779d8 240f32',
  ghost:     '617272 183541 27635f a9eed1 69cda7 102431',
  golden:    'a1602c 672b15 a02927 ffd472 f4ac4b 471807',
  flaming:   '733a2a 412020 9f2a18 ffc663 fa5822 2d1013',
  diamond:   '887a83 343466 53538b cafeff 8cede9 20244c',
  commodore: '866340 173d34 236153 f3cf7a 7fb892 0e2926',
  opal:      'bc947a 594679 82618a f6daa4 91e1db 3c335c',
  celestial: '73565a 352354 433c80 f8d972 bf94f9 1e153b',
  sunking:   'b87531 692e1c bf3824 fff0a4 e79135 5d210e',
  leviathan: '635042 163749 0a635d a8e5c3 4bc6b9 0a2437',
  poseidon:  '967053 143659 145796 f8cb68 57d5ea 0a2149'
};
const swatches=new Map(), seals=new Map();
for(const [id,list] of Object.entries(stains)){
  const [deck,wood,cloth,trim,accent,ink]=list.split(' ').map(hex=>'#'+hex);
  swatches.set(id,{deck,wood,cloth,trim,accent,ink});
}
export const joinery = id => swatches.get(id);

// Exterior stains over the shared weathered oak. The cabin palette supplies
// the character of the stain, but exposed timber must still read as wood in
// daylight and at dusk. Each color is a bounded sRGB multiplier; standard
// hulls, enemies and custom paint retain their existing neutral deck.
export const WEATHER_DECK_TINTS=Object.freeze({
 classic:0xffffff, parchment:0xfff4dc, blood:0xdaa9a0, midnight:0xaaaab8,
 navy:0xe2cbb9, degen:0xc6c9a4, seagreen:0xd5e6d4, coral:0xffdbca,
 storm:0xc6d4e8, admiral:0xf5e4bd, kraken:0xc2afca, ghost:0xa2cbd1,
 golden:0xffd18d, flaming:0xc59b88, diamond:0xd8e1fa, commodore:0xcec5aa,
 opal:0xf0dbee, celestial:0xc3b5df, sunking:0xffbc86, leviathan:0xb1c4c7,
 poseidon:0xc8daf0
});
export function weatherDeckTint(scheme){
 if(scheme==='commodore')return WEATHER_DECK_TINTS.commodore;
 if(typeof scheme!=='string'||!scheme.startsWith('skin_'))return WEATHER_DECK_TINTS.classic;
 const id=scheme.slice(5).replace(/_moonlit$/,'');
 return Object.hasOwn(WEATHER_DECK_TINTS,id)?WEATHER_DECK_TINTS[id]:WEATHER_DECK_TINTS.classic;
}


// Draw at design scale, with a neutral gutter for the coarsest mips.
// No reliance on text, installed fonts, external images or SVG downloads.
export function shipSeal(id) {
  if(!swatches.has(id)) id='classic';
  if(seals.has(id))return seals.get(id);
  const {ink,trim,cloth,accent}=joinery(id);
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=256;
  const g=canvas.getContext('2d');
  const tau=Math.PI*2;
  g.translate(128,128); g.lineJoin='round';g.lineCap='round';
  function circle(x,y,r,c,b=0){
    g.beginPath();g.arc(x,y,r,0,tau);
    if(b){g.lineWidth=b;g.strokeStyle=c;g.stroke();}else{g.fillStyle=c;g.fill();}
  }
  function mark(d,c=trim,w=0) {
    if(typeof Path2D==='undefined')return;
    const p=new Path2D(d);
    if(w){g.lineWidth=w;g.strokeStyle=c;g.stroke(p);}
    else {g.fillStyle=c;g.fill(p);}
  }
  function repeat(n,fn){g.save();for(let i=0;i<n;i++){fn(i);g.rotate(tau/n);}g.restore();}
  const mirror=fn=>{g.save();fn();g.scale(-1,1);fn();g.restore();};
  const star=(x,y,r,c=trim)=>{g.save();g.translate(x,y);g.scale(r,r);
    mark('M0 -1 L.24 -.24 1 0 .24 .24 0 1 -.24 .24 -1 0 -.24 -.24Z',c);g.restore();};
  g.fillStyle=ink;g.fillRect(-128,-128,256,256);
  circle(0,0,120,trim,5);circle(0,0,109,cloth,11);circle(0,0,101,trim,3);
  circle(0,0,83,cloth);circle(0,0,81,trim,3);circle(0,0,75,ink);
  repeat(48,i=>{if(i%6===0)star(0,-109,10);else circle(0,-109,2.4,trim);
    mark('M0 -97 L3 -87 -3 -87Z',i%2?accent:trim);});
  switch(id) {
    case 'classic':
      circle(0,-45,11,trim,7);mark('M0 -34V49 M-26 -24H26 M-46 9Q0 79 46 9',trim,9);
      mirror(()=>mark('M54 -3L30 10 50 26Z'));break;
    case 'parchment':
      repeat(8,i=>{const d=i%2?47:68;mark('M0 -'+d+' L13 0H-13Z',i%2?accent:trim);mark('M0 -'+d+' V0H11Z',cloth);});
      circle(0,0,11,trim);circle(0,0,6,ink);break;
    case 'blood':
      mirror(()=>{mark('M-49 49L22 -30Q44 -52 43 -62Q62 -41 29 -19L-44 54Z');mark('M-56 21L-22 55',accent,8);});circle(0,0,12,trim);break;
    case 'midnight':
      mark('M19 -56A57 57 0 1 0 55 22A49 49 0 0 1 19 -56Z');star(23,-20,23,accent);star(-4,-6,9);break;
    case 'navy':
      circle(0,0,43,trim,8);repeat(8,()=>{mark('M0 -61V-8',trim,6);circle(0,-59,5,trim);});circle(0,0,18,trim);circle(0,0,11,accent);break;
    case 'degen':
      mark('M-38 5V50 M0 -22V44 M38 -54V9',trim,5);
      mark('M-51 13H-25V40H-51Z M-13 -11H13V31H-13Z M25 -42H51V-1H25Z',accent);
      mark('M-48 -20L3 -54 -4 -33 -12 -43Z');break;
    case 'seagreen':
      mark('M-63 18Q-28 21 -10 -15Q13 -66 55 -22Q18 -37 14 8Q8 53 -63 18Z',accent);
      mark('M-43 38Q-8 53 14 25Q40 -8 61 10 M-55 -4Q-31 -5 -24 -26',trim,6);break;
    case 'coral':
      mirror(()=>mark('M0 57Q-2 12 25 -1Q40 -6 41 -38 M12 15Q51 13 56 -6 M28 -3Q15 -28 24 -44',accent,8));
      mark('M0 33Q-9 -5 3 -57',trim,7);circle(0,-56,6,trim);break;
    case 'storm':
      mark('M5 -59H45L9 -12H46L-24 65L-7 9H-43Z');break;
    case 'admiral':
      repeat(5,()=>mark('M0 -66L25 -4 0 13 -25 -4Z'));circle(0,0,15,cloth);circle(0,0,9,accent);break;
    case 'kraken':
      circle(0,-22,29,accent);
      mirror(()=>{circle(12,-16,5,ink);mark('M6 2Q7 67 41 47Q53 37 36 31 M16 -2C63 40 69 -39 42 -19',accent,8);});break;
    case 'ghost':
      circle(0,-12,41,trim);mirror(()=>{circle(18,-9,11,ink);mark('M10 14L25 14V47L10 53Z');});mark('M-6 22H6V57H-6Z');mark('M0 0L7 14H-7Z',ink);break;
    case 'golden':
      circle(0,0,51,trim,6);circle(0,0,41,accent,3);
      mark('M0 -37L24 0 0 37 -24 0Z');mark('M0 -20L10 0 0 20 -10 0Z',cloth);break;
    case 'flaming':
      mark('M-8 61Q-67 34 -34 -25Q-32 0 -20 -4Q8 -31 -7 -65Q37 -42 27 -8L43 -22Q64 44 15 58Q28 43 11 8Q9 27 -9 28Q-21 44 -8 61Z',accent);
      mark('M-4 59Q-21 27 4 4Q4 18 20 28Q30 52 -4 59Z');break;
    case 'diamond':
      mark('M-56 -16L-31 -45H31L56 -16 0 52Z M-56 -16H56 M-31 -45L0 52 31 -45 M-22 -16L0 -45 22 -16',trim,6);break;
    case 'commodore':
      mark('M-47 -30L-29 2 0 -49 29 2 47 -30 34 26H-34Z M-34 34H34V44H-34Z');
      mirror(()=>circle(47,-30,6,trim));circle(0,-51,7,trim);star(0,6,14,ink);break;
    case 'opal':
      for(let i=-3;i<=3;i++){g.save();g.translate(0,34);g.rotate(i*.32);mark('M0 7Q-26 -69 0 -86Q26 -69 0 7',i%2?accent:trim);g.restore();}
      circle(0,34,17,ink);circle(0,34,12,trim);break;
    case 'celestial':
      circle(0,0,34,accent,4);star(0,0,63);
      repeat(4,()=>{star(36,-36,10,accent);});circle(0,0,9,cloth);break;
    case 'sunking':
      repeat(16,i=>mark('M0 -65L8 -36H-8Z',i%2?accent:trim));circle(0,0,31,trim);circle(0,0,21,cloth,4);break;
    case 'leviathan':
      mark('M-57 -32Q-39 43 0 -9Q39 43 57 -32Q20 -33 0 -56Q-20 -33 -57 -32Z',accent);
      mark('M-56 18Q-29 42 0 18Q29 42 56 18 M-39 41Q-20 55 0 41Q20 55 39 41',trim,7);break;
    case 'poseidon':
      mark('M0 57V-40 M-41 -22Q-45 16 0 16Q45 16 41 -22',trim,9);
      mark('M0 -66L-14 -34H14Z');mirror(()=>mark('M42 -47L27 -15H53Z'));star(0,16,16,accent);break;
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;tex.name='joinery.'+id;
  seals.set(id,tex);return tex;
}
