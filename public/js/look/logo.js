/**
 * logo.js - a logo made of lettering, drawn letter by letter as SVG in the page. It costs nothing and works everywhere, so it is what the
 * Title and logo page offers where Forge can't draw pictures. nine() gives nine that really differ.
 */
import { C } from './colour.js';
import { I } from './icons.js';

export const LOGO = (() => {
  const FX = {
    outline: ['Bold outline', 'edge'], outline2: ['Second outline', 'edge'], depth: ['3D depth', 'edge'], shadow: ['Soft shadow', 'edge'],
    metal: ['Metal', 'fill'], fade: ['Two-colour fade', 'fill'], shine: ['Glossy shine', 'fill'], worn: ['Worn and chipped', 'fill'], colours: ['A colour for each letter', 'fill'], glow: ['Glow', 'fill'],
    tiles: ['Letters in blocks', 'shape'], bounce: ['Bouncy letters', 'shape'], wide: ['Wide spacing', 'shape'], caps: ['All capitals', 'shape'], plate: ['A badge behind', 'shape'],
    swap: ['Emblem as a letter', 'emblem'], top: ['Emblem above', 'emblem'],
  };
  let pen, uid = 0; const ctx = () => (pen ||= document.createElement('canvas').getContext('2d'));
  const M = {}; const widthOf = (font, t) => (M[font + '\n' + t] ??= (ctx().font = `100px "${font}", Impact, sans-serif`, ctx().measureText(t)?.width || t.length * 55)), capOf = (font) => (M[font + '\ncap'] ??= (ctx().font = `100px "${font}", Impact, sans-serif`, ctx().measureText('H')?.actualBoundingBoxAscent || 70));
  const forget = () => { for (const k in M) delete M[k]; };
  function lines(t) { const w = t.split(' '); if (w.length < 2 || t.length < 9) return [t]; let best = [t], b = 1e9; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), c = w.slice(i).join(' '), d = Math.abs(a.length - c.length); if (d < b) { b = d; best = [a, c]; } } return best; }
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function svg(o = {}) {
    const c = { font: 'Anton', fx: [], shape: 'straight', emblem: 'star', fill: 'light', edge: 'dark', thick: 5, deep: 6, tilt: 0, skin: 'clean', ...o }, R = o.roles, has = (f) => c.fx.includes(f), id = 'lg' + (++uid), cap = capOf(c.font), base = R[c.fill] || R.accent; let edge = R[c.edge] || R.dark; if (C.contrast(base, edge) < 1.35) edge = C.lum(base) > .4 ? R.dark : R.light;
    let name = String(o.name || '').trim() || 'Your game'; if (has('caps')) name = name.toUpperCase();
    const L = lines(name), gap = has('wide') ? 26 : has('tiles') ? 14 : has('outline2') ? c.thick * 1.6 : has('outline') || has('depth') ? c.thick * .7 : 0, cycle = [R.accent, R.main, R.second, R.hasSecond ? R.extra : R.light], G = [];
    const wide = L.map((t) => [...t].reduce((a, ch, i) => a + widthOf(c.font, ch) + (i ? gap : 0), 0)), big = Math.max(...wide); let y = 0, n = 0, swapped = false, seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, lh = cap + (has('tiles') ? 64 : 34) + (has('outline2') ? 14 : 0);
    const swapAt = has('swap') ? (() => { const all = L.join('\n'); for (const re of [/o/i, /[ae]/i, /[iut]/i]) { const i = all.search(re); if (i >= 0) return i; } return -1; })() : -1; let at = 0;
    L.forEach((t, li) => { const s = L.length > 1 ? C.clamp(big / wide[li], 1, 1.55) : 1; if (li) y += lh * s * .98; const W = wide[li] * s; let x = -W / 2; [...t].forEach((ch) => { const w = widthOf(c.font, ch) * s; if (ch !== ' ') { const mid = x + w / 2, u = mid / (big / 2); let yy = y, rot = 0; if (c.shape === 'arch') { yy += u * u * 46 - 23; rot = u * 11; } if (c.shape === 'wave') { yy += Math.sin(u * 3) * 16; rot = Math.cos(u * 3) * 5; } if (c.shape === 'rise') { yy -= u * big * .045; rot = -5; } if (has('bounce')) { yy += (n % 2 ? 1 : -1) * (5 + rnd() * 5); rot += (rnd() - .5) * 13; } G.push({ ch, x: mid, y: yy, rot, s, w: w / s, n, swap: at === swapAt }); if (at === swapAt) swapped = true; n++; } x += w + gap * s; at++; }); at++; });
    const em = I.solid[c.emblem], mark = (sz, attrs) => `<path d="${em}" fill-rule="evenodd" transform="translate(${-sz / 2} ${-sz}) scale(${sz / 100})" ${attrs}/>`;
    const low = (ch) => /[a-z]/.test(ch) && !/[bdfhkltij]/.test(ch) ? .74 : 1;
    const letters = (attrs, dx = 0, dy = 0, own) => G.map((g) => { const a = typeof attrs === 'function' ? attrs(g) : attrs; const sz = cap * low(g.ch) * 1.06; return `<g transform="translate(${(g.x + dx).toFixed(1)} ${(g.y + dy).toFixed(1)}) rotate(${g.rot.toFixed(1)}) scale(${g.s.toFixed(3)})">${g.swap ? mark(sz, a.replace(`url(#${id}f)`, `url(#${id}e)`).replace(/stroke-width="([\d.]+)"/, (m, v) => `stroke-width="${v * 100 / sz}"`)) : `<text text-anchor="middle" ${a}>${esc(g.ch)}</text>`}</g>`; }).join('');
    const light = C.mix(base, '#FFFFFF', .55), deep = C.mix(base, '#000000', .45), sideC = has('metal') ? C.mix(base, R.dark, .72) : C.mix(edge, base, .3), fillOf = (g) => has('colours') && !has('tiles') ? cycle[g.n % cycle.length] : `url(#${id}f)`;
    const stops = has('metal') ? [[0, light], [.3, base], [.52, deep], [.56, C.mix(base, '#FFFFFF', .38)], [.78, base], [1, deep]] : has('fade') ? [[0, C.mix(base, R.light, .6)], [.45, base], [1, base === R.main ? R.accent : R.main]] : [[0, base], [1, base]];
    const p = []; const sw = c.thick * 2;
    if (has('plate')) { const h = y + cap + 90; p.push(`<rect x="${-big / 2 * 1.0 - 60}" y="${-cap - 48}" width="${big + 120}" height="${h}" rx="${c.skin === 'playful' ? 60 : c.skin === 'historic' ? 6 : 18}" fill="${R.dark}" stroke="${R.accent}" stroke-width="7"/>`, c.skin === 'historic' ? `<rect x="${-big / 2 - 48}" y="${-cap - 36}" width="${big + 96}" height="${h - 24}" fill="none" stroke="${R.accent}" stroke-width="2"/>` : ''); }
    if (has('glow')) p.push(`<g filter="url(#${id}g)" opacity=".85">${letters(`fill="${R.accent}" stroke="${R.accent}" stroke-width="8"`)}</g>`);
    if (has('shadow')) p.push(`<g filter="url(#${id}s)" opacity=".7">${letters('fill="#000" stroke="#000" stroke-width="4"', 5, 12)}</g>`);
    if (has('tiles')) p.push(G.map((g) => { const t = cycle[g.n % cycle.length], q = cap + 40; return `<g transform="translate(${g.x} ${g.y - cap / 2}) rotate(${g.rot}) scale(${g.s})"><rect x="${-Math.max(q, g.w + 20) / 2 + 3}" y="${-q / 2 + 10}" width="${Math.max(q, g.w + 20) - 6}" height="${q}" rx="16" fill="${C.mix(t, '#000000', .38)}"/><rect x="${-Math.max(q, g.w + 20) / 2 + 3}" y="${-q / 2}" width="${Math.max(q, g.w + 20) - 6}" height="${q}" rx="16" fill="${t}"/></g>`; }).join(''));
    const ow = has('outline') ? sw : 0, ow2 = has('outline2') ? sw + 13 : 0;
    if (has('depth')) { const k = Math.round(c.deep * 2.2); for (let i = k; i > 0; i -= 2) p.push(letters(`fill="${sideC}" stroke="${ow || ow2 ? edge : sideC}" stroke-width="${Math.max(ow, ow2, 1)}" stroke-linejoin="round"`, i * .35, i)); }
    if (ow2) p.push(letters(`fill="${R.light}" stroke="${C.contrast(R.light, base) < 1.3 ? R.main : R.light}" stroke-width="${ow2}" stroke-linejoin="round"`));
    if (ow) p.push(letters(`fill="${edge}" stroke="${edge}" stroke-width="${ow}" stroke-linejoin="round"`));
    p.push(`<g ${has('worn') ? `filter="url(#${id}w)"` : ''}>${letters((g) => has('tiles') ? `fill="${C.on(cycle[g.n % cycle.length], R.dark, '#FFFFFF')}"` : `fill="${fillOf(g)}"`)}</g>`);
    if (has('shine')) p.push(`<g clip-path="url(#${id}c)" opacity=".42">${letters('fill="#fff"')}</g>`);
    const topY = -cap - (has('tiles') ? 46 : 18) - (ow2 || ow) - (c.shape !== 'straight' ? 26 : 0) - (c.shape === 'rise' ? big * .02 : 0); let headroom = 0;
    if (has('top')) { const z = 92; headroom = z + 24; p.push(`<g transform="translate(0 ${topY - 10})">${ow ? mark(z, `fill="${edge}" stroke="${edge}" stroke-width="${ow}"`) : ''}${mark(z, `fill="url(#${id}e)"`)}</g>`); if (c.skin === 'historic' || c.skin === 'clean') p.push(`<g stroke="${base}" stroke-width="3"><path d="M${-big * .42} ${topY - 46}H${-z * .75}M${z * .75} ${topY - 46}H${big * .42}"/></g>`); }
    const pad = 34 + (has('plate') ? 40 : 0) + (has('glow') ? 14 : 0) + ow2 / 2, x0 = -big / 2 - pad - 8, y0 = topY - headroom - pad * .4, H = y - y0 + pad + 20 + (has('depth') ? c.deep * 2.4 : 0) + (c.shape !== 'straight' ? 62 : 0) + (has('bounce') ? 16 : 0), W = big + pad * 2 + 16;
    const clipY = G.map((g) => `<rect x="${g.x - g.w * g.s / 2 - 10}" y="${g.y - cap * g.s * 1.3}" width="${g.w * g.s + 20}" height="${cap * g.s * .8}"/>`).join('');
    return `<svg class="logo" viewBox="${x0.toFixed(0)} ${y0.toFixed(0)} ${W.toFixed(0)} ${H.toFixed(0)}" role="img" aria-label="${esc(name)}" style="font:100px '${c.font}',Impact,sans-serif;${c.tilt ? `transform:rotate(${c.tilt}deg)` : ''}"><defs><linearGradient id="${id}f" gradientUnits="userSpaceOnUse" x1="0" y1="${-cap}" x2="0" y2="4">${stops.map(([a, b]) => `<stop offset="${a}" stop-color="${b}"/>`).join('')}</linearGradient><linearGradient id="${id}e" x1="0" y1="0" x2="0" y2="1">${stops.map(([a, b]) => `<stop offset="${a}" stop-color="${b}"/>`).join('')}</linearGradient><filter id="${id}g" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="16"/></filter><filter id="${id}s" x="-20%" y="-40%" width="140%" height="190%"><feGaussianBlur stdDeviation="7"/></filter><filter id="${id}w" x="-5%" y="-20%" width="110%" height="150%"><feTurbulence type="fractalNoise" baseFrequency=".055 .09" numOctaves="4" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 9 0 0 0 -2.45" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter><clipPath id="${id}c">${clipY}</clipPath></defs>${p.join('')}</svg>`;
  }
  /* Nine for one game: plain ones, dressed ones and one with an emblem, in lettering that suits it. fonts: names, the best first. */
  const SET = [
    { fx: ['caps', 'wide'], fill: 'light' }, { fx: ['outline', 'depth', 'fade'], fill: 'accent' }, { fx: ['metal', 'outline', 'shadow', 'caps'], fill: 'accent' },
    { fx: ['swap', 'shadow'], fill: 'light' }, { fx: ['outline', 'outline2', 'shine'], fill: 'accent', shape: 'arch' }, { fx: ['worn', 'caps'], fill: 'light' },
    { fx: ['top', 'fade', 'caps'], fill: 'accent' }, { fx: ['depth', 'shine', 'bounce', 'outline'], fill: 'main', shape: 'rise' }, { fx: ['plate', 'caps'], fill: 'accent' }
  ];
  const nine = ({ name, roles, fonts, emblem = 'star', skin = 'clean', turn = 0 }) => SET.map((x, i) => ({ id: `${turn}-${i}`, svg: svg({ ...x, name, roles, skin, emblem, font: fonts[(i + turn * 4) % fonts.length] }) }));
  return { svg, nine, FX, forget };
})();
