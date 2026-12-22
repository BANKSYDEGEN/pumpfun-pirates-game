// Illustrated evidence in the local Chapter One journal. No world scope,
// physical posts, inventory item, currency or damage authority is created.
const dials=['12','1:30','3','4:30','6','7:30','9','10:30']
const post=['cross','ring','triangle','diamond','split']
export const leadStepCap=id=>({seal:1,echo:1,lookout:3})[id]??null
export function leadTrial(id,s){
 const mark=s.leadMark,step=s.step
 const pane=(mode,line,buttons,hint,i=0,n=0,seen=false)=>({mode,line,buttons,hint,i,n,seen})
 const marks=[['lead-i','I'],['lead-ii','II'],['lead-iii','III']]
 if(id==='seal')return step===0?pane('wax','Match the two close teeth and the third, farther tooth.',marks,'Compare the gaps on the wax with each press.'):
  pane('turn','Nick at '+dials[mark]+'. Align it to the brass notch at nine.',[['lead-left','Turn left'],['lead-right','Turn right'],['lead-press','Press seal']],'Each turn is 45°. Move the nick to nine before pressing.')
 if(id==='echo'){
  if(step)return pane('cloth','Look up the shaft. Where did the blue cloth catch?',[['lead-low','Lower grate'],['lead-high','Upper grate']],'Follow the blue thread above the pool.')
  const east=mark>=2,seen=mark%2===1
  const time=east?'Left 0.32 s · Right 0.79 s':'Left 0.79 s · Right 0.32 s'
  return pane('echo',(east?'East':'West')+' alcove · '+(seen?time:'Ring the bell, then choose the arch with the first return.'),[['lead-ring','Ring bell'],['lead-left','Left arch'],['lead-right','Right arch']],seen?'The shorter time is the first return.':'Ring the bell before choosing an arch.',Number(east),0,seen)
 }
 if(id==='lookout')return step===0?pane('tear','Fit the torn strip to the matching edge. The tallest peak is in the middle.',marks,'Match the strip’s low, high, low edge.'):
  pane('scope','Journal scope · Post '+(mark+1)+' of 5: '+post[mark]+'. Mark '+step+' of 3.',[['lead-left','Pan left'],['lead-right','Pan right'],['lead-post','Mark post']],'Read from the hoist: peak, split, ring.',0,step-1)
 return null
}
export function restoreLead(s,id,raw){
 const cap=leadStepCap(id)
 if(cap===null)return false
 // Preserve completed legacy journal phases. Only the new illustrated
 // cursors are initialized for an older snapshot or an invalid value.
 s.step=Number.isInteger(raw.step)&&raw.step>=0&&raw.step<=cap?raw.step:0
 const limit=id==='seal'?(s.step?8:1):id==='echo'?(s.step?1:4):(s.step?5:1)
 s.leadMark=s.acceptedAt===s.at&&Number.isInteger(raw.leadMark)&&raw.leadMark>=0&&raw.leadMark<limit?raw.leadMark:0
 return true
}
export function leadMove(id,s,a){
 const finish=()=>({...s,at:s.at+1,step:0,leadMark:0})
 const move=(k,m)=>({...s,leadMark:(s.leadMark+k+m)%m})
 const advance=()=>({...s,step:s.step+1,leadMark:0})
 const mark=s.leadMark,delta=a==='lead-left'?-1:a==='lead-right'?1:0
 switch(leadTrial(id,s)?.mode){
 case 'wax':return a==='lead-ii'?advance():s
 case 'turn':return delta?move(delta,8):a==='lead-press'&&mark===6?finish():s
 case 'echo':
  if(a==='lead-ring')return mark%2?s:{...s,leadMark:mark+1}
  if(mark===1&&a==='lead-right')return {...s,leadMark:2}
  return mark===3&&a==='lead-left'?advance():s
 case 'cloth':return a==='lead-high'?finish():s
 case 'tear':return a==='lead-iii'?advance():s
 case 'scope':
  if(delta)return move(delta,5)
  if(a!=='lead-post'||mark!==[2,4,1][s.step-1])return s
  return s.step===3?finish():{...s,step:s.step+1}
 }
 return s
}

