import { liveTag, rowFlash } from './liveui.js';
import { tickerLabel } from './portal.js';
import { BOARD_ROWS, WALL_ROW_Y0, WALL_ROW_H, wallGrid, wallRow, clearDisplayedRows, recordDisplayedRows } from './boardgrid.js';
import { boardCanvas, boardTexture, boardMaterial } from './boardtexture.js';
// DEX JUST PAID wall panel (BANKSY 2026-11-07 "Also show dex just paid board"). Uses Post's HQ wall slot by swapping its material only:
// geometry, lighting and decor stay Post's. One canvas texture, built lazily with the hall; no lights; redraw on data change / once a minute.
// Look: shared pirate board kit (boardkit.js, BANKSY t2275u "Work on board ui").
import * as THREE from 'three';
import { currentFeed, C, frame, banner, tokenRow, footer, emptyState, usd, ago, compactBanner, compactRow, compactEmpty, compactFooter } from './boardkit.js';
export const DEX_PANEL_SLOT = 'east_1';
export const DEX_PANEL_ROWS = BOARD_ROWS, DEX_PANEL_ROW_Y0 = WALL_ROW_Y0, DEX_PANEL_ROW_H = WALL_ROW_H; // logical 640x512 space
export function attachDexPanel(hq,low=false,compact=false){
 const mesh=(hq.panels||[]).find(m=>m.userData.panelSlot===DEX_PANEL_SLOT);if(!mesh)return null;
 const cv=boardCanvas(640,512,low,compact);
 const tex=boardTexture(cv,low);
 const ph=mesh.userData.placeholderMat;mesh.material=boardMaterial(tex); /* [hq-glare] */ if(ph){ph.map?.dispose?.();ph.dispose?.();mesh.userData.placeholderMat=null;}mesh.userData.dexPaid=true;
 return {mesh,cv,tex};
}
export function drawDexPanel(cv,state,now=Date.now(),compact=false){clearDisplayedRows(cv);const g=cv.getContext('2d'),W=640,H=512;g.save();g.setTransform(cv.width/W,0,0,cv.height/H,0,0);
 if(compact){frame(g,W,H);compactBanner(g,W,'DEX JUST PAID','paid',currentFeed(state,'dexpaid',now));const rows=(state.dexpaid||[]).slice(0,DEX_PANEL_ROWS),{y0,h}=wallGrid(true);if(!rows.length)compactEmpty(g,W,state.status?.dexpaid||'Loading…');
  rows.forEach((r,i)=>compactRow(g,W,i,y0+i*h,h,r,{name:tickerLabel(r),value:r.mcUsd!=null?usd(r.mcUsd):ago(r.paidAt,now)+' ago',color:r.mcUsd!=null?'#fff8e6':C.gold}));rows.forEach((r,i)=>rowFlash(g,state,'dexpaid',r.mint,24,y0+i*h,592,h-2,now)); liveTag(g,state.updated?.dexpaid,now,32,486,17); compactFooter(g,W,H);g.restore();recordDisplayedRows(cv,{dexpaid:rows});return;}
 frame(g,W,H);banner(g,W,'DEX JUST PAID','paid',{live:currentFeed(state,'dexpaid',now),sub:'Verified paid token profiles · pump.fun tokens'});
 const rows=(state.dexpaid||[]).slice(0,DEX_PANEL_ROWS),status=state.status?.dexpaid||'Loading…';
 if(!rows.length)emptyState(g,W,status);
 rows.forEach((r,i)=>tokenRow(g,W,i,DEX_PANEL_ROW_Y0+i*DEX_PANEL_ROW_H,DEX_PANEL_ROW_H-2,r,{name:tickerLabel(r),midLabel:'MC',mid:usd(r.mcUsd),right:{text:ago(r.paidAt,now)+' ago'}}));
 rows.forEach((r,i)=>rowFlash(g,state,'dexpaid',r.mint,28,DEX_PANEL_ROW_Y0+i*DEX_PANEL_ROW_H,584,DEX_PANEL_ROW_H-2,now));footer(g,W,H,rows.length?status:'',state.updated?.dexpaid,now);g.restore();recordDisplayedRows(cv,{dexpaid:rows});}
// uv (three.js, v up) -> row index or -1
export function dexPanelRow(uv,compact=false){return wallRow(uv,compact);}
