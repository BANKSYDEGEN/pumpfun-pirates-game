// Inventory-only style layer. Prefix the bag selectors so the shop keeps its own responsive tables.
export const packStyle=`
#inv-panel{--ink:#0c1a22;--line:#304349;--gold:var(--chrome-caption);--dim:var(--chrome-muted);--paper:var(--chrome-ink);--teal:#78d8c1;--body:system-ui,-apple-system,"Segoe UI",sans-serif;--serif:Georgia,"Times New Roman",serif; background:radial-gradient(ellipse at 65% 35%,#091b265a,#01090ed9),#0414194f;overscroll-behavior:contain;color:var(--paper);font:500 13px/1.4 var(--body)}
#inv-panel *,#inv-panel *:before,#inv-panel *:after{box-sizing:border-box}
#inv-panel button,#inv-panel input,#inv-panel select{font:inherit;color:inherit;letter-spacing:normal;margin:0;text-shadow:none;text-transform:none;cursor:pointer;touch-action:manipulation}
#inv-panel input{cursor:text}
#inv-panel button:disabled{opacity:.45;cursor:default}
#inv-panel button:focus-visible,#inv-panel input:focus-visible,#inv-panel select:focus-visible{outline:2px solid #ffdc88;outline-offset:1px}
#inv-panel .ip-ico{width:18px;height:18px;flex:none;display:inline-block;vertical-align:middle;pointer-events:none}
#inv-panel .iv-box{border:1px solid var(--chrome-line);background:var(--chrome-base);color:var(--paper);border-radius:14px;box-shadow:0 30px 90px #0009,0 0 0 4px #081116d9,0 0 0 5px #ae966550;position:relative}
#inv-panel[data-shop-mode=bag] .iv-box{width:min(1120px,95vw);height:min(796px,91vh);height:min(796px,calc(100dvh - 68px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px)));max-height:96vh;max-height:96dvh;display:grid;grid-template-columns:minmax(0,1fr) clamp(330px,32%,368px);grid-template-rows:auto auto auto minmax(0,1fr);background:radial-gradient(ellipse at 14% -20%,#1d363f80,transparent 70%),var(--chrome-panel)}
#inv-panel .iv-head{grid-column:1/-1;gap:14px;font:normal 30px/1 var(--serif);padding:15px 22px;border-bottom:1px solid var(--chrome-divider);letter-spacing:0;background:linear-gradient(95deg,#263939,#182b30 45%,#101e24);color:var(--paper)}
#inv-panel .ip-brand{width:38px;height:38px;display:grid;place-items:center;color:var(--gold)}
#inv-panel .ip-brand .ip-ico{width:31px;height:31px;stroke-width:1.25}
#inv-panel .iv-title{font-weight:normal;letter-spacing:.01em;white-space:nowrap}
#inv-panel .iv-head small{flex:1;color:var(--dim);font:500 13px/1.3 var(--body);letter-spacing:0;min-width:0}
#inv-panel .iv-head .iv-slots,#inv-panel .ip-money{display:flex;align-items:center;gap:7px;font:650 14px/1.2 var(--body);font-variant-numeric:tabular-nums;background:none;border:0;padding:0;color:var(--paper);border-radius:0;letter-spacing:0;white-space:nowrap}
#inv-panel [hidden],#inv-panel:not([data-shop-mode=bag]) .ip-tools,#inv-panel:not([data-shop-mode=bag]) .ip-money{display:none!important}
#inv-panel .iv-slots span,#inv-panel .ip-money span{font-size:12px;color:var(--dim);font-weight:500}
#inv-panel .iv-slots i{display:block;width:86px;height:5px;background:#081519;border-radius:3px;margin-left:4px;overflow:hidden}
#inv-panel .iv-slots b{display:block;height:100%;background:var(--teal)}
#inv-panel .iv-slots.warn b{background:#e6ad58}#inv-panel .iv-slots.full b{background:#f4816f}
#inv-panel .iv-head .iv-slots.full{color:#ffa899}
#inv-panel .ip-money{height:24px;border-left:1px solid #56707675;margin:0 3px 0 6px;padding-left:20px;color:#f5d38e}
#inv-panel .ip-money .ip-ico,#inv-panel .ip-facts .ip-ico{color:#ffdc82;fill:#a87527}
#inv-panel .iv-head .iv-x{width:38px;height:38px;border:1px solid #6c818355;display:grid;place-items:center;border-radius:7px;background:#0a191d77;color:#d0dede;padding:0;flex:none}
#inv-panel .iv-x .ip-ico{width:23px;height:23px}
#inv-panel .ip-notice{position:absolute;top:4px;left:50%;transform:translateX(-50%);z-index:3;max-width:94%;background:#152c32;color:#ffe1a7;border:1px solid #b48e57;padding:7px 12px;border-radius:5px;font:600 12px/1.35 var(--body);box-shadow:0 4px 12px #0008}
#inv-panel .ip-notice button,#inv-panel .iv-empty button{background:none;color:#ffd894;border:0;text-decoration:underline;padding:7px}
#inv-panel .ip-tools{display:flex;align-items:stretch;gap:10px;margin:17px 22px 9px;grid-area:2/1/3/2}
#inv-panel .ip-tools>*{display:flex;align-items:center;gap:8px;background:#0a161e;border:1px solid #41565b;border-radius:7px;height:40px;padding:0 12px;color:#cfdddc;min-width:0}
#inv-panel .ip-tools .ip-ico{color:var(--dim)}
#inv-panel .ip-tools .ip-find{flex:1;min-width:70px}
#inv-panel .ip-find input,#inv-panel .ip-sort select{background:none;box-shadow:none;border:0;font:500 13px/1.3 var(--body);color:#ebf2f1;padding:0;min-width:0;height:100%;outline:0;color-scheme:dark;-webkit-user-select:text;user-select:text;pointer-events:auto}
#inv-panel .ip-find input{flex:1;width:10px}
#inv-panel .ip-find input::placeholder{color:#91a7ae}
#inv-panel .ip-tools label:focus-within{border-color:#dfc38f}
#inv-panel .ip-sort select option{color:white;background:#112831}
#inv-panel .ip-tools button{font-size:13px;font-weight:600}
#inv-panel[data-shop-mode=bag] .iv-tabs{grid-area:3/1/4/2;display:flex;gap:0;align-items:stretch;flex-wrap:nowrap;justify-content:space-between;padding:0;margin:0 22px 0;overflow-x:auto;border-bottom:1px solid var(--line);scrollbar-width:none}
#inv-panel .iv-tabs::-webkit-scrollbar{display:none}
#inv-panel[data-shop-mode=bag] .iv-tabs button{display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;flex:none;background:none;border:0;min-height:42px;border-bottom:2px solid transparent;border-radius:0;font:600 12px/1 var(--body);color:var(--dim);padding:0 5px}
#inv-panel[data-shop-mode=bag] .iv-tabs .ip-ico{width:16px;height:16px}
#inv-panel[data-shop-mode=bag] .iv-tabs .on{border-color:var(--gold);color:#f9d698;background:linear-gradient(0deg,#e4b35611,transparent)}
#inv-panel .iv-grid,#inv-panel .iv-act{scrollbar-width:thin;scrollbar-color:#506467 #0b171b;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch}
#inv-panel[data-shop-mode=bag] .iv-grid{grid-area:4/1/5/2;margin:0;min-height:0;grid-template-columns:repeat(6,minmax(0,1fr));grid-auto-rows:minmax(108px,auto);gap:10px;padding:14px 22px 20px;align-content:start;scroll-padding:12px}
#inv-panel[data-shop-mode=bag] .iv-slot{--tier:#789097;min-width:0;min-height:0;width:100%;height:100%;aspect-ratio:auto;align-self:stretch;align-items:center;justify-content:center;gap:0;overflow:hidden;background:linear-gradient(145deg,#20323a,#14252c);background:radial-gradient(ellipse at 50% 82%,color-mix(in srgb,var(--tier) 12%,transparent),transparent 82%),linear-gradient(145deg,#20323a,#14242d);border:1px solid #394f59!important;border-radius:8px;padding:5px 4px 6px;box-shadow:inset 0 1px 1px #fff1;cursor:pointer;user-select:none;-webkit-touch-callout:none;touch-action:pan-y}
#inv-panel[data-shop-mode=bag] .iv-slot[data-k]:after{content:'';position:absolute;width:36%;border-radius:3px;height:2px;bottom:0;background:var(--tier)}
#inv-panel[data-shop-mode=bag] .iv-slot.iv-open{box-shadow:none;border:1px dashed #293c46!important;background:#08141a55}
#inv-panel[data-shop-mode=bag] .iv-slot.iv-open[data-i]:after{content:'';width:7px;height:7px;border:1px solid #364751;transform:rotate(45deg)}
#inv-panel[data-shop-mode=bag] .iv-slot.sel{border-color:#efca85!important;outline:0;box-shadow:inset 0 0 0 1px #e6bf7d,0 0 12px #dca14e25;background:radial-gradient(ellipse at 50% 60%,#685232,#302c22)}
#inv-panel[data-shop-mode=bag] .iv-slot.iv-over{outline:2px dashed var(--gold);outline-offset:1px}
#inv-panel[data-shop-mode=bag] .iv-slot i:not(.iv-rk):not(.iv-eq){height:66px;width:100%;font-size:28px;aspect-ratio:auto}
#inv-panel[data-shop-mode=bag] .iv-slot i img{height:100%;width:100%;object-fit:contain;filter:drop-shadow(0 3px 3px #0007)}
#inv-panel[data-shop-mode=bag] .iv-slot span{color:#ebefeb;font:600 11px/1.2 var(--body);min-height:2.4em;overflow-wrap:anywhere;word-break:normal;text-transform:capitalize}
#inv-panel[data-shop-mode=bag] .iv-slot u{top:5px;left:7px;color:#91a8ae;font:600 10px/1.1 var(--body);pointer-events:none;z-index:1}
#inv-panel[data-shop-mode=bag] .iv-slot b:not(.iv-accpip){right:5px;top:5px;bottom:auto;font:700 11px/1.2 var(--body);color:#fff7da;background:#0c1a21cc;border-radius:4px;padding:1px 4px}
#inv-panel[data-shop-mode=bag] .iv-slot b:empty{display:none}
#inv-panel[data-shop-mode=bag] .iv-slot .iv-accpip{font-size:9px;bottom:33px;left:4px;color:#d4ede6;background:#0a171dd9}
#inv-panel[data-shop-mode=bag] .iv-slot .iv-rk{padding:2px 4px;top:5px;right:5px;border-radius:4px;font:700 10px/1.1 var(--body)}
#inv-panel .iv-slot aside{display:flex;flex-direction:column;gap:2px;position:absolute;left:4px;top:20px;color:#ffdc82}
#inv-panel .iv-slot aside .ip-ico{width:14px;height:14px;fill:#664b22}
#inv-panel[data-shop-mode=bag] .iv-eqs{gap:8px;padding:0 0 15px;border-bottom:1px solid var(--line);margin-bottom:4px;min-width:0}
#inv-panel[data-shop-mode=bag] .iv-eqs>small{font:700 10px/1.2 var(--body);letter-spacing:.18em;text-transform:uppercase;color:#bfcecf}
#inv-panel[data-shop-mode=bag] .iv-eqrow{gap:9px;padding:1px;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));overflow:visible}
#inv-panel[data-shop-mode=bag] .iv-accs{display:contents}
#inv-panel[data-shop-mode=bag] .iv-eqs .iv-slot{height:73px;min-height:0;padding:2px 4px 17px;background:linear-gradient(135deg,#244040,#172d31)}
#inv-panel[data-shop-mode=bag] .iv-eqs .iv-open{background:#0c1a2170}
#inv-panel[data-shop-mode=bag] .iv-eqslot i:not(.iv-rk):not(.iv-eq){height:46px}
#inv-panel[data-shop-mode=bag] .iv-eqslot .iv-accpip,#inv-panel[data-shop-mode=bag] .iv-eqslot span{display:none}
#inv-panel[data-shop-mode=bag] .iv-eqslot u{left:0;right:0;bottom:6px;top:auto;text-align:center;font-size:9px;letter-spacing:.06em;color:#c0d7d4}
#inv-panel[data-shop-mode=bag] .iv-eqs .sel{background:#39453a}
#inv-panel .iv-empty{font:500 14px/1.4 var(--body);color:var(--dim);grid-column:1/-1;padding:24px 0}
#inv-panel[data-shop-mode=bag] .iv-act{grid-area:2/2/5/3;display:block;align-self:stretch;min-height:0;max-height:none;overflow:auto;position:relative;padding:0 0 18px;border-top:none;border-left:1px solid #9c946b55;background:linear-gradient(165deg,#15272d,#101f27 55%,#0d1b22);font:500 13px/1.46 var(--body)}
#inv-panel[data-shop-mode=bag] .iv-act .t{padding:20px 20px 10px;font:normal 21px/1.28 var(--serif)}
#inv-panel .ip-hero{position:relative;height:clamp(144px,23vh,220px);isolation:isolate;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at center,#25404b,#101e26);background:radial-gradient(ellipse at center,color-mix(in srgb,var(--tier) 24%,#1d343e),#101d25 78%);border-bottom:1px solid #a2906744}
#inv-panel .ip-hero:before{content:'';position:absolute;inset:0;background-image:repeating-linear-gradient(0deg,#ffffff06 0px 1px,transparent 1px 28px),repeating-linear-gradient(90deg,#ffffff06 0px 1px,transparent 1px 28px);mask-image:linear-gradient(90deg,transparent,black 35%,black 65%,transparent)}
#inv-panel .ip-rose{height:118%;width:100%;position:absolute;inset:-9% 0;color:var(--tier);opacity:.24;pointer-events:none}
#inv-panel .ip-hero i{position:absolute;inset:6% 13%;display:grid;place-items:center;font-size:75px;font-style:normal}
#inv-panel .ip-hero img{width:100%;height:100%;min-height:0;object-fit:contain;filter:drop-shadow(0 8px 9px #04090999);pointer-events:none}
#inv-panel .ip-fav{display:flex;position:absolute;right:12px;top:12px;flex-direction:column;gap:6px}
#inv-panel .ip-body{padding:17px 21px 0}
#inv-panel .ip-tier{display:flex;align-items:center;gap:9px;font:700 10px/1.4 var(--body);text-transform:uppercase;letter-spacing:.13em;color:var(--dim)}
#inv-panel .ip-tier span{color:var(--tier)}
#inv-panel .ip-tier span:before{content:'';display:inline-block;width:7px;height:7px;transform:rotate(45deg);background:var(--tier);margin-right:7px;vertical-align:1px}
#inv-panel .ip-tier i{font-style:normal;border-left:1px solid #49616a;padding-left:9px;line-height:1}
#inv-panel .ip-body h2{padding:0;letter-spacing:0;margin:5px 0;color:#fff3d7;text-transform:capitalize;font:normal clamp(23px,2.1vw,30px)/1.12 var(--serif);overflow-wrap:anywhere;text-align:left}
#inv-panel .ip-facts{display:flex;gap:15px;align-items:center;font:600 12px/1.5 var(--body);color:#b3cacc}
#inv-panel .ip-facts span+span{color:var(--gold)}
#inv-panel .ip-facts .ip-ico{width:16px;height:16px;vertical-align:-3px}
#inv-panel .ip-stats{display:flex;margin:14px 0 4px;border-block:1px solid var(--line);padding:10px 0}
#inv-panel .ip-stats div{min-width:0;flex:1;display:flex;flex-direction:column;gap:2px;align-items:center;border-right:1px solid var(--line)}
#inv-panel .ip-stats div:last-child{border:0}
#inv-panel .ip-stats span{font-size:10.5px;color:var(--dim)}
#inv-panel .ip-stats strong{font-size:14px;line-height:1.2;font-variant-numeric:tabular-nums}
#inv-panel .ip-stats em{font-style:normal;font-size:11px;font-weight:600}
#inv-panel .ip-stats .up{color:var(--teal)}#inv-panel .ip-stats .down{color:#ffab93}
#inv-panel .ip-body p,#inv-panel .ip-tip{font:500 13px/1.45 var(--body);color:#d5e0de;margin:10px 0 0}
#inv-panel .ip-body .ip-small,#inv-panel .ip-tip{color:var(--dim);font-size:12px;margin-top:6px}
#inv-panel .fit-panel{margin:12px 16px;padding:11px 13px;display:grid;gap:7px;border:1px solid var(--line);border-radius:8px;background:#15313373;color:#e2eae8;font:500 12px/1.4 var(--body)}
#inv-panel .fit-head,#inv-panel .fit-line{display:flex;align-items:center;gap:8px;justify-content:space-between}
#inv-panel .fit-panel strong{color:#f9d991}
#inv-panel .fit-panel progress{width:100%;height:8px;accent-color:#efbd65}
#inv-panel .fit-panel [data-a="level"]{margin:0;padding:8px;min-height:36px;width:100%}
#inv-panel .fit-panel .fit-need{color:#ffd0a0}
#inv-panel .fit-rows{display:grid;gap:5px;padding-top:7px;border-top:1px solid var(--line)}
#inv-panel .fit-line{display:grid;grid-template-columns:48px minmax(40px,1fr) minmax(0,1.45fr);font-size:11px;padding:5px;border:1px solid #a58b5e36;border-radius:7px;background:#0d2128;min-width:0;overflow-wrap:anywhere}
#inv-panel .fit-line select{width:100%;min-width:0;min-height:37px;color:#f4e5c5;border:1px solid #675d43;border-radius:4px;background:#19292a;padding-inline:5px;font:inherit}
#inv-panel .fit-controls{display:grid;gap:4px;min-width:0}
#inv-panel .fit-controls button{width:100%;min-height:37px;margin:0;padding:5px 3px;font-size:11px;color:#ffdc91;border:1px solid #a17f48;border-radius:5px;background:#1c343e}
#inv-panel .fit-rows small{color:#c5d1cb}
#inv-panel .fit-rank-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px;text-align:center;font:600 9px/1.2 system-ui,sans-serif;text-transform:capitalize;color:#bccdc7}
#inv-panel .fit-rank-strip span{display:grid;align-items:start;gap:4px;min-width:0;overflow-wrap:anywhere}
#inv-panel .fit-rank-strip i{display:block;border-top:1px solid #af925866;margin-inline:2px}
#inv-panel .fit-rank-strip .current{color:#f7d89a}
#inv-panel .fit-rank-strip .current i{border-color:#f0c97e;border-top-width:2px}
#inv-panel .fit-line img{border:1px solid #9c8a6045;border-radius:6px;background:radial-gradient(ellipse,#425956,#172b31);padding:2px;box-sizing:border-box}
#inv-panel .fit-line.fit-line-fitted{border-color:#83b59e66;background:#153330}
#inv-panel .fit-line img{width:48px;height:48px;object-fit:contain}
#inv-panel .fit-line .fit-fitted{display:block;font:600 9px/1.2 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.03em;color:#a4d6b4;margin-top:2px}

#inv-panel .ip-tip{margin:12px 21px 0;padding-top:12px;border-top:1px solid var(--line)}
#inv-panel .ip-body .ip-locknote{color:#edcc98}
#inv-panel .ip-progress{display:flex;align-items:center;gap:12px;margin:13px 0}
#inv-panel .ip-progress progress{width:42%;height:9px;accent-color:var(--teal)}
#inv-panel .ip-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:center;gap:7px;padding:14px 21px 0}
#inv-panel .ip-blank{color:var(--dim);display:grid;place-items:center;text-align:center;max-width:215px;margin:26% auto;padding:0 15px}
#inv-panel .ip-blank svg{width:40px;height:40px;color:var(--gold)}
#inv-panel[data-shop-mode=bag] .iv-act button,#inv-panel .ip-count button{min-height:39px;font:650 13px/1.25 var(--body);padding:7px 10px;border-radius:var(--action-radius,9px);border:1px solid var(--action-line,#40565b);background:var(--action-fill,#1d3139);color:var(--action-ink,#f6dcab);text-transform:none}
#inv-panel[data-shop-mode=bag] .iv-act .ip-primary,#inv-panel[data-shop-mode=bag] .iv-act button[data-a=splitgo]{background:var(--action-primary,linear-gradient(180deg,#f1d49c,#d8ad6b));color:var(--action-primary-ink,#1c2324);border-color:var(--action-primary-line,#ffe9ba);text-transform:capitalize;min-height:43px;box-shadow:0 3px 8px #0003}
#inv-panel .ip-primary,#inv-panel .ip-actions [data-a=level],#inv-panel .ip-actions [data-a=rank],#inv-panel .ip-actions [data-a=parrotupgrade],#inv-panel .ip-actions small,#inv-panel .ip-actions [data-a=salvage],#inv-panel .ip-count{grid-column:1/-1}
#inv-panel[data-shop-mode=bag] .iv-act .ip-fav button{padding:0;display:grid;place-items:center;width:36px;min-height:36px;background:#0c1b21ca}
#inv-panel[data-shop-mode=bag] .iv-act .ip-fav button[aria-pressed=true]{color:#ffdc91;border-color:#d5aa67}
#inv-panel .ip-fav [aria-pressed=true] svg{fill:#926b32}
#inv-panel[data-shop-mode=bag] .iv-act [data-a=drop],#inv-panel[data-shop-mode=bag] .iv-act [data-a=salvage]{color:var(--action-danger-ink,#f6ab98);border-color:var(--action-danger-line,#954f46);background:var(--action-danger,#382526)}
#inv-panel[data-shop-mode=bag] .iv-act small.iv-note{display:block;font:500 11px/1.45 var(--body);color:#aec0c0}
#inv-panel .ip-count{display:flex;align-items:center;gap:5px;max-width:100%}
#inv-panel .ip-count span{color:var(--dim);margin-right:auto;font:500 12px/1.3 var(--body)}
#inv-panel .iv-act .ip-count input{border-radius:5px;width:62px;padding:3px 4px;background:#0b1b22;color:#f1eadc;min-height:36px;text-align:center;font:650 14px/1 var(--body);border:1px solid #40555d;appearance:textfield;-moz-appearance:textfield}
#inv-panel .iv-act input::-webkit-inner-spin-button,#inv-panel .iv-act input::-webkit-outer-spin-button{-webkit-appearance:none}
#inv-panel .iv-act input[aria-invalid=true]{border-color:#fc9381}
#inv-panel[data-shop-mode=bag] .iv-act .ip-count button,#inv-panel .iv-act .ip-count button{padding:5px 8px;min-width:35px;min-height:36px;color:#f7ebd6;border:1px solid #506167;background:#263b41;font-size:13px}
#inv-panel .iv-act>.ip-count{margin:6px 15px}
#inv-panel .iv-act>.ip-count+button{margin-left:15px}
#inv-panel .iv-act>[data-a=cancelmove]{margin:5px 10px 5px 15px}
#inv-panel .ip-validation{flex:1 0 100%;margin:4px 15px;font:600 12px/1.3 var(--body);color:var(--gold)}
#inv-panel:not([data-shop-mode=bag]) .iv-act>.ip-count{margin:0;gap:4px}
#inv-panel:not([data-shop-mode=bag]) .iv-act>.ip-count span{margin-right:7px}
#inv-panel button:not(:disabled):hover,#inv-panel[data-shop-mode=bag] .iv-act button:not(:disabled):hover,#inv-panel[data-shop-mode=bag] .iv-tabs button:not(:disabled):hover{filter:brightness(1.17);border-color:var(--gold);color:#ffdc9f}
#inv-panel[data-shop-mode=bag] .iv-act .ip-primary:hover{color:#162123!important}
#inv-panel[data-shop-mode=bag] .iv-slot[data-k]:hover{border-color:#b8c6bd!important}
.iv-menu{font:600 14px/1.3 system-ui,sans-serif;color:#fff2ce;background:#10232c;border:1px solid #967e50;max-width:92vw;max-height:90dvh;overflow-y:auto}
.iv-menu button{color:#fff7df;background:#20383e;border-color:#3b5255;min-height:36px}
.iv-ghost aside,.iv-ghost .iv-rk{display:none}

@media(max-width:1110px){
 #inv-panel[data-shop-mode=bag] .iv-grid{grid-template-columns:repeat(5,minmax(0,1fr));padding:12px 15px 18px}
 #inv-panel .ip-tools,#inv-panel[data-shop-mode=bag] .iv-tabs{margin-inline:15px}
 #inv-panel[data-shop-mode=bag] .iv-tabs button{font-size:11px;gap:4px}
 #inv-panel[data-shop-mode=bag] .iv-tabs .ip-ico{width:14px}
}
@media(max-width:1010px){
 #inv-panel[data-shop-mode=bag] .iv-tabs button{flex:1;flex-direction:column;min-height:50px;font-size:10px;padding:4px 1px}
 #inv-panel[data-shop-mode=bag] .iv-tabs .ip-ico{width:17px}
 #inv-panel[data-shop-mode=bag] .iv-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
 #inv-panel[data-shop-mode=bag] .iv-eqslot u{font-size:8px;letter-spacing:0}
 #inv-panel .ip-tools button span{display:none}
 #inv-panel .iv-head small{display:none}
 #inv-panel .iv-title{flex:1}
}
@media(max-width:850px),(max-height:530px){
 #inv-panel[data-shop-mode=bag] .iv-box{grid-template-columns:minmax(0,1fr) min(40vw,302px);width:97vw}
 #inv-panel .iv-head{gap:8px;padding:10px 12px;font-size:24px}
 #inv-panel .iv-slots i{width:46px}
 #inv-panel .iv-head .ip-money{margin:0;padding-left:10px}
 #inv-panel .ip-tools{margin:10px 10px 5px;gap:5px}
 #inv-panel .ip-tools>*{height:36px;padding:0 9px}
 #inv-panel .ip-tools .ip-sort .ip-ico{display:none}
 #inv-panel[data-shop-mode=bag] .iv-tabs{margin-inline:10px}
 #inv-panel[data-shop-mode=bag] .iv-grid{grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:minmax(91px,auto);padding:10px;gap:6px}
 #inv-panel[data-shop-mode=bag] .iv-slot i:not(.iv-rk):not(.iv-eq){height:54px}
 #inv-panel[data-shop-mode=bag] .iv-eqrow{gap:5px}
 #inv-panel[data-shop-mode=bag] .iv-eqs{padding-bottom:9px;gap:4px}
 #inv-panel[data-shop-mode=bag] .iv-eqs .iv-slot{height:60px;padding:0 2px 15px}
 #inv-panel[data-shop-mode=bag] .iv-eqslot i:not(.iv-rk):not(.iv-eq){height:39px}
 #inv-panel .ip-body,#inv-panel .ip-actions{padding:10px 12px 0}
 #inv-panel .ip-tip{margin-inline:12px}
 #inv-panel .ip-stats strong{font-size:12px}
 #inv-panel .ip-stats{margin:8px 0 4px;padding:7px 0}
 #inv-panel .ip-body p{font-size:12px}
 #inv-panel .ip-fav{right:5px;top:6px}
}
@media(max-height:610px){
 #inv-panel[data-shop-mode=bag] .iv-box{height:calc(100dvh - 16px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));max-height:none}
 #inv-panel .iv-head{padding:5px 12px}
 #inv-panel .ip-hero{height:104px}
 #inv-panel .ip-hero i{inset:2% 15%}
 #inv-panel .ip-body h2{font-size:21px}
 #inv-panel[data-shop-mode=bag] .iv-tabs button{min-height:35px;font-size:10px}
 #inv-panel .ip-tools{margin:7px 10px 3px}
 #inv-panel[data-shop-mode=bag] .iv-tabs .ip-ico{display:none}
 #inv-panel[data-shop-mode=bag] .iv-eqs>small{display:none}
 #inv-panel[data-shop-mode=bag] .iv-grid{grid-auto-rows:minmax(79px,auto)}
 #inv-panel[data-shop-mode=bag] .iv-slot i:not(.iv-rk):not(.iv-eq){height:45px}
 #inv-panel[data-shop-mode=bag] .iv-eqs .iv-slot{height:51px}
 #inv-panel[data-shop-mode=bag] .iv-eqslot i:not(.iv-rk):not(.iv-eq){height:35px}
 #inv-panel .ip-body p{font-size:11px}
}
@media(max-width:710px) and (min-height:510px),(max-width:540px){
 #inv-panel[data-shop-mode=bag] .iv-box{width:calc(100vw - 12px);grid-template-columns:100%;grid-template-rows:auto auto auto minmax(95px,1fr) auto;height:calc(100dvh - 24px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));border-radius:10px}
 #inv-panel[data-shop-mode=bag] .iv-act{grid-area:5/1/6/2;max-height:39vh;max-height:39dvh;display:block;border-left:none;border-top:1px solid #566663;padding-bottom:12px}
 #inv-panel .iv-head{padding:7px 9px;gap:6px;font-size:22px}
 #inv-panel .iv-head .iv-slots,#inv-panel .iv-head .ip-money{font-size:12px;gap:4px}
 #inv-panel .iv-head .iv-x{width:34px;height:34px}
 #inv-panel .iv-head .ip-money span,#inv-panel .iv-slots i{display:none}
 #inv-panel .ip-brand{width:25px;height:28px}
 #inv-panel .ip-brand .ip-ico{width:24px;height:24px}
 #inv-panel .ip-card{display:grid;grid-template-columns:29% minmax(0,1fr);align-items:start}
 #inv-panel .ip-hero{height:118px;margin:11px 0 0 9px;border-radius:7px}
 #inv-panel .ip-hero i{inset:0 0 32px}
 #inv-panel .ip-fav{flex-direction:row;inset:auto 0 0;justify-content:center;gap:5px}
 #inv-panel[data-shop-mode=bag] .iv-act .ip-fav button{width:38px;min-height:34px}
 #inv-panel .ip-body h2{font-size:21px;margin:3px 0}
 #inv-panel .ip-body{padding:10px 10px 0}
 #inv-panel .ip-body p,#inv-panel .ip-body .ip-small{font-size:11.5px;line-height:1.32;margin-top:5px}
 #inv-panel .ip-stats{margin:6px 0 0;padding:5px 0}
 #inv-panel .ip-stats strong{font-size:11.5px}
 #inv-panel .ip-tier,#inv-panel .ip-stats span{font-size:9px}
 #inv-panel .ip-facts{font-size:11px}
 #inv-panel .ip-actions{padding:10px 10px 0;grid-template-columns:repeat(3,minmax(0,1fr))}
 #inv-panel[data-shop-mode=bag] .iv-act button{min-height:38px;font-size:12px}
 #inv-panel[data-shop-mode=bag] .iv-act .ip-primary{min-height:39px}
 #inv-panel .ip-blank{display:none}
 #inv-panel .ip-actions [data-a=level],#inv-panel .ip-actions [data-a=parrotupgrade]{font-size:11px}
 #inv-panel[data-shop-mode=bag] .iv-tabs button{min-height:39px;gap:3px;font-size:9px}
 #inv-panel[data-shop-mode=bag] .iv-slot span{font-size:10px}
 #inv-panel[data-shop-mode=bag] .iv-eqs .iv-slot{height:55px}
 #inv-panel[data-shop-mode=bag] .iv-eqslot u{bottom:3px;font-size:7.5px}
 #inv-panel .ip-find input{font-size:16px}
 #inv-panel .ip-hero .ip-rose{height:86%;inset:-6% 0}
}
@media(max-width:390px),(max-width:692px) and (max-height:509px){
 #inv-panel .ip-brand,#inv-panel .iv-slots span{display:none}
 #inv-panel[data-shop-mode=bag] .iv-eqslot u{font-size:7px}
 #inv-panel .ip-find .ip-ico{display:none}
 #inv-panel .ip-find input{font-size:14px}
 #inv-panel .ip-body h2{font-size:18px}
 #inv-panel .ip-stats span{font-size:8px}
 #inv-panel .ip-stats strong{font-size:10px}
 #inv-panel .ip-actions{gap:5px}
 #inv-panel .ip-count span{display:none}
 #inv-panel[data-shop-mode=bag] .iv-tabs button{font-size:8px}
}
@media(max-width:540px) and (max-height:450px){
 #inv-panel[data-shop-mode=bag] .iv-box{display:flex;overflow-y:auto}
 #inv-panel[data-shop-mode=bag] .iv-grid{flex:1 0 115px}
 #inv-panel[data-shop-mode=bag] .iv-act{min-height:100px}
}
@media(prefers-reduced-motion:no-preference) and (hover:hover){
 #inv-panel .iv-slot img{transition:transform .16s}
 #inv-panel .iv-slot:hover img{transform:scale(1.07)}
}

#inv-panel[data-show-companion=false] .iv-pilly-companion{display:none}
#inv-panel .iv-act .iv-guide{display:block;margin:10px 20px 0;border-top:1px solid var(--line);padding-top:4px;font:600 13px/1.4 var(--body);color:var(--gold)}
#inv-panel .iv-act .iv-guide p{color:var(--dim);font:500 12px/1.4 var(--body)}
#inv-panel .iv-act .iv-guide summary{padding:9px 0}
#inv-panel .iv-act .iv-guide article{background:linear-gradient(120deg,#263940,#14242b);border:1px solid #526168}
#inv-panel .iv-act .iv-guide article span{color:#c0d3d3}
#inv-panel .iv-act .ip-actions .iv-relic-note{font:500 12px/1.35 var(--body);color:var(--dim)}
#inv-panel .iv-slot .iv-rk{z-index:1;pointer-events:none}
#inv-panel .iv-slot b:empty{display:none}
#inv-panel .ip-actions [data-a=drop]:last-child:nth-child(even){grid-column:1/-1}
#inv-panel .iv-slot[data-acc=horn] u{white-space:normal}
#inv-panel .ip-actions .iv-note b{font-weight:650}
#inv-panel .ip-stats+.ip-small{text-transform:capitalize}
#inv-panel .ip-body p.ip-small:empty{display:none}
@media(max-width:710px) and (min-height:510px),(max-width:540px){
 #inv-panel .ip-actions{grid-template-columns:repeat(3,minmax(0,1fr))}
 #inv-panel .ip-actions [data-a=drop]:last-child:nth-child(even){grid-column:auto}
 #inv-panel .ip-body .ip-stats~p:not(.ip-small){display:none}
 #inv-panel .ip-body .ip-stats~p.ip-locknote{display:block}
 #inv-panel .iv-act .iv-guide{margin-inline:10px}
 #inv-panel[data-shop-mode=bag] .iv-act .ip-primary{min-height:38px}
}
@media(max-height:490px) and (min-width:541px){
 #inv-panel .ip-hero{height:88px}
 #inv-panel .ip-fav{flex-direction:row;right:6px;top:5px}
 #inv-panel .ip-body .ip-stats~p:not(.ip-small){display:none}
 #inv-panel .ip-body .ip-stats~p.ip-locknote{display:block}
 #inv-panel .ip-body{padding-top:7px}
 #inv-panel .ip-stats{padding-block:5px;margin-top:6px}
 #inv-panel .ip-body h2{font-size:19px;margin:2px 0}
 #inv-panel .ip-actions{padding-top:9px}
 #inv-panel[data-shop-mode=bag] .iv-act .ip-primary{min-height:36px}
 #inv-panel .ip-hero i{inset:3% 24% 3% 8%}
 #inv-panel .ip-hero .ip-rose{left:-8%}
}

#inv-panel .iv-box:focus{outline:none}
#inv-panel .ip-actions.ip-weapon{grid-template-columns:repeat(3,minmax(0,1fr))}
#inv-panel .ip-actions.ip-weapon [data-a=drop]{grid-column:auto}
#inv-panel .ip-actions.ip-weapon [data-a=salvage]{grid-row:auto;grid-column:1/-1}
#inv-panel .ip-actions.ip-weapon button:not([data-a]):disabled{grid-column:1/-1}
#inv-panel .ip-actions.ip-weapon .ip-primary{grid-column:1/-1}
#inv-panel .ip-actions.ip-weapon:has([data-a=salvage]){grid-template-columns:repeat(2,minmax(0,1fr))}
#inv-panel .ip-actions.ip-weapon:has([data-a=salvage]) [data-a=drop]{grid-column:1/-1}
#inv-panel .iv-act .ip-actions [data-a=drop]{white-space:nowrap}
#inv-panel .ip-fav button[aria-pressed=true] svg{stroke-width:2}
`;
