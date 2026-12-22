// The trade screens reuse the inventory shell, colors and engraved compass.
const scope='#inv-panel[data-shop-mode]:not([data-shop-mode=bag])';
export const tradeStyle=`
& .iv-box{--pad:20px;display:grid;grid-template-columns:minmax(0,1fr) clamp(305px,31%,382px);grid-template-rows:auto auto minmax(0,1fr);width:min(1150px,95vw);height:min(798px,92vh);height:min(798px,calc(100dvh - 60px - env(safe-area-inset-top) - env(safe-area-inset-bottom)));max-height:96vh;max-height:96dvh;font:500 14px/1.38 var(--body);font-variant-numeric:tabular-nums}
& .iv-head{grid-area:1/1/2/-1}
& .iv-x{display:grid;place-items:center;padding:0;flex:none;width:40px;height:40px;border-radius:9px;border:1px solid var(--line);background:var(--action-fill);color:var(--action-ink)}
& .iv-head .ip-money:not([hidden]){display:flex!important;color:var(--gold);padding-left:17px;border-left:1px solid var(--line)}
& .iv-head .ip-money .ip-ico,& .tr-price .ip-ico,& .tr-line .ip-ico{color:#ffc751;fill:#af680c66;stroke-width:2}
& .iv-head .iv-slots{font-size:13px}
& .iv-tabs{grid-area:2/1;display:block;min-width:0;padding:0 var(--pad) 12px;overflow:visible}
& .tr-nav,& .tr-tools,& .tr-tools label,& .iv-tabs button,& .tr-price,& .tr-line strong,& .tr-line,& .tr-input{display:flex;align-items:center;gap:7px}
& .tr-nav{border-bottom:1px solid var(--line);height:55px;margin-bottom:13px;gap:20px}
& .tr-nav>strong{font:22px var(--serif)}
& .tr-nav button,& .tr-nav button.on{height:100%;min-height:0;border:0;border-radius:0;background:none;color:var(--dim);font:650 14px/1.2 var(--body);padding:0;white-space:nowrap}
& .tr-nav button.on{color:var(--gold);box-shadow:inset 0 -2px var(--gold)}
& .tr-nav .tr-count{margin-left:auto;color:var(--dim);font-size:12px;white-space:nowrap}
& .tr-nav button.tr-refresh{height:36px;width:36px;justify-content:center;border:1px solid var(--line);border-radius:8px}
& .tr-tools label,& .tr-tools select,& .tr-tools button,& .iv-act button,& .iv-act input,& .tr-empty button{min-width:0;min-height:40px;padding:0 11px;color:var(--paper);border:1px solid #38505a;background:#0a181f;border-radius:8px;font:600 13px/1 var(--body)}
& .tr-tools button[aria-pressed=true]{background:var(--action-selected);border-color:var(--action-selected-line);color:var(--action-selected-ink)}
& .tr-tools label{flex:1;color:var(--dim)}
& .tr-tools label:focus-within{border-color:var(--gold)}
& .tr-tools select{max-width:26%;padding:0 5px;color-scheme:dark}
& .tr-tools input{flex:1;width:0;padding:0;min-width:0;outline:none;background:none;border:0;color:var(--paper);font:500 14px var(--body)}
& .tr-tools input::placeholder{color:#95afb5}
& .iv-grid{grid-area:3/1;min-width:0;min-height:0;grid-template-columns:repeat(auto-fill,minmax(142px,1fr));grid-auto-rows:160px;padding:3px var(--pad) var(--pad);gap:10px;align-content:start;overflow-x:hidden;overflow-y:auto}
& .iv-slot.tr-tile{display:grid;grid-template-rows:minmax(0,1fr) 31px 19px auto;align-items:center;justify-content:stretch;place-items:center stretch;gap:0;min-width:0;text-align:center;padding:0 8px 6px;overflow:hidden;box-shadow:inset 0 0 22px #0c171955;border:1px solid #354a50;border-radius:10px;background:linear-gradient(145deg,#21393e,#142329)}
& .tr-tile:after{content:"";position:absolute;bottom:0;width:33%;height:2px;background:var(--tier);left:33.5%}
& .tr-tile.sel{background:linear-gradient(145deg,#41443b,#2b2b24);border-color:var(--gold);outline:1px solid #e8ba64;outline-offset:0;box-shadow:inset 0 0 18px #edbe6250,0 3px 12px #0005}
& .tr-tile:focus-visible{outline:2px solid var(--teal);outline-offset:1px}
& .tr-tileart,& .tr-art{display:grid;position:relative;place-items:center;min-height:0;height:100%}
& .tr-tileart:before{position:absolute;content:"";inset:0;background:radial-gradient(ellipse,var(--tier),transparent 68%);opacity:.16}
& .tr-tileart i,& .tr-art i{position:absolute;inset:5px 0 1px;width:auto;height:auto;aspect-ratio:auto;display:grid;place-items:center;font:normal 27px var(--body);pointer-events:none}
& .tr-art i img,& .tr-tileart i img{position:absolute;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 5px 4px #0007)}
& .tr-tileart small,& .tr-tileart aside{position:absolute;display:flex;inset:6px -3px auto auto;border-radius:5px;padding:2px 5px;color:var(--paper);background:#061319df;font:700 11px/1.3 var(--body)}
& .tr-tileart aside{left:-3px;right:auto;color:var(--gold)}
& .tr-name{font:650 13px/1.18 var(--body);overflow:hidden;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow-wrap:anywhere}
& .tr-by{font:500 12px/1.3 var(--body);color:var(--dim);text-overflow:ellipsis;overflow:hidden;white-space:nowrap}
& .tr-own{color:var(--teal)}
& .tr-price{justify-content:center;gap:4px;color:#ffcf7e;font-size:13px;font-weight:750;padding-top:2px}
& .tr-price .ip-ico{width:16px;height:16px}
& .iv-act{grid-area:2/2/-1/-1;overflow:auto;display:block;min-height:0;min-width:0;max-height:none;border:0;border-left:1px solid var(--line);background:linear-gradient(#14293160,#0f2026);padding:0;font:500 14px/1.4 var(--body)}
& .tr-art{height:clamp(142px,23vh,248px);background:radial-gradient(ellipse at 50% 70%,#29403c,#112229 70%);overflow:hidden;border-bottom:1px solid var(--line)}
& .tr-art i{inset:12% 9%}
& .tr-details{padding:18px var(--pad) 12px;overflow-wrap:anywhere}
& .tr-eyebrow{color:var(--tier);font-size:10px;letter-spacing:.15em;font-weight:800;text-transform:uppercase}
& .tr-showcase h2,& .tr-content h3,& .tr-empty h3{font:normal 27px/1.14 var(--serif);letter-spacing:0;text-align:left;text-transform:none;margin:6px 0;color:var(--paper)}
& .tr-content h3,& .tr-empty h3{font-size:20px;color:var(--gold);margin:10px 0}
& .tr-held{font-size:13px;color:#bad1d5}
& .tr-content{padding:0 var(--pad) var(--pad)}
& .tr-line,& .tr-input{justify-content:space-between;gap:8px;color:var(--dim);font-size:13px;padding:8px 0}
& .tr-line strong{color:var(--paper);font-size:14px;gap:5px}
& .tr-quote{border-top:1px solid var(--line);margin-top:4px}
& .tr-quote .tr-line:last-child strong{color:var(--gold);font-size:16px}
& .iv-act .tr-go{border:1px solid #f9db9d;background:linear-gradient(#f4d69c,#d5a763);color:#211708;width:100%;margin-top:12px;min-height:45px;font-size:14px;font-weight:780}
& .tr-note,& .tr-caution{font-size:13px;color:var(--dim);margin:13px 0 0;line-height:1.45}
& .tr-caution{color:#ffc798}
& .tr-qty{display:grid;grid-template-columns:1fr 36px 62px 36px 47px;align-items:center;gap:4px;color:var(--dim);padding:6px 0;font-size:13px}
& .iv-act input.pr,& .iv-act input.n{width:100%;text-align:center;appearance:textfield;-moz-appearance:textfield;padding:0 3px;color:#ffdc9a;font-size:16px}
& .iv-act input.pr{width:52%;padding:0 8px;text-align:right}
& input::-webkit-outer-spin-button,& input::-webkit-inner-spin-button{appearance:none;margin:0}
& input[aria-invalid=true]{border-color:#df8264}
& .tr-qty button,& .tr-decide button{padding:0 6px;background:#1e333a;justify-content:center;font-size:14px}
& .tr-decide{display:grid;grid-template-columns:1fr 2fr;gap:8px;margin-top:14px}
& .tr-decide .tr-go{margin:0}
& .tr-quiet,& .tr-empty{grid-column:1/-1;display:flex;height:100%;flex-direction:column;align-items:center;justify-content:center;color:var(--dim);text-align:center}
& .tr-empty .ip-ico,& .tr-quiet .ip-ico{width:32px;height:32px;margin-bottom:6px}
@media(hover:hover){
 & .tr-tile:hover,& .iv-tabs button:hover,& .iv-act button:not(:disabled):hover,& .iv-x:hover{border-color:#f0c979;filter:brightness(1.1)}
}
@media(max-width:960px),(max-height:670px){
 & .iv-box{--pad:13px;height:calc(100dvh - 32px);width:97vw}
 & .iv-head{padding:8px var(--pad);font-size:24px}
 & .iv-head small{font-size:0}
 & .tr-nav{height:44px;gap:12px;margin-bottom:8px}
 & .tr-art{height:135px}
 & .iv-tabs{padding-bottom:8px}
 & .tr-tools button span{display:none}
 & .iv-grid{grid-template-columns:repeat(auto-fill,minmax(115px,1fr));grid-auto-rows:139px;gap:7px}
 & .tr-details{padding:10px var(--pad)}
 & .tr-showcase h2{font-size:22px}
 & .tr-line{padding:5px 0}
 & .tr-note{font-size:12px}
}
@media(max-width:760px) and (orientation:portrait),(max-width:560px){
 & .iv-box{width:calc(100vw - 14px);height:calc(100dvh - 24px);grid-template-columns:100%;grid-template-rows:auto auto minmax(0,1fr) auto;--pad:10px}
 & .iv-head{gap:7px;padding:7px 10px;font-size:21px}
 & .iv-head .iv-slots,& .iv-head .ip-brand,& .iv-head .ip-money span{display:none}
 & .iv-head .ip-money:not([hidden]){padding:0;border:0;font-size:13px;gap:3px}
 & .tr-nav{height:42px;gap:13px;margin-bottom:7px}
 & .tr-nav button{font-size:13px}
 & .tr-nav .tr-count{font-size:11px}
 & .tr-tools{gap:5px}
 & .tr-tools input{font-size:16px}
 & .tr-tools label,& .tr-tools select,& .tr-tools button{font-size:12px;min-height:37px;padding:0 4px;gap:3px}
 & .tr-tools button{width:32px;justify-content:center}
 & .iv-grid{grid-template-columns:repeat(auto-fill,minmax(98px,1fr));grid-auto-rows:125px;gap:6px}
 & .tr-name{font-size:11px}
 & .tr-by{font-size:10px}
 & .tr-price{font-size:12px}
 & .iv-act{grid-area:4/1;max-height:43vh;max-height:43dvh;border:0;border-top:1px solid #967b51}
 & .tr-showcase{display:flex;gap:10px;align-items:center;padding:7px var(--pad) 3px}
 & .tr-art{width:66px;height:66px;flex:none;border:0;border-radius:9px}
 & .tr-details{padding:0}
 & .tr-showcase h2{font-size:19px;margin:1px 0}
 & .tr-eyebrow{font-size:9px}
 & .tr-held{font-size:12px}
 & .tr-note{margin:6px 0}
 & .tr-content>.tr-note:last-child{display:none}
 & .tr-content h3{display:none}
 & .tr-line,& .tr-input{padding:3px 0;font-size:12px}
 & .tr-qty{padding:3px 0;grid-template-columns:1fr 42px 64px 42px 52px}
 & .iv-act .tr-go{margin-top:5px;min-height:41px}
 & .tr-decide{margin-top:6px}
 & .tr-decide .tr-go{margin:0}
 & .tr-quiet{display:none}
}
@media(max-width:380px){
 & .tr-count{display:none}
 & .tr-nav .tr-refresh{margin-left:auto}
 & .tr-tools label .ip-ico{display:none}
 & .iv-head{font-size:18px}
 & .iv-grid{grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:118px}
}
@media(min-width:561px) and (orientation:landscape) and (max-height:530px){
 & .iv-box{grid-template-columns:minmax(0,1fr) min(42vw,310px);height:calc(100dvh - 14px);--pad:9px}
 & .iv-head{padding:3px 9px;gap:7px;font-size:20px}
 & .iv-head .iv-slots i,& .tr-count,& .tr-tools label .ip-ico{display:none}
 & .tr-nav{height:39px;margin-bottom:5px;gap:9px}
 & .tr-nav .tr-refresh{margin-left:auto}
 & .tr-nav button{font-size:12px}
 & .tr-tools label,& .tr-tools button,& .tr-tools select{min-height:33px;font-size:12px;padding:0 4px}
 & .tr-tools{gap:4px}
 & .iv-grid{grid-template-columns:repeat(auto-fill,minmax(92px,1fr));grid-auto-rows:117px}
 & .tr-name,& .tr-by{font-size:11px}
 & .tr-art{height:68px;width:58px;flex:none;border:0}
 & .tr-showcase{display:flex;align-items:center}
 & .tr-details{padding:7px}
 & .tr-showcase h2{font-size:17px;margin:2px 0}
 & .tr-held{font-size:11px}
 & .tr-eyebrow{font-size:8px}
 & .tr-line,& .tr-input,& .tr-qty{padding:2px 0}
 & .tr-qty{grid-template-columns:1fr 32px 52px 32px 38px}
 & .tr-qty label{font-size:11px}
 & .tr-qty button{font-size:12px;padding:0 4px}
 & .tr-qty button,& .iv-act input{min-height:34px}
 & .iv-act .tr-go{margin-top:5px;min-height:38px;font-size:13px}
 & .tr-decide .tr-go{margin:0}
}
@media(max-height:440px) and (max-width:560px){
 & .tr-nav{height:35px}
 & .iv-box{height:98dvh}
 & .iv-act{max-height:39dvh}
}
@media(max-width:760px) and (orientation:portrait),(max-width:560px),(max-height:410px){
 & .tr-tools select{font-size:12px}
 & .tr-tools button.tr-budget{padding:0 5px}
 & .tr-net{display:flex;justify-content:space-between;padding:2px 0 0}
 & .tr-net .tr-line{display:block;min-width:0;font-size:11px}
 & .tr-net .tr-line strong,& .tr-net .tr-line:last-child strong{font-size:13px}
 & .tr-net .tr-line .ip-ico{width:13px;height:13px}
 & .tr-net .tr-note{margin:4px 0 0}
 & .tr-ask{display:none}
 & .tr-input{font-size:12px}
 & .tr-art{width:52px;height:52px}
 & .tr-showcase h2{font-size:17px;margin:1px 0}
 & .tr-details .tr-held{font-size:11px}
 & .tr-content .tr-note:last-child{display:none}
}
@media(max-height:600px) and (max-width:560px){
 & .tr-showcase{padding:4px 10px 1px}
 & .tr-qty{padding:2px 0;grid-template-columns:1fr 36px 58px 36px 42px}
 & .iv-act input.n,& .iv-act input.pr,& .iv-act button{min-height:36px}
 & .tr-content{padding-bottom:6px}
 & .tr-line,& .tr-input{padding:2px 0}
 & .tr-quote{margin-top:1px}
 & .iv-act{max-height:46dvh}
 & .iv-act .tr-go{margin-top:3px;min-height:38px}
 & .tr-held{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 & .tr-showcase .tr-details{min-width:0}
}
@media(max-height:355px) and (min-width:561px){
 & .tr-content h3{display:none}
 & .iv-act .tr-content .tr-go{min-height:34px;margin-top:3px}
 & .tr-line{font-size:12px}
 & .tr-art{height:46px}
 & .tr-showcase h2{font-size:15px}
 & .tr-details{padding:3px 5px}
 & .tr-qty,& .tr-input{padding:1px 0}
 & .tr-net{margin-top:1px}
}
`.replaceAll('&',scope);
