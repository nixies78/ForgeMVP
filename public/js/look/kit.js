/** kit.js - one of the four menu styles, in a palette's colours, as a class on the page. */
import { C } from './colour.js';
import { KITS } from './kits-data.js';

export const KIT = (() => {
  const made = new Set(), B = { panel: 'dark', secondary: 'second', accent: 'accent', main: 'main', light: 'light', warning: 'main' };
  const shade = (hex, s) => { const c = C.rgb(hex); return C.hex(...c.map((v) => s < 0 ? v * (1 + s / 100) : v + (255 - v) * s / 100)); };
  /* A class holding this style's parts, drawn in these colours. */
  return function cls(skin, r) {
    const id = 'k' + skin + [r.dark, r.main, r.light, r.accent, r.second].join('').replace(/#/g, ''); if (made.has(id)) return id; made.add(id);
    const K = KITS[skin], uri = (p, swap) => { const s = K.parts[p].replace(/\{(\w+):(-?\d+)\}/g, (_, q, n) => shade(r[p === 'reticle' && q !== 'panel' ? 'light' : swap && q === 'main' ? swap : B[q]], p === 'reticle' && q !== 'panel' ? 0 : +n)); return 'url("data:image/svg+xml,' + encodeURIComponent(s) + '")'; };
    const v = Object.keys(K.parts).filter((p) => p !== 'bar_fill').map((p) => '--k-' + p.replace('_', '') + ':' + uri(p)).concat(['main', 'accent', 'second', 'light'].map((c) => '--k-fill' + c[0] + ':' + uri('bar_fill', c)), Object.entries(K.slice).map(([p, n]) => '--s-' + p.replace('_', '') + ':' + n));
    const st = document.createElement('style'); st.textContent = '.' + id + '{' + v.join(';') + '}'; document.head.append(st); return id;
  };
})();
