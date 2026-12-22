import test from 'node:test';
import assert from 'node:assert/strict';
import {score,discards} from '../supabase/functions/pvp/doubloon.js';
import {CLUB_ROOMS, CLUB_SLOTS, CLUB_BOXES, DECKS, CLUB_STOPS,clubHeight,CLUB_Y,STAIR,STAIRS} from '../js/island/casinoClub.js';
const index = text=>text.split(' ').map(x=>'23456789TJQKA'.indexOf(x[0])+13*'shdc'.indexOf(x[1]));
const value = text=>score(index(text)).value;
test('all hands, including wheel and royal flush, rank correctly',()=>{
 const order=['2s 5h 8d Tc Ah','2s 2h 5d 9h Kh','2s 2h 5d 5h Kh','2s 2h 2d 4c Kh','2c 3c 4d 5s Ah','2c 5c 6c 7c Kc','2c 2s 2h Ks Kc','2c 2s 2d 2h 3c','2s 3s 4s 5s As','Th Jh Qh Kh Ah'];
 order.forEach((hand,i)=>{assert.equal(score(index(hand)).level,i);if(i)assert.ok(value(hand)>value(order[i-1]));});
 assert.ok(value('2c 3c 4d 5s Ah')<value('2s 3h 4d 5c 6s'));
 assert.equal(value('2c 3c 4d 5s Ah'),value('2h 3h 4s 5d Ac'));
 assert.ok(value('7c 7d Ah Kd 9s')>value('7h 7s Ac Ks 8s'));
 assert.equal(discards(index('2s 2h Ac 8d Kc')).length,3);
 assert.equal(discards(index('Th Jh Qh Kh Ah')).length,0);
});
test('both stairs meet the upper floor and the original walk deck',()=>{
 assert.equal(CLUB_ROOMS[0].rect.lx1,CLUB_ROOMS[1].rect.lx0);
 assert.equal(clubHeight(-16,-13.9),CLUB_Y);assert.equal(clubHeight(-8.15,-13.9),2.72);
 assert.equal(DECKS.at(-1)[0],STAIR[0]);
 const check=(x,z)=>{for(const [l,r,b,f] of CLUB_BOXES)assert.ok(x<=l-.45||x>=r+.45||z<=b-.45||z>=f+.45,'blocked '+x+' '+z);};
 for(const [,x,z] of CLUB_STOPS)check(x,z);
 for(const {e} of CLUB_SLOTS)check(e.lz+50.4,21.25-e.lx);
 for(const [l,r,b,f] of STAIRS){
   const z=(b+f)/2;
   assert.equal(clubHeight(l,z),CLUB_Y);assert.equal(clubHeight(r,z),2.72);
   for(let i=-18;i<-7;i+=.1)check(i,z);
 }
});
