// [pad-parity] An in-page confirm box (replaces window.confirm, which a gamepad can't drive on consoles / TV browsers).
// Buttons carry data-ok="yes" / "no" so js/gamepad.js focuses YES first, A picks, B / Esc = NO. Resolves true / false.
const CSS = `#pfp-dom-confirm{position:fixed;inset:0;z-index:100001;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(10,7,4,.72);font-family:'Just Another Hand',cursive}
#pfp-dom-confirm .dc-box{max-width:min(460px,94vw);background:#24160a;border:3px solid #ffcd77;border-radius:16px;padding:16px 18px;color:#f4e2bb;text-align:center}
#pfp-dom-confirm p{margin:0 0 14px;font:600 20px/1.25 system-ui,sans-serif}
#pfp-dom-confirm .dc-btns{display:flex;gap:10px}
#pfp-dom-confirm button{flex:1;font:28px 'Just Another Hand',cursive;min-height:50px;border-radius:12px;border:2px solid #ffcd77;background:#1a0f07;color:#f4e2bb;cursor:pointer}
#pfp-dom-confirm button[data-ok="yes"]{background:linear-gradient(#a0661a,#7a4a10);color:#fff}`;
export function domConfirm(message) {
  if (typeof document === 'undefined') return Promise.resolve(false);
  document.getElementById('pfp-dom-confirm')?.remove();
  return new Promise((resolve) => {
    if (!document.getElementById('pfp-dom-confirm-css')) { const st = document.createElement('style'); st.id = 'pfp-dom-confirm-css'; st.textContent = CSS; document.head.appendChild(st); }
    const ov = document.createElement('div'); ov.id = 'pfp-dom-confirm'; ov.setAttribute('role', 'alertdialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = '<div class="dc-box"><p></p><div class="dc-btns"><button type="button" data-ok="no">CANCEL</button><button type="button" data-ok="yes">YES</button></div></div>';
    ov.querySelector('p').textContent = String(message || '');
    let done = false; const fin = (v) => { if (done) return; done = true; removeEventListener('keydown', onKey, true); ov.remove(); resolve(v); };
    const onKey = (e) => { if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); fin(false); } };
    addEventListener('keydown', onKey, true);
    ov.addEventListener('click', (e) => { const b = e.target.closest?.('[data-ok]'); if (b) fin(b.dataset.ok === 'yes'); else if (e.target === ov) fin(false); });
    document.body.appendChild(ov);
  });
}
