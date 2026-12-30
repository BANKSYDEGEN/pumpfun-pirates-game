import {slotFace} from '../island/casinoClub.js';

// Enamel, inlay, lamp glass and attract position. These symbols are for
// idle display only. An actual play always settles on the original keys.
export const reelOrder = ['seven','ruby','chest','doubloon','crown','skull','anchor'];
export const neighbor = (key,dir) => reelOrder[(reelOrder.indexOf(key)+dir+reelOrder.length)%reelOrder.length];
export const finishes = {
  CORAL:    {case:'#bb3026', shade:'#500e24', light:'#ff8861', gem:'#ff4634', idle:['doubloon','ruby','anchor']},
  PEARL:    {case:'#f5e9ce', shade:'#15324c', light:'#b1f8ff', gem:'#e2f9ff', idle:['seven','chest','doubloon']},
  EMERALD:  {case:'#079565', shade:'#023c30', light:'#5dffbf', gem:'#03e290', idle:['ruby','skull','crown']},
  SAPPHIRE: {case:'#2857ac', shade:'#101d52', light:'#5bd2ff', gem:'#4c9cff', idle:['skull','anchor','seven']},
  AMETHYST: {case:'#883fa4', shade:'#381443', light:'#efa4ff', gem:'#d857ff', idle:['chest','crown','ruby']}
};
export const finishFor = id => finishes[slotFace(id)];
// Presentation only. Keys are the existing wire values.
export const names = {seven:'Skull',chest:'Ship',crown:'Crown',doubloon:'Doubloon',ruby:'Ruby',anchor:'Anchor',skull:'Emerald'};
const gold = '#743707 #f8b340 #fff9cc #e49e33 #85420e #ffd372 #fff8d7';
const silver = '#455469 #c9deed #fff #90b1c8 #40596d #baddee #fff';
function grad(id,colors,x=1,y=1){
 const list=colors.split(' ');
 return '<linearGradient id="'+id+'" x2="'+x+'" y2="'+y+'">'+list.map((c,i)=>'<stop offset="'+i/(list.length-1)+'" stop-color="'+c+'"/>').join('')+'</linearGradient>';
}
const marks={
seven:'<g transform="translate(1 1) scale(.245)" fill-rule="evenodd"><path d="M133 112Q124 102 105 97Q102 86 111 86H127V74Q137 72 146 76V98L158 105H231Q252 106 269 118L280 115 291 107V87Q300 81 313 82Q326 99 326 113L313 115 286 130 274 121 288 136Q302 162 298 193Q297 210 282 225L301 251 312 250Q320 254 317 271L313 275H303L297 282H286Q280 279 286 264Q289 254 272 236Q248 254 244 274L238 318 230 327H167L160 268Q155 248 137 234L118 252Q115 257 118 274L114 282Q105 283 99 264Q95 257 84 262Q73 264 75 246Q77 230 96 237L110 238 125 225Q103 214 101 188L97 158Q98 143 133 112ZM145 152Q138 155 140 182Q142 193 151 200H171L183 189V165L165 152ZM219 151Q207 159 210 180Q218 195 228 195H248Q260 191 258 166Q255 151 219 151Z"/><path d="M174 269L178 302M186 268L189 305M205 270L207 310M224 273L225 309M169 291L232 293" fill="none" stroke="#20141a" stroke-width="5"/></g>',
chest:'<g transform="translate(-1 9) scale(.4)"><path d="M48 130L53 129 52 120 79 118 80 129 87 129 93 136 121 134 120 109 98 116Q100 101 91 56L80 57V54L100 51 114 52V37H118V52Q148 49 153 53L149 55 157 76 151 105Q150 110 125 109L126 134 161 131 171 127 197 128 194 131 226 123 227 129 193 137 184 156 178 159 174 166 159 170 92 173 59 171 55 146 48 136Z"/><path stroke="white" fill="none" stroke-width="2" d="M20 170L39 168 63 171M176 159L203 158 230 162 252 161"/><path fill="#111826" d="M55 122L65 121V128H56ZM68 121H77L78 128H68Z"/><g fill="#111826"><circle cx="71" cy="138" r="3.4"/><circle cx="93" cy="145" r="3"/><circle cx="114" cy="143" r="2.6"/><circle cx="136" cy="142" r="2.6"/><circle cx="159" cy="139" r="2.6"/></g></g>',
crown:'<path d="M16 33L35 46 50 22 65 46 84 33 75 69Q50 62 25 69Z" stroke="#ffe28e" stroke-width="2"/><path d="M25 74Q50 67 75 74" fill="none" stroke="url(#g)" stroke-width="7"/><circle cx="16" cy="30" r="5"/><circle cx="50" cy="20" r="6"/><circle cx="84" cy="30" r="5"/><path d="M50 37L60 51 50 64 40 51Z" fill="url(#r)" stroke="#fff4b8" stroke-width="2"/><circle cx="30" cy="55" r="4" fill="#06554b"/><circle cx="70" cy="55" r="4" fill="#06554b"/>',
anchor:'<g stroke="url(#s)" stroke-width="7" fill="none"><circle cx="50" cy="22" r="9"/><path d="M50 31V83M28 39H72M20 61Q23 72 50 83Q77 72 80 61"/></g><path fill="url(#s)" d="M13 49L35 61 15 71ZM87 49L65 61 85 71Z"/><path d="M42 33H58V44H42Z"/>',
doubloon:'<circle cx="50" cy="50" r="38"/><circle cx="50" cy="50" r="33" stroke="#804209" stroke-width="3" stroke-dasharray="1 3" fill="#945311"/><circle cx="50" cy="50" r="29" fill="#552904" stroke="#ffde8d"/>'+Array.from({length:8},(_,i)=>'<g transform="rotate('+i*45+' 50 50)"><path d="M50 '+(i%2?29:19)+'L57 50H43Z"/><path d="M50 '+(i%2?29:19)+'L57 50H50Z" fill="#ad620d"/></g>').join('')+'<circle cx="50" cy="50" r="6" fill="#fff4b9"/>',
ruby:'<path d="M12 39L29 19H71L88 39 50 82Z" fill="url(#r)" stroke="#ffdb99" stroke-width="3"/><path d="M12 39H88L71 19 62 39 50 19 38 39 29 19Z" fill="#ff939a"/><path d="M38 39L50 81 62 39Z" fill="#ff2654"/><path d="M12 39L50 82 26 39M62 39L50 82 77 39" fill="#600528"/><path d="M29 19L38 39H26L18 32Z" fill="white"/>',
skull:'<path d="M34 14H66L82 30V70L66 86H34L18 70V30Z" fill="url(#e)" stroke="#fff2bc" stroke-width="3"/><path d="M18 30L34 14 39 27 31 37ZM82 70L66 86 61 73 69 63Z" fill="#baffdd"/><path d="M34 14H66L61 27H39ZM18 30L31 37V63L18 70Z" fill="#00af70"/><path d="M39 27H61L69 37V63L61 73H39L31 63V37Z" fill="url(#e)" stroke="#80ffca" stroke-width="2"/><path d="M31 37L39 27H61Z" fill="white"/>'
};
const hues=['#643126','#153961','#513063','#532c0b','#601027','#134650','#044633'];
function medal(k,i){
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>'+grad('g',gold,.38,1)+grad('s',silver)+grad('r','#55002c #ff0644 #88001e #ff6689')+grad('e','#002d23 #00ffb4 #005939 #012f1f #22ff97')+grad('b',hues[i]+' #080911 '+hues[i],.26,1)+'</defs><circle cx="50" cy="50" r="49" fill="url(#g)"/><circle cx="50" cy="50" r="46" stroke="#663912" fill="url(#b)"/><circle cx="50" cy="50" r="43" stroke="url(#g)" stroke-width="2.6" stroke-dasharray="1.1 2.2" fill="none"/><circle cx="50" cy="50" r="40.5" stroke="url(#g)" fill="none"/><g fill="'+(i<2?'#fffdf5':'url(#g)')+'">'+marks[k]+'</g><path d="M14 34Q38 -9 81 24Q43 13 14 34" fill="white" opacity=".14"/></svg>';
 return 'data:image/svg+xml,'+encodeURIComponent(svg);
}
const art=Object.fromEntries(Object.keys(names).map((s,i)=>[s,medal(s,i)]));
export const iconUrl=s=>art[s]||'';
export const icon=s=>iconUrl(s)?'<img alt="" draggable="false" src="'+iconUrl(s)+'">':'';
