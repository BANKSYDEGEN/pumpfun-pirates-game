// A wrong choice keeps the last completed step. Positions are resolved by the harbor.
export const watchRoute=[
 ['seal','Boone · Crimson Wharf','Silas found the same red wax on all four sockets. Take it to the berth master at the first Crimson landing.','remote'],
 ['echo','Tallow · Inside Skull Cave','Boone sent the stamped crate to Tallow. Find him just inside the inner altar chamber.','cave'],
 ['lookout','Pip · The Red Rook','Nell rang the bell above the shaft. Bring the blue thread up the Red Rook stairs to Pip.','rook'],
 ['splice','Otto · Ship upgrades','Pip saw the crate leave under a reversed pennant. Read its backward knot at the shipwright’s counter.','shop_upgrades'],
 ['steps','Berth B6 · Public steps','The tag on Otto’s splice reads B6. Find the wet prints at the landward end of the jetty.','b6'],
 ['supper','Six suppers · Gilded Kraken','Six pairs of boots. Six untouched suppers. Reassemble the watch table at the rear bar.','bar'],
 ['stage','The fiddler · Kraken stage','The plates form a tower over two dots and a line. Take the call to the fiddler.','stage'],
 ['reverse','Goldie · Cannon Hill','Only two flashes appeared at sea. Use Goldie’s reverse bearing to find the long one.','story_goldie'],
 ['dispatch','Optional · The seventh bowl','Chapter clear. Six missing sailors and a light on Hill Street. The cook has one last supper for a sailor’s child.','bar'],
 ['ribbon','A blue ribbon · Hill Street','Take the covered lane to Neon Ned on Hill Street. Find the family waiting for the last watch.','story_ned'],
 ['end','Chapter complete · The False Light','The shutters answered from land. The watch left a message and Nell’s bell wears a blue ribbon. All four lights are burning.',null]
]
// Prompt, options, index of accepted option, retry feedback.
const tasks={
 bell:[
 ['From the casting head, follow the towline past the fourth stake. Where should the hook land?',['At stake 3','Beyond stake 4','On the rope'],1,'Cast past the line so the hook can slide under it.'],
 ['The rope goes slack as the wave falls.',['Pay out','Cut the line','Reel it in'],2,'Pull while there is no strain.'],
 ['One board rings against brass. Bow is nailed down. Stern is packed with rope.',['Lift the middle seat','Search the bow','Search the stern'],0,'There is an open space between the nails and the rope.']
 ],
 seal:[
 ['Boone holds up three seals. Two close cuts, a gap, then a third. Which press made Silas’s mark?',['I   |  ||','II   ||  |','III   | | |'],1,'Look for two close teeth on the left.'],
 ['The nick starts at twelve. Nell’s wax has the nick at nine.',['Quarter turn right','Half turn','Quarter turn left'],2,'Turn toward the left side of the dial.']
 ],
 echo:[
 ['Tallow strikes the bell. The left arch answers after two beats. The right answers after one. Follow the first sound.',['Right arch','Left arch'],0,'The later sound is the reflection.'],
 ['A strip of blue flag cloth hangs high above your head. Where did the sound enter?',['Pool below','Shaft above'],1,'Follow the torn cloth up the wall.']
 ],
 lookout:[
 ['Pip shows a torn strip with a low peak, a high one, then another low one. Match the flag.',['▲ ▴ ▴','▴ ▴ ▲','▴ ▲ ▴'],2,'The tall peak belongs in the middle.'],
 ['The repaired pennant reads triangle, split, ring. Sight the first channel mark.',['Triangle','Split','Ring'],0,'Read from the hoist.'],
 ['Hold that bearing. Mark the second post.',['Ring','Split','Triangle'],1,'The cleft post lies between triangle and ring.'],
 ['Pick the third post.',['Split','Triangle','Ring'],2,'Close the loop.']
 ],
 splice:[
 ['Otto points to the blue binding. Follow the pale rope from its loose end. It disappears at the first tarred strand.',['Over','Under','Through'],1,'Start under the band.'],
 ['The strand crosses the face of the next wrap.',['Over','Through','Under'],0,'Follow the visible strand.'],
 ['The free end dives into the eye of the rope.',['Under','Over','Through'],2,'Pass through the opening.']
 ],
 steps:[
 ['A split heel points inland. Wet prints pass the fountain. Which trail leaves the jetty?',['V cuts','Round nails','Cross patches'],0,'A split leaves a V in the mud.'],
 ['There are twelve boots beside the steps. How many watchmen came ashore?',['Twelve','Six','Three'],1,'Count pairs of boots.']
 ],
 supper:['Bell','Net','Star','Star','Net','Bell'].map((v,j)=>[
 'Seat '+(j+1)+' of 6. Sea bench from window to aisle is Bell, Net, Star. Come back along the opposite bench in reverse.',
 ['Net','Bell','Star'],['Net','Bell','Star'].indexOf(v),'Use the same mark as the seat across the table.'
 ]),
 stage:['Short','Short','Long'].map((v,j)=>['Beat '+(j+1)+' of 3. The bow taps twice, then holds one long note.',['Short','Long'],v==='Long'?1:0,'Keep the first two notes short.']),
 reverse:[
 ['The seaward bearing is 065°. Turn the sight half a circle inland.',['155°','245°','335°'],1,'Add 180 degrees to 065.'],
 ['Which shutter gives the missing long flash after two short ones?',['West  · — ·','East  — · ·','Hill Street  · · —'],2,'Find the call that ends on a held light.']
 ],
 dispatch:[['One tin left. A covered lane keeps supper warm. The open square is taking spray.',['Cross the square','Wrap the tin and take the lane'],1,'Keep the lid on and stay under cover.']],
 ribbon:[['Ned points to three doors. A small bell hangs from a blue ribbon on the watch register.',['Anchor door','Shell door','Bell door'],2,'Match the mark in the register.']]
}
export const challenge=id=>tasks[id]
export function attempt(s,id,action){
 const row=tasks[id]?.[s.step]
 if(!row||action!=='choice-'+row[2])return s
 return s.step+1===tasks[id].length?{...s,at:s.at+1,step:0}:{...s,step:s.step+1}
}
export function guideClue(id){
 return ({bell:'Nell cut that nick in the brass. Take the call to Silas Wick.',report:'Four housings. Four wax plugs. No filament broken.',seal:'The matching crate went inside Skull Cave.',echo:'A thread from the Red Rook caught in the upper shaft.',lookout:'Otto’s tarred splice is tied backwards.',splice:'The tag says B6.',steps:'Six men walked to the Kraken.',supper:'Two dots and a long stroke under a tower.',stage:'The tower replied twice. Ask Goldie where the third flash came from.',reverse:'The third flash came from a shutter on Hill Street.',dispatch:'The last supper belongs to a family on Hill Street.',ribbon:'A blue ribbon marks Nell’s bell.'})[id]
}
