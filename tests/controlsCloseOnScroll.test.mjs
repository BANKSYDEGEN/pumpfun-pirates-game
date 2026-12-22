import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const text=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('the controls modal close belongs to its stationary header, outside the scroll content',()=>{
 const html=text('index.html'), controls=html.slice(html.indexOf('<div id="ctl-ov"'), html.indexOf('<div id="title"'));
 assert.match(controls,/aria-labelledby="ctl-h"/);
 assert.match(controls,/<header class="ctl-head"><h3 id="ctl-h">[^<]+<\/h3><button id="ctl-close"[^>]+aria-label="Close"[^>]*>[^<]+<\/button><\/header>\s*<div id="ctl-body"><\/div>/);
 const css=text('css/style.css');
 assert.match(css,/\.ctl-card \{[^}]*display: flex; flex-direction: column; overflow: hidden;/);
 assert.match(css,/\.ctl-card \.ctl-head \{[^}]*flex: 0 0 auto;/);
 assert.match(css,/\.ctl-card #ctl-body \{[^}]*min-height: 0; overflow-y: auto;[^}]*touch-action: pan-y;/);
 assert.match(css,/\.ctl-card \.ctl-head \.faq-x \{[^}]*position: static;[^}]*min-width: 44px; min-height: 44px;/);
 assert.match(css,/\.ctl-card #ctl-body \.ctl-key \{[^}]*min-width: min\(92px,100%\); max-width: 100%;/);
});
