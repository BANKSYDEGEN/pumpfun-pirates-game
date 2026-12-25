// Optional real item artwork; text-only controls keep the catalog's emoji.
import { itemImg } from './itemArt.js';
import { escHtml } from '../safe.js';
// Error events do not bubble, but the document capture phase handles icons
// in the inventory, item cards, toasts and the separately mounted give picker.
// The CSP remains unchanged; no inline JavaScript or executable data values.
export function itemIconFallbackAttrs(emoji, fallback='') {
  return `data-pfp-icon-emoji="${escHtml(emoji)}"${fallback?` data-pfp-icon-fallback="${escHtml(fallback)}"`:''}`;
}
if(typeof document!=='undefined')document.addEventListener('error',event=>{
  const image=event.target;
  if(image?.tagName!=='IMG'||!image.hasAttribute('data-pfp-icon-emoji'))return;
  const fallback=image.getAttribute('data-pfp-icon-fallback');
  if(fallback){image.removeAttribute('data-pfp-icon-fallback');image.src=fallback;return;}
  image.replaceWith(image.ownerDocument.createTextNode(image.getAttribute('data-pfp-icon-emoji')||'❔'));
},true);
export function itemIconHtml(info = {}, fallback = '❔', key = '') {
  const emoji = info.icon || fallback;
  const image = info.iconImage || (key ? itemImg(key, info) : '');
  if (!image) return escHtml(emoji);
  return `<img src="${escHtml(image)}" alt="" width="32" height="32" style="object-fit:contain;vertical-align:middle" loading="lazy" decoding="async" ${itemIconFallbackAttrs(emoji)}>`;
}
