const finite=(v)=>v!==null && v!=='' && Number.isFinite(+v) ? +v : null;
export const safeMint=v=>typeof v==='string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v);
export const safeImg=v=>typeof v==='string'&&v.length<=400&&/^https:\/\/[a-z0-9.-]+\/[^\s"'<>]*$/i.test(v)?v:null; // board logos only; logos.js re-checks the host
export const safeText=v=>String(v??'').replace(/[\x00-\x1f\x7f]/g,' ').slice(0,48);
export function selectPair(pairs,ca) {return (Array.isArray(pairs)?pairs:[]).filter(p=>p.chainId==='solana'&&p.baseToken?.address===ca&&finite(p.priceUsd)>0).sort((a,b)=>(finite(b.liquidity?.usd)||0)-(finite(a.liquidity?.usd)||0))[0]||null;}
export function pairRow(p) {return {mint:p.baseToken.address,symbol:safeText(p.baseToken.symbol),name:safeText(p.baseToken.name),price:finite(p.priceUsd),cap:finite(p.marketCap),fdv:finite(p.fdv),change:finite(p.priceChange?.h24),volume:finite(p.volume?.h24),liquidity:finite(p.liquidity?.usd),imageUrl:safeImg(p.info?.imageUrl)};}
// [token-images] Token images from pump.fun's public image CDN, keyed by mint only (no lookup, no extra request). It sends
// Access-Control-Allow-Origin: * so the HQ board canvases can draw it; GeckoTerminal/DexScreener image hosts send no CORS header.
const PUMP_IMG=/^https:\/\/images\.pump\.fun\/coin-image\//, CORS_IMG=/^https:\/\/coin-images\.coingecko\.com\//, MINT=/^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const pumpImage=mint=>'https://images.pump.fun/coin-image/'+mint+'?variant=128x128';
// Keep an image the canvas can already draw (CoinGecko, or one already from pump.fun); otherwise use the pump.fun image for that mint.
export function withTokenImages(rows){ if(!Array.isArray(rows)) return rows; return rows.map(r=>{ if(!r||typeof r!=='object'||typeof r.mint!=='string'||!MINT.test(r.mint)) return r;
  const cur=typeof r.imageUrl==='string'?r.imageUrl:''; if(CORS_IMG.test(cur)||PUMP_IMG.test(cur)) return r; return {...r,imageUrl:pumpImage(r.mint)}; }); }
