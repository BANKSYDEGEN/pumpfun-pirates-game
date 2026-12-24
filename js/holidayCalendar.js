// One civil calendar for every island, independent of the 20-minute sky cycle.
export const HOLIDAYS = Object.freeze({
  auto: 'Automatic', off: 'Off', christmas: 'Christmas', newyear: 'New Year’s',
  valentine: 'Valentine’s Day', easter: 'Easter', july: 'Fourth of July', halloween: 'Halloween',
});
export const holidayChoice = id => typeof id === 'string' && Object.hasOwn(HOLIDAYS,id) ? id : 'auto';
const eastern = new Intl.DateTimeFormat('en-US',{
  timeZone:'America/New_York',year:'numeric',month:'numeric',day:'numeric'
});
const DAY=86400000;
let lastMinute, cached;
function easternDay(ms) {
  const minute=Math.floor(ms/60000);
  if(minute!==lastMinute){
    const parts={};
    for(const p of eastern.formatToParts(ms)) if(p.type!=='literal') parts[p.type]=Number(p.value);
    lastMinute=minute;
    cached=parts;
  }
  return cached;
}
// Gregorian computus. UTC midnight represents a civil day for date arithmetic only.
export function easterSunday(y) {
  const floor=Math.floor, a=y%19, b=floor(y/100), c=y%100;
  const h=(19*a+b-floor(b/4)-floor((b-floor((b+8)/25)+1)/3)+15)%30;
  const l=(32+2*(b%4)+2*floor(c/4)-h-c%4)%7;
  const n=h+l-7*floor((a+11*h+22*l)/451)+114;
  return Date.UTC(y,floor(n/31)-1,n%31+1);
}
export function holidayAt(now=Date.now()) {
  const {year,month,day}=easternDay(now);
  if(month===12) return day<26?'christmas':'newyear';
  if(month===1 && day<=3) return 'newyear';
  if(month===2) return 'valentine';
  if(month===7) return 'july';
  if(month===10) return 'halloween';
  if(month===3 || month===4){
    const left=easterSunday(year)-Date.UTC(year,month-1,day);
    if(left>=0 && left<=6*DAY) return 'easter';
  }
  return 'off';
}
export function resolveHoliday(id,now=Date.now()){
  const choice=holidayChoice(id);
  return choice==='auto'?holidayAt(now):choice;
}
const hints={
  off:'No island decorations', christmas:'Dec 1–25 · Snow through Dec 26 on Auto',
  newyear:'Dec 26–Jan 3 · Nightly fireworks · Ball drops at your local midnight in Harbor Plaza',
  valentine:'All February', july:'All July · Fireworks every 90 seconds at night', halloween:'All October',
};
const shortDate=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
export function holidayHint(id,now) {
  if(id!=='easter')return hints[id];
  const y=easternDay(now).year,e=easterSunday(y);
  return shortDate.format(e-6*DAY)+' – '+shortDate.format(e)+' · '+y;
}
// Device civil midnight, not the shared Eastern decoration calendar.
// Keep the ball down through the Jan 3 holiday (allow Jan 4 for the
// time zones ahead of the shared seasonal boundary). A later manual
// New Year theme counts toward the next January 1.
export function newYearTarget(now=Date.now()) {
  const local=new Date(now);
  const year=local.getFullYear();
  const justCelebrated=local.getMonth()===0 && local.getDate()<=4;
  return new Date(justCelebrated?year:year+1,0,1).getTime();
}
export function formatNewYearRemaining(remaining) {
  const n=Math.max(0,Math.ceil(remaining));
  return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(v=>String(v).padStart(2,'0')).join(':');
}
export function ballState(now, target=newYearTarget(now)) {
  const seconds=(target-now)/1000;
  return {
    year:new Date(target).getFullYear(),
    seconds,
    remaining:Math.max(0,Math.ceil(seconds)),
    drop:Math.min(1,Math.max(0,1-seconds/60)),
    celebrating:seconds<=0 && seconds>-25
  };
}