// Fixed illustration primitives: no player text or dynamic external HTML.
export function markEvidence(mode,pos=0,n=0,i=0,seen=false){
 const gold='#ffda8c',ice='#9ce7ec',ink='#071a20',blue='#236087',white='#ffefd0',v=['I','II','III']
 const text=(x,y,t,c=white,size=17)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+c+'" font-size="'+size+'" font-family="system-ui" font-weight="650">'+t+'</text>'
 const circ=(x,y,r,c,s='none',w=1)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'" stroke="'+s+'" stroke-width="'+w+'"/>'
 const path=(d,f,s='none',w=1)=>'<path d="'+d+'" fill="'+f+'" stroke="'+s+'" stroke-width="'+w+'"/>'
 const group=(x,y,t)=>'<g transform="translate('+x+' '+y+')">'+t+'</g>'
 const art=(label,t)=>'<svg role="img" aria-label="'+label+'" style="display:block;width:100%;max-width:490px;margin:6px auto;border-radius:10px;background:#0b252b" viewBox="0 0 400 130">'+path('M0 98H400V130H0Z',ink)+t+'</svg>'
 const seal=(xs,r)=>circ(0,0,r,'#741d21','#d07844',2)+circ(0,0,r-5,'#a33228','#57201a',2)+xs.map(x=>path('M'+x+' -13v26','none','#4a1411',6)+path('M'+(x+2)+' -12v25','none','#ffba71',3)).join('')
 if(mode==='wax')return art('Wax fragment and press II both have a short gap followed by a long gap.',
  [[-16,-6,16],[-16,6,16],[-16,-6,16],[-16,0,16]].map((xs,j)=>group(50+j*100,50,seal(xs,35))+text(50+j*100,119,j?v[j-1]:'PLUG',j?white:gold)).join('')+path('M100 8V94','none','#58777d'))
 if(mode==='turn'){
  const a=Number.isInteger(pos)&&pos>=0&&pos<8?pos:0
  const clock=['12','1:30','3','4:30','6','7:30','9','10:30'][a]
  return art('Nick at '+clock+'. Target at nine.',text(68,45,'TARGET',ice,15)+text(68,75,'9',gold,24)+text(329,45,'NICK',ice,15)+text(329,75,clock,white,22)+group(200,63,circ(0,0,57,ink,'#c19653',2)+path('M-65 -8L-43 0L-65 8Z',gold)+'<g transform="rotate('+(a*45)+')">'+seal([-16,-6,16],42)+path('M-7 -47H7L0 -29Z',white)+'</g>'))
 }
 if(mode==='echo'){
  const east=i===1
  return art((east?'East':'West')+' alcove. '+(seen?((east?'Left':'Right')+' arrives first.'):'Sound the bell.'),[88,312].map((x,j)=>{
   const first=j===(east?0:1), c=first?ice:gold
   return group(x,0,path('M-49 94V59A49 49 0 0 1 49 59V94',ink,'#63776e',6)+path('M-45 89Q0 78 45 89V94H-45Z',blue)+(seen?[11,21,30].map((r,k)=>circ(0,60,r,'none',c,2).replace('/>','><animate attributeName="opacity" values="0;1;0.8" dur=".5s" begin="'+((first?0:.48)+k*.07)+'s" fill="freeze"/></circle>')).join(''):'')+text(0,119,(j?'RIGHT':'LEFT')+(seen?(first?'   0.32 s':'   0.79 s'):''),seen?c:white))
  }).join('')+text(200,24,east?'EAST':'WEST',gold,12)+group(200,65,circ(0,10,6,gold)+path('M-19 7Q-13 2 -13 -8A13 13 0 0 1 13 -8Q13 2 19 7Z',gold)+circ(0,-24,4,gold)))
 }
 if(mode==='cloth')return art('A strand of blue cloth hangs from the upper grate.',[0,1].map(j=>group(0,15+43*j,text(76,22,j?'LOWER':'UPPER')+path('M137 0H355V31H137Z',ink,'#aa926b',3)+Array.from({length:10},(_,m)=>path('M'+(153+21*m)+' 0v31','none','#847b62',5)).join(''))).join('')+path('M245 16l16 2 -12 14 12 17 -14 -5 -7 5 3 -18Z','#40bdf3',ice)+text(202,119,'VENT SHAFT',gold))
 if(mode==='tear')return art('The strip and pennant III both have a low, high, low edge.',
 [[12,30,12],[30,12,12],[12,12,30],[12,30,12]].map((h,j)=>group(50+100*j,62,path('M-42 19V0'+h.map(y=>'l14 -'+y+' 14 '+y).join('')+'V19Z',j?blue:'#487f9b',j?ice:gold,2)+text(0,57,j?v[j-1]:'STRIP',j?white:gold))).join(''))
 if(mode==='scope'){
  const glyph=[path('M-13 -13L13 13M13 -13L-13 13','none',white,6),circ(0,0,14,'none',white,6),path('M-17 14L0 -16L17 14Z',white),path('M-17 0L0 -16L17 0L0 16Z',white),path('M-16 -16L0 -3L16 -16V14H-16Z',white)]
  const idx=Number.isInteger(pos)&&pos>=0&&pos<5?pos:0
  return art('Post '+(idx+1)+' is '+['cross','ring','triangle','diamond','split'][idx]+'. Mark triangle, split, ring in order.',group(85,63,circ(0,0,54,ink,gold,3)+circ(0,0,48,'#154456','#658a86',2)+path('M-45 0h12M33 0h12M0 -45v12M0 33v12','none',gold,2)+glyph[idx])+text(276,24,'POST   /   '+(idx+1)+' OF 5',ice,16)+[2,4,1].map((k,j)=>group(208+j*68,62,circ(0,0,26,blue,j===n?gold:ink,j===n?3:1)+glyph[k])+text(208+j*68,119,['Peak','Split','Ring'][j],j===n?gold:j<n?ice:white)).join(''))
 }
 return ''
}
