/**
 * title.js - what the example screens say where the logo goes. Before the game has a name that is GAME TITLE: one flat colour, six ways of
 * drawing it (single colour), or a designed one in the style of the menus (limited and full). Once a logo is picked, it is the logo.
 */
import { C } from './colour.js';
import { S } from './now.js';

export const TITLE = (() => {
  let pen, uid = 0; const ctx = () => (pen ||= document.createElement('canvas').getContext('2d'));
  const LOOKS = { block: 'Heavy block', brush: 'Rough brush', pixel: 'Pixel', tall: 'Tall and narrow', stamp: 'Worn stamp', thin: 'Thin and wide' };
  const usual = { historic: 'block', scifi: 'thin', clean: 'tall', playful: 'brush' };
  const look = () => (LOOKS[S.titleLook()] ? S.titleLook() : usual[S.skin()] || 'block');
  const wide = (font, t, gap = 0) => { const x = ctx(); x.font = font; return (x.measureText(t)?.width || t.length * 60) + gap * (t.length - 1); };
  const box = (w, h, inner, defs = '') => `<svg class="logo gt" viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}" role="img" aria-label="GAME TITLE"><defs>${defs}</defs>${inner}</svg>`;
  /* A line of words, centred on x, letters placed by hand so every browser spaces them the same. */
  const line = (t, x, y, font, a = '', gap = 0) => { const W = wide(font, t, gap); let at = x - W / 2; return `<g style="font:${font}" ${a}>${[...t].map((c) => { const q = `<text x="${at.toFixed(1)}" y="${y}">${c === ' ' ? '' : c}</text>`; at += wide(font, c) + gap; return q; }).join('')}</g>`; };
  /* Heavy block: letters cut by hand from solid slabs. The two rows make one shape, taller at its ends. */
  const CUT = { G: [86, [[14, 0, 86, 0, 80, 28, 30, 28, 30, 73, 57, 73, 57, 63, 44, 63, 44, 41, 86, 41, 86, 100, 14, 100, 0, 86, 0, 14]]], A: [92, [[19, 0, 73, 0, 92, 100, 61, 100, 58, 82, 34, 82, 31, 100, 0, 100], [43, 27, 49, 27, 54, 58, 38, 58]]], M: [114, [[0, 0, 34, 0, 57, 38, 80, 0, 114, 0, 114, 100, 83, 100, 83, 52, 65, 84, 49, 84, 31, 52, 31, 100, 0, 100]]], E: [74, [[0, 0, 74, 0, 68, 27, 31, 27, 31, 37, 64, 37, 59, 62, 31, 62, 31, 73, 74, 73, 74, 100, 0, 100]]], T: [82, [[0, 0, 82, 0, 76, 29, 57, 29, 57, 100, 26, 100, 26, 29, 6, 29]]], I: [31, [[0, 0, 31, 0, 31, 100, 0, 100]]], L: [70, [[0, 0, 31, 0, 31, 71, 70, 71, 64, 100, 0, 100]]] };
  function slab(t, W, y, up, down) { const own = [...t].reduce((a, c) => a + CUT[c][0], 0), g = 9, k = (W - g * (t.length - 1)) / own; let x = 0; return [...t].map((c) => { const [w, ps] = CUT[c], d = ps.map((p) => { let q = ''; for (let n = 0; n < p.length; n += 2) { const X = x + p[n] * k, v = p[n + 1] / 100, e = ((X - W / 2) / (W / 2)) ** 2; q += `${n ? 'L' : 'M'}${(X + 10).toFixed(1)} ${(y + v * 130 - (1 - v) * up * e + v * down * e).toFixed(1)}`; } return q + 'Z'; }).join(''); x += w * k + g; return `<path fill-rule="evenodd" d="${d}"/>`; }).join(''); }
  function single(k, c, short) {
    const ALL = short ? 'GAME' : 'GAME TITLE', All = short ? 'Game' : 'Game Title';
    const id = 'gt' + (++uid), F = `fill="${c}"`;
    if (k === 'block') return box(500, short ? 176 : 334, `<g ${F}>${short ? slab('GAME', 480, 34, 26, 8) : slab('GAME', 480, 34, 28, 0) + slab('TITLE', 480, 174, 0, 24)}</g>`);
    if (k === 'pixel') { const f = "120px 'Press Start 2P', monospace", w = wide(f, 'GAME') * 1.25 + 30; return box(w, short ? 150 : 300, `<g transform="scale(1.25)">${line('GAME', w / 2.5, 118, f, F)}</g>${short ? '' : line('TITLE', w / 2, 285, f, F)}`); }
    if (k === 'tall') { const f = "120px Anton, sans-serif", w = wide(f, ALL, 16) + 30; return box(w, 285, `<g transform="scale(1 2.05)">${line(ALL, w / 2, 126, f, F, 16)}</g>`); }
    if (k === 'stamp') { const f = "150px 'Black Ops One', sans-serif", w = wide(f, ALL) + 110; return box(w, 260, `<g filter="url(#${id})" transform="rotate(-2 ${w / 2} 130)"><rect x="14" y="26" width="${w - 28}" height="206" rx="10" fill="none" stroke="${c}" stroke-width="12"/>${line(ALL, w / 2, 184, f, F)}</g>`, `<filter id="${id}" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".035 .05" numOctaves="4" seed="8" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -13 0 0 7.6" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>`); }
    if (k === 'thin') { const f = "200 96px Inter, sans-serif", w = wide(f, ALL, 58) + 30; return box(w, 120, line(ALL, w / 2, 94, f, F, 58)); }
    const f = "210px 'Permanent Marker', cursive", w = wide(f, 'TITLE') + 90; return box(w, short ? 190 : 370, `<g filter="url(#${id})" transform="rotate(-5 ${w / 2} 180)">${line('GAME', w / 2 - 14, 178, f, F)}${short ? '' : line('TITLE', w / 2 + 10, 342, f, F)}</g>`, `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".01 .13" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" result="d"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -12 0 0 0 8.9" result="m"/><feComposite in="d" in2="m" operator="in"/></filter>`);
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const readable = (R) => (C.contrast(R.light, R.dark) > 4 ? R.light : '#FFFFFF');
  function now() {
    const logo = S.logo(); if (logo.src) return `<img class="logo art${logo.ink ? ' ink' : ''}" src="${esc(logo.src)}" alt="${esc(logo.name)}">`; if (logo.svg) return logo.svg;
    const R = S.roles(); if (S.palType() === 'single') return single(look(), readable(R));
    const src = S.titleArt(); return S.palType() === 'full' ? `<img class="logo art" src="${esc(src)}" alt="GAME TITLE">` : `<canvas class="logo art" data-src="${esc(src)}" data-c="${S.pal().c.join()}" data-logo="1" data-w="720" role="img" aria-label="GAME TITLE"></canvas>`;
  }
  return { LOOKS, look, now, single };
})();
