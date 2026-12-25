// Optional local story only. The existing first chapter save is intentionally
// not migrated/reset: stage 9 from v1230 now opens the second chapter.
import {jobs as first,locate as firstAt,shirts,near,galleries} from './fifthLightRoute.js';
import {chapter2Jobs,locateChapter2} from './powderTrailPlayable.js';
import {chapter3Jobs,locateChapter3} from './drownedBellPlayable.js';
export {shirts,near,galleries};
export const jobs=[...first,...chapter2Jobs,...chapter3Jobs];
export function locate(ctx,s,selected){
 if(s.stage<9)return firstAt(ctx,s,selected);
 if(s.stage<21)return locateChapter2(ctx,s,selected);
 return locateChapter3(ctx,s,selected);
}
export const chapterFor=stage=>stage<9?{title:'THE FIFTH LIGHT',n:'ONE',start:0,count:9}:stage<21?{title:'THE POWDER TRAIL',n:'TWO',start:9,count:12}:{title:'THE DROWNED BELL',n:'THREE',start:21,count:9};
