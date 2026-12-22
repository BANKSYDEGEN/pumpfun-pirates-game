// Scoped to both storage locations. The two source panes become tabs in portrait.
export const storageStyle=`
#hs-panel{--gold:var(--chrome-caption);--dim:var(--chrome-muted);--paper:var(--chrome-ink);--teal:#78d8c1;--line:#304349;--body:system-ui,-apple-system,"Segoe UI",sans-serif;--serif:Georgia,"Times New Roman",serif;position:fixed;inset:0;z-index:64;display:none;align-items:center;justify-content:center;background:radial-gradient(ellipse at 65% 35%,#091b265a,#01090ed9),#0414194f;color:var(--paper);font:500 13px/1.4 var(--body);overscroll-behavior:contain;touch-action:manipulation;user-select:none;-webkit-user-select:none}
#hs-panel.on{display:flex}
#hs-panel *,#hs-panel *::before,#hs-panel *::after{box-sizing:border-box}
#hs-panel [hidden]{display:none!important}
#hs-panel .hs-box{--pad:21px;position:relative;width:min(1120px,calc(100vw - 48px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px)));height:min(796px,91vh);height:min(796px,calc(100dvh - 68px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px)));display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;grid-template-columns:minmax(0,1fr);overflow:hidden;background:radial-gradient(ellipse at 14% -20%,#1d363f80,transparent 70%),linear-gradient(120deg,#101e25,#0c181f);border:1px solid #997f52;border-radius:14px;box-shadow:0 30px 90px #0009,0 0 0 4px #081116d9,0 0 0 5px #ae966550;outline:none}
#hs-panel button,#hs-panel input,#hs-panel select{display:flex;align-items:center;justify-content:center;gap:6px;min-width:0;padding:0;margin:0;border:0;border-radius:0;background:none;font:inherit;color:inherit;letter-spacing:normal;text-shadow:none;text-transform:none;cursor:pointer;touch-action:manipulation;box-shadow:none}
#hs-panel button:disabled{opacity:.46;cursor:default}
#hs-panel input,#hs-panel select{height:100%;color-scheme:dark}
#hs-panel input{cursor:text;user-select:text;-webkit-user-select:text;width:100%}
#hs-panel input::placeholder{color:#91a7ae}
#hs-panel button:focus-visible,#hs-panel input:focus-visible,#hs-panel select:focus-visible{outline:2px solid #ffdc88;outline-offset:1px}
#hs-panel .ip-ico{width:18px;height:18px;flex:none;display:inline-block;vertical-align:middle;pointer-events:none}
#hs-panel .hs-head{display:flex;align-items:center;gap:12px;min-height:76px;padding:0 var(--pad);border-bottom:1px solid var(--chrome-divider);background:linear-gradient(95deg,#263939,#182b30 45%,#101e24)}
#hs-panel .hs-view{flex:1;min-width:0;display:grid;place-items:center;overflow:hidden;align-self:stretch;position:relative}
#hs-panel .hs-horizon{position:absolute;inset:auto auto 0;max-width:100%;height:100%;opacity:.56;color:#dbbd88;mask-image:linear-gradient(90deg,transparent,#000 26%,#000 74%,transparent)}
#hs-panel .hs-emblem .ip-ico{width:32px;height:32px;color:var(--gold);stroke-width:1.35}
#hs-panel .hs-label{display:flex;flex-direction:column;gap:4px;min-width:0}
#hs-panel .hs-label span{font:normal 29px/1 var(--serif);white-space:nowrap}
#hs-panel .hs-label small,#hs-panel .hs-focus small{font:700 10px/1.2 var(--body);text-transform:uppercase;letter-spacing:.14em;color:var(--gold);text-overflow:ellipsis;white-space:nowrap;overflow:hidden}
#hs-panel .hs-money{display:flex;align-items:center;gap:6px;color:var(--gold);font-weight:700;white-space:nowrap}
#hs-panel .hs-money small{font:500 12px/1 var(--body);color:var(--dim)}
#hs-panel .hs-money .ip-ico{color:#ffdc82;fill:#a87527}
#hs-panel .hs-head button,#hs-panel .hs-foot button,#hs-panel .hs-message button{font-weight:650;line-height:1;min-height:38px;padding:0 12px;border-radius:var(--action-radius,9px);border:1px solid var(--action-line,#40575d);background:linear-gradient(145deg,#233941,#192d33);white-space:nowrap}
#hs-panel .hs-head button{background:#0a191d77;color:#c7d9da;width:38px}
#hs-panel .hs-head .hs-x .ip-ico{width:24px;height:24px}
#hs-panel .hs-head [data-a=upgrade]{color:var(--gold);border-color:#a0834a94;gap:4px;width:auto;font-size:12px}
#hs-panel .hs-head [data-a=upgrade] .ip-ico{width:15px;height:15px}
#hs-panel [data-status=loading] :is(.hs-tools,.hs-cols,.hs-foot,.hs-head button:not(.hs-x)),#hs-panel [data-status=error] :is(.hs-tools,.hs-cols,.hs-foot,.hs-head button:not(.hs-x)){display:none}
#hs-panel .hs-message{grid-row:2/-1;align-self:center;display:flex;flex-direction:column;align-items:center;gap:20px;padding:24px;text-align:center}
#hs-panel .hs-tools{display:grid;grid-template-columns:minmax(135px,1fr) auto minmax(auto,65%);align-items:center;padding:12px var(--pad);gap:12px;border-bottom:1px solid var(--line)}
#hs-panel .hs-tools label{display:flex;align-items:center;gap:8px;min-width:0;background:#0a161e;border:1px solid #41565b;border-radius:7px;height:40px;padding:0 11px;color:#ebf2f1}
#hs-panel .hs-tools label .ip-ico{color:var(--dim)}
#hs-panel .hs-tools label:focus-within{border-color:#dfc38f}
#hs-panel .hs-tools label :focus-visible{outline:none}
#hs-panel .hs-tools option{color:#fff;background:#132831}
#hs-panel .hs-filters{display:flex;justify-content:space-between;align-self:stretch;overflow-x:auto;scrollbar-width:none;min-width:0}
#hs-panel .hs-filters::-webkit-scrollbar{display:none}
#hs-panel .hs-filters button{flex:none;gap:6px;min-height:40px;border-bottom:2px solid transparent;font:600 12px/1 var(--body);color:var(--dim);padding:0 10px}
#hs-panel .hs-filters button.on{border-color:var(--gold);color:#f9d698;background:linear-gradient(0deg,#e4b35611,transparent)}
#hs-panel .hs-filters button:focus-visible{outline-offset:-2px}
#hs-panel .hs-filters .ip-ico{width:16px;height:16px}
#hs-panel .hs-cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));min-height:0}
#hs-panel .hs-col{display:grid;min-height:0;grid-template-rows:auto minmax(0,1fr);grid-template-columns:minmax(0,1fr)}
#hs-panel .hs-col+.hs-col{border-left:1px solid #a0885677;background:linear-gradient(165deg,#16303355,transparent 85%)}
#hs-panel .hs-col.hs-drop{outline:2px dashed var(--gold);outline-offset:-3px;background-color:#bc99441a}
#hs-panel .hs-pane-head{font:normal 22px/1.25 var(--serif);justify-content:flex-start;padding:15px var(--pad) 4px;gap:9px;color:#f2e9da;position:relative}
#hs-panel .hs-pane-head .ip-ico{width:21px;height:21px;color:var(--gold)}
#hs-panel .hs-pane-head .hs-cap{margin-left:auto;color:#d7e3e1;font:650 12px/1 var(--body);white-space:nowrap}
#hs-panel .hs-pane-head i{display:block;width:78px;height:5px;background:#334750;overflow:hidden;border-radius:4px}
#hs-panel .hs-pane-head i::before{content:'';display:block;width:var(--usage);height:100%;background:linear-gradient(90deg,#c49d59,#ffdc82)}
#hs-panel .hs-pane-head.full i::before{background:#f19a75}
#hs-panel .hs-pane-head.full small{color:#ffb395}
#hs-panel .hs-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));grid-auto-rows:106px;gap:9px;padding:12px var(--pad) 18px;align-content:start;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#506467 #0b171b;touch-action:pan-y;scroll-padding:10px;-webkit-overflow-scrolling:touch}
#hs-panel .hs-slot{--tier:#789097;display:flex;flex-direction:column;position:relative;min-width:0;min-height:0;align-items:center;justify-content:center;gap:0;overflow:hidden;border:1px solid #394f59;border-radius:8px;padding:5px 4px 6px;box-shadow:inset 0 1px 1px #fff1;background:linear-gradient(145deg,#20323a,#14252c);background:radial-gradient(ellipse at 50% 82%,color-mix(in srgb,var(--tier) 12%,transparent),transparent 82%),linear-gradient(145deg,#20323a,#14242d);cursor:pointer;touch-action:pan-y;-webkit-touch-callout:none}
#hs-panel .hs-slot[data-item]::after{content:'';position:absolute;width:36%;border-radius:3px;height:2px;bottom:0;background:var(--tier)}
#hs-panel .hs-slot.sel{border-color:#efca85;box-shadow:inset 0 0 0 1px #e6bf7d,0 0 12px #dca14e25;background:radial-gradient(ellipse at 50% 60%,#685232,#302c22)}
#hs-panel .hs-slot.hs-empty-slot{box-shadow:none;border:1px dashed #293c46;background:#08141a55;cursor:default}
#hs-panel .hs-slot.hs-empty-slot::after{content:'';width:7px;height:7px;border:1px solid #364751;transform:rotate(45deg)}
#hs-panel .hs-slot.hs-from{opacity:.42}
#hs-panel .hs-slot i,#hs-panel .hs-focus i,#hs-panel .hs-ghost{display:grid;place-items:center;font:normal 28px/1 var(--body);pointer-events:none;width:100%;height:100%;min-height:0}
#hs-panel .hs-slot img,#hs-panel .hs-focus img,#hs-panel .hs-ghost img{width:100%;height:100%;object-fit:contain;min-height:0;min-width:0;filter:drop-shadow(0 3px 3px #0007);pointer-events:none}
#hs-panel .hs-ghost{position:fixed;top:0;left:0;width:58px;height:58px;border:1px solid var(--gold);border-radius:8px;z-index:4;background:#0c1a23bf}
#hs-panel .hs-slot span{width:100%;flex:none;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere;text-transform:capitalize;color:#ebefeb;font:600 11px/1.2 var(--body);height:2.4em;text-align:center}
#hs-panel .hs-slot b{position:absolute;right:4px;top:4px;border-radius:4px;color:#fff7da;background:#0c1a21d9;padding:1px 4px;font:700 11px/1.2 var(--body)}
#hs-panel .hs-slot .hs-badge{left:3px;right:auto;padding:2px;color:var(--gold)}
#hs-panel .hs-slot .hs-badge svg{width:13px;height:13px;fill:#664b22}
#hs-panel .hs-slot .hs-accpip,#hs-panel .hs-slot .hs-lock{top:auto;bottom:33px;right:auto;font-size:9px;color:#d9fdf4}
#hs-panel .hs-empty{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:9px;grid-column:1/-1;color:var(--dim);text-align:center;padding:8px 0;width:100%}
#hs-panel .hs-empty button{color:var(--gold);text-decoration:underline;padding:8px}
#hs-panel .hs-foot{display:flex;align-items:center;gap:18px;padding:14px var(--pad);border-top:1px solid #a48e5966;min-height:114px;background:linear-gradient(99deg,#192f35,#12222b)}
#hs-panel .hs-focus{display:flex;align-items:center;gap:16px;min-width:0;flex:1}
#hs-panel .hs-focus>div{display:flex;flex-direction:column;gap:4px;min-width:0}
#hs-panel .hs-focus i{position:relative;width:90px;height:84px;padding:6px;flex:none;isolation:isolate;background:radial-gradient(ellipse at center,#385157,#13242a);background:radial-gradient(ellipse at center,color-mix(in srgb,var(--tier) 20%,#24363a),transparent 76%)}
#hs-panel .hs-focus i::before,#hs-panel .hs-focus i::after{content:'';position:absolute;inset:3px 6px;border-radius:50%;border:1px solid var(--tier);opacity:.26;z-index:-1}
#hs-panel .hs-focus i::after{inset:8px 11px;border:3px dotted var(--tier)}
#hs-panel .hs-focus small{letter-spacing:.1em;color:var(--tier)}
#hs-panel .hs-focus strong,#hs-panel .hs-confirm strong{font:normal 23px/1.2 var(--serif);text-transform:capitalize}
#hs-panel .hs-focus strong,#hs-panel .hs-preview{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#hs-panel .hs-preview,#hs-panel .hs-confirm span{font-size:12px;color:var(--dim)}
#hs-panel .hs-controls,#hs-panel .hs-numbers,#hs-panel .hs-confirm{display:flex;align-items:center;gap:6px;min-width:0}
#hs-panel .hs-confirm{flex:1;flex-direction:column;align-items:flex-start}
#hs-panel .hs-confirm strong{text-transform:none}
#hs-panel .hs-numbers{background:#0a171e;border:1px solid #425a61;gap:0;border-radius:7px}
#hs-panel .hs-numbers button{padding:0;width:36px;min-height:38px;border:none;background:none;color:var(--gold)}
#hs-panel .hs-numbers input{width:56px;text-align:center;font-size:15px;font-weight:700;height:36px;appearance:textfield;-moz-appearance:textfield}
#hs-panel input::-webkit-outer-spin-button,#hs-panel input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
#hs-panel .hs-foot .hs-main{width:186px;min-height:46px;font-size:14px;font-weight:750;gap:9px;background:linear-gradient(180deg,#f2d59d,#dbaf69);border:1px solid #ffe0a4;color:#211e15}
#hs-panel .hs-blocked{display:flex;gap:8px;align-items:center;color:var(--gold);font-size:13px;max-width:52%}
#hs-panel .hs-notice{position:absolute;top:9px;left:50%;transform:translateX(-50%);z-index:5;max-width:90%;pointer-events:none;background:#132b32;color:#96e8cf;border:1px solid #78d8c177;padding:10px 15px;font:600 13px/1.4 var(--body);border-radius:7px;box-shadow:0 4px 12px #0008;text-align:center}
#hs-panel .hs-alert{color:#ffbaa1;border-color:#f99e825e}
#hs-panel [aria-busy=true] :is(.hs-tools,.hs-cols,.hs-foot,.hs-head button:not(.hs-x)){pointer-events:none;opacity:.76}
@media(hover:hover){#hs-panel button:not(:disabled):hover{filter:brightness(1.2);border-color:#a8966d;color:#ffdfa0}#hs-panel .hs-main:not(:disabled):hover{filter:brightness(1.08);color:#211e15}}

@media(max-width:1080px){
 #hs-panel .hs-box{--pad:15px}
 #hs-panel .hs-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
 #hs-panel .hs-tools{gap:9px}
 #hs-panel .hs-filters button{padding:0 7px;font-size:11.5px}
 #hs-panel .hs-foot{gap:12px}
 #hs-panel .hs-focus{gap:10px}
 #hs-panel .hs-foot .hs-main{width:154px}
}
@media(max-width:910px){
 #hs-panel .hs-box{--pad:12px;width:calc(100vw - 26px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px));height:95vh;height:calc(100dvh - 30px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px))}
 #hs-panel .hs-head{gap:9px;min-height:63px}
 #hs-panel .hs-label span{font-size:24px}
 #hs-panel .hs-head [data-a=upgrade] span,#hs-panel .hs-money small{display:none}
 #hs-panel .hs-tools{grid-template-columns:minmax(0,1fr) minmax(140px,32%);padding:10px var(--pad) 0;gap:5px 10px}
 #hs-panel .hs-filters{grid-column:1/-1}
 #hs-panel .hs-filters button{font-size:12px}
 #hs-panel .hs-grid{grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:94px;gap:7px}
 #hs-panel .hs-pane-head{font-size:20px;gap:6px}
 #hs-panel .hs-pane-head i{width:50px}
 #hs-panel .hs-focus i{width:64px;height:60px}
 #hs-panel .hs-focus strong,#hs-panel .hs-confirm strong{font-size:19px}
 #hs-panel .hs-foot{min-height:94px;padding:12px var(--pad);gap:9px}
 #hs-panel .hs-foot button{padding:0 8px}
 #hs-panel .hs-controls{gap:5px}
 #hs-panel .hs-foot .hs-main{font-size:13px;width:145px;gap:5px}
 #hs-panel .hs-numbers button{width:32px}
 #hs-panel .hs-numbers input{width:44px}
}
@media(max-width:760px){
 #hs-panel .hs-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
 #hs-panel .hs-focus i{display:none}
 #hs-panel .hs-pane-head{font-size:18px}
 #hs-panel .hs-head [data-a=upgrade]{padding:0 7px}
 #hs-panel .hs-filters button{padding:0 6px}
}
@media(max-width:640px) and (orientation:portrait),(max-width:500px){
 #hs-panel .hs-box{--pad:10px;width:calc(100vw - 14px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px));height:calc(100vh - 28px);height:calc(100dvh - 28px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));border-radius:10px}
 #hs-panel .hs-head{min-height:56px;gap:6px}
 #hs-panel .hs-head button{width:33px;min-height:35px}
 #hs-panel .hs-head [data-a=upgrade]{gap:1px;font-size:11px;padding:0 5px}
 #hs-panel .hs-emblem,#hs-panel .hs-view,#hs-panel .hs-head:has([data-a=upgrade]:not([hidden])) .hs-money{display:none}
 #hs-panel .hs-head [data-a=upgrade] .ip-ico{width:12px;height:12px}
 #hs-panel .hs-label{margin-right:auto;gap:2px}
 #hs-panel .hs-label span{font-size:21px;white-space:normal}
 #hs-panel .hs-label small{font-size:8.5px}
 #hs-panel .hs-tools{padding:8px var(--pad) 0;gap:4px 6px;grid-template-columns:minmax(0,1fr) auto}
 #hs-panel .hs-tools label{padding:0 7px;gap:5px;height:36px}
 #hs-panel .hs-tools .hs-filters button{flex:1;gap:3px;flex-direction:column;font-size:10px;padding:0 2px;min-height:41px}
 #hs-panel .hs-tools input,#hs-panel .hs-tools select,#hs-panel .hs-numbers input{font-size:16px}
 #hs-panel .hs-tools input::placeholder{font-size:13px}
 #hs-panel .hs-tools select{max-width:130px}
 #hs-panel .hs-tools [data-sort]{font-size:13px}
 #hs-panel .hs-cols{grid-template-rows:auto minmax(0,1fr)}
 #hs-panel .hs-col{display:contents}
 #hs-panel .hs-pane-head{grid-row:1;padding:0 var(--pad);min-height:44px;font:600 12px/1 var(--body);gap:5px;color:var(--dim);white-space:nowrap;border-bottom:1px solid var(--line)}
 #hs-panel .hs-pane-head .ip-ico{width:16px;height:16px;color:inherit}
 #hs-panel .hs-pane-head .hs-cap{font-size:10px;color:inherit}
 #hs-panel .hs-pane-head[aria-pressed=true]{color:var(--gold);background:#28474688}
 #hs-panel .hs-pane-head i{position:absolute;left:var(--pad);right:var(--pad);width:auto;bottom:4px;height:2px}
 #hs-panel .hs-grid{grid-column:1/-1;grid-row:2;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:94px;gap:6px;padding:9px var(--pad)}
 #hs-panel [data-side=bag] [data-chest],#hs-panel [data-side=chest] [data-bag]{display:none}
 #hs-panel .hs-slot span{font-size:10px}
 #hs-panel .hs-slot b{font-size:10px}
 #hs-panel .hs-slot .hs-lock,#hs-panel .hs-slot .hs-accpip{font-size:8px}
 #hs-panel .hs-foot{display:grid;grid-template-columns:minmax(0,1fr) auto;min-height:116px;padding:9px var(--pad);gap:8px;align-content:center}
 #hs-panel .hs-focus,#hs-panel .hs-confirm,#hs-panel .hs-blocked{grid-column:1/-1;max-width:none}
 #hs-panel .hs-focus i{display:grid;flex:none;width:56px;height:52px}
 #hs-panel .hs-focus>div{gap:2px}
 #hs-panel .hs-focus small{font-size:9px}
 #hs-panel .hs-preview,#hs-panel .hs-confirm span{font-size:11px}
 #hs-panel .hs-foot .hs-main{min-height:41px;width:100%;padding:0 6px;font-size:12px}
 #hs-panel .hs-focus+.hs-main{grid-column:1/-1}
 #hs-panel .hs-controls{gap:4px}
 #hs-panel .hs-controls button{padding:0 7px;font-size:12px;min-height:38px}
 #hs-panel .hs-controls .hs-numbers button{padding:0;width:29px;flex:none}
 #hs-panel .hs-numbers input{width:40px}
 #hs-panel .hs-blocked{font-size:12px;min-height:38px}
 #hs-panel .hs-notice{top:7px;width:max-content;font-size:12px}
}
@media(max-width:375px){
 #hs-panel .hs-box{--pad:8px}
 #hs-panel .hs-filters .ip-ico{width:15px;height:15px}
 #hs-panel .hs-pane-head .ip-ico,#hs-panel .hs-tools label:nth-child(2) .ip-ico{display:none}
 #hs-panel .hs-controls button{padding:0 5px;font-size:11px}
 #hs-panel .hs-controls .hs-numbers button{width:25px}
 #hs-panel .hs-foot .hs-main{font-size:11.5px}
 #hs-panel .hs-grid{grid-auto-rows:85px}
 #hs-panel .hs-label span{font-size:18px}
}
@media(max-height:590px){
 #hs-panel .hs-box{--pad:9px;width:calc(100vw - 18px - env(safe-area-inset-left,0px) - env(safe-area-inset-right,0px));height:calc(100vh - 16px);height:calc(100dvh - 16px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px))}
 #hs-panel .hs-head{min-height:44px;gap:7px}
 #hs-panel .hs-head button,#hs-panel .hs-controls button,#hs-panel .hs-foot button{min-height:32px}
 #hs-panel .hs-label span{font-size:19px}
 #hs-panel .hs-label small{font-size:8px}
 #hs-panel .hs-tools{padding:5px var(--pad) 0}
 #hs-panel .hs-tools label{height:33px}
 #hs-panel .hs-pane-head{font-size:14px;min-height:32px;padding-top:4px}
 #hs-panel .hs-grid{padding:6px var(--pad);grid-auto-rows:79px;gap:5px}
 #hs-panel .hs-slot span{font-size:10px}
 #hs-panel .hs-slot .hs-lock,#hs-panel .hs-slot .hs-accpip{bottom:29px}
 #hs-panel .hs-numbers input{height:32px}
 #hs-panel .hs-focus>div{gap:1px}
 #hs-panel .hs-focus strong{font-size:17px}
 #hs-panel .hs-foot{padding:6px var(--pad)}
}
@media(max-height:590px) and (min-width:501px) and (orientation:landscape){
 #hs-panel .hs-tools{padding:4px var(--pad);grid-template-columns:minmax(104px,1fr) auto minmax(0,1.8fr);gap:6px}
 #hs-panel .hs-tools label{padding:0 6px;gap:4px}
 #hs-panel .hs-tools label:nth-child(2) .ip-ico,#hs-panel .hs-focus i{display:none}
 #hs-panel .hs-filters{grid-column:auto}
 #hs-panel .hs-filters button{flex-direction:column;gap:2px;min-height:34px;font-size:9px;padding:0 3px}
 #hs-panel .hs-filters .ip-ico{width:14px;height:14px}
 #hs-panel .hs-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
 #hs-panel .hs-foot{min-height:68px;gap:7px}
 #hs-panel .hs-foot .hs-main{min-height:36px;width:136px;font-size:12px}
 #hs-panel .hs-preview,#hs-panel .hs-blocked{font-size:11px}
 #hs-panel .hs-focus small{font-size:9px}
 #hs-panel .hs-foot button{font-size:12px}
 #hs-panel .hs-focus{gap:0}
}
@media(max-width:640px) and (min-width:501px) and (orientation:landscape){
 #hs-panel .hs-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
 #hs-panel .hs-pane-head{gap:4px;font-size:13px}
 #hs-panel .hs-pane-head i{width:28px}
 #hs-panel .hs-head [data-a=upgrade]{font-size:11px}
 #hs-panel .hs-controls button{padding:0 5px}
 #hs-panel .hs-foot .hs-main{width:120px}
 #hs-panel .hs-numbers button{width:28px}
}
@media(max-height:420px) and (max-width:500px){
 #hs-panel .hs-box{overflow:auto;grid-template-rows:auto auto minmax(128px,1fr) auto}
}
`;
