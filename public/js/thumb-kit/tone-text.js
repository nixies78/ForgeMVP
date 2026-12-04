// The words laid over a thumbnail, following the tone (2026-12-04). Rules: tone-rules.js (TONES[tone].text and
// textLine, TEXT_STYLES, WILD_TEXT, inkFor); readable version in IMAGE-RULES.md.
// What it says: the game's promise ("WAVE 99") for loud, fast and hard tones, the island's name for calm,
// straight-faced and grand ones, nothing for Slow and creeping or an extreme close-up.
// Where it goes: the calmest box inside Epic's safe band, preferring the area the image was painted to keep empty.
import { TONES, WILD_TEXT, TEXT_STYLES, textLineFor, inkFor, moodOfTone } from './tone-rules.js';
import { thumbText, promiseFor } from './ab-rules.js';
import { taglineFor } from './tagline-rules.js';
import { FONT_SETS } from './fonts.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Which style, which words.
export function toneText(l, tone, name) {
  const t = TONES[tone]; if (!t) return null;
  const w = l.wild ? WILD_TEXT[l.wild] : null;
  let style = !w || w.text === 'tone' ? t.text : w.text;
  if (style === 'none') return { style: 'none', why: w ? `${w.note}` : '' };
  let tiny = false;
  if (style === 'none-or-tiny') { tiny = true; style = t.text; }
  const line = textLineFor(tone, true);
  if (!line) return { style: 'none', why: 'Slow and creeping has no text: the empty space is the point.' };
  // 2026-12-04: the promise is now a tagline that sells the feeling (tagline-rules.js); calm tones keep the name.
  const s = { flavour: l.flavour, type: l.type, hook: tone };
  const words = line === 'promise' ? (taglineFor(l.flavour, l.type, tone, moodOfTone(tone), promiseFor(s)) || name) : name;
  const look = l.wild && ['pixel', 'neon', 'ink', 'papercut', 'clay', 'duotone', 'mono'].includes(l.wild) ? l.wild : null;
  const S = TEXT_STYLES[style];
  // Island names keep their own capitals (a plain label still says "Lego", not "lego"); promises follow the style.
  const text = S.case === 'UPPERCASE' ? words.toUpperCase() : S.case === 'Sentence case' && line === 'promise' ? words[0].toUpperCase() + words.slice(1).toLowerCase() : words;
  const badge = S.badge && !look && line === 'promise' ? thumbText({ flavour: l.flavour, type: l.type, hook: tone }).badge : null;
  return { style, look, tiny, line, text, badge, ink: ['duotone', 'mono'].includes(l.wild) ? inkFor(l).css : null };
}

// ---------- Fonts and starting sizes (px on the 1920 x 1080 frame; fit() shrinks to two lines).
const F = set => `"${FONT_SETS[set][0]}", "Luckiest Guy", Impact, sans-serif`;
const FONT = {
  soft: F('Cute'), loud: F('Bold'), fast: F('Action'), stark: F('Cinematic'), epic: F('Cinematic'), quiet: F('Spooky'),
  plain: '"Helvetica Neue", Arial, sans-serif', pixel: '"Press Start 2P", monospace', neon: '"Tilt Warp", "Bungee", sans-serif',
};
const SIZE = { soft: 140, loud: 190, fast: 160, stark: 170, epic: 120, quiet: 96, plain: 110, pixel: 84, neon: 150 };

// ---------- Placement. Candidate boxes inside the safe band (15%-85% of the height), scored on busyness (edges)
// and how much they stand out from the image average (where faces and heroes usually are).
export const ZONES = [
  { band: 'top', side: 'left', x: [.04, .5], y: [.16, .46] }, { band: 'top', side: 'center', x: [.25, .75], y: [.16, .46] },
  { band: 'top', side: 'right', x: [.5, .96], y: [.16, .46] },
  { band: 'low', side: 'left', x: [.04, .5], y: [.52, .84] }, { band: 'low', side: 'center', x: [.25, .75], y: [.52, .84] },
  { band: 'low', side: 'right', x: [.5, .96], y: [.52, .84] },
];
export function scoreZones(img, prefer = {}) {
  const W = 96, H = 54, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data;
  let mr = 0, mg = 0, mb = 0; for (let i = 0; i < d.length; i += 4) { mr += d[i]; mg += d[i + 1]; mb += d[i + 2]; } const n = d.length / 4; mr /= n; mg /= n; mb /= n;
  const px = (x, y) => (y * W + x) * 4;
  return ZONES.map(z => {
    let e = 0, s = 0, lum = 0, k = 0, R = 0, G = 0, B = 0;
    for (let y = Math.round(z.y[0] * H); y < Math.round(z.y[1] * H) - 1; y++) for (let x = Math.round(z.x[0] * W); x < Math.round(z.x[1] * W) - 1; x++) {
      const i = px(x, y), j = px(x + 1, y), u = px(x, y + 1);
      e += Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]) + Math.abs(d[i] - d[u]) + Math.abs(d[i + 1] - d[u + 1]) + Math.abs(d[i + 2] - d[u + 2]);
      s += Math.hypot(d[i] - mr, d[i + 1] - mg, d[i + 2] - mb); lum += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; R += d[i]; G += d[i + 1]; B += d[i + 2]; k++;
    }
    const bandCost = prefer.band ? (z.band === prefer.band ? 0 : 6) : (z.band === 'low' ? 6 : 0);
    const sideCost = prefer.side ? (z.side === prefer.side ? 0 : 3) : (z.side === 'center' ? 2 : 0);
    return { ...z, busy: e / k / 6, pop: s / k, lum: lum / k, rgb: [R / k, G / k, B / k], score: e / k / 6 + .25 * s / k + bandCost + sideCost };
  });
}
// painted = the zone the prompt asked to keep empty (ab-rules textZoneFor). style can move the preference:
// quiet text sits low in the dark, epic text is centred like a film poster.
export function placeText(img, painted, style) {
  try {
    const prefer = style === 'quiet' ? { band: 'low' } : style === 'epic' ? { side: 'center' } : {};
    const Z = scoreZones(img, prefer), best = Z.reduce((a, b) => b.score < a.score ? b : a);
    const want = painted && Z.find(z => z.band === painted.band && z.side === painted.side);
    const pick = want && want.score < best.score * 1.35 && !(style === 'quiet' && want.band !== 'low') ? want : best;
    return { ...pick, backed: pick.busy > 22 };
  } catch { return { band: 'top', side: 'left', backed: true, lum: 60 }; }
}

// ---------- HTML. Laid on a 1920 x 1080 frame; call fitText(frame) after the fonts load.
export function toneTextHTML(T, zone) {
  if (!T || T.style === 'none') return '';
  const kind = T.look === 'pixel' ? 'pixel' : T.look === 'neon' ? 'neon' : T.style;
  const z = zone || { band: 'top', side: 'left' };
  const light = (z.lum ?? 60) > 150;
  // Prints (2026-12-04, after review): text picked to contrast with the art still got lost (white on orange,
  // black on pink). Now the words are knocked out of a solid block of the print's darkest ink, in its lightest colour
  // (paper or light ink), like a screen-printed poster. Always readable, still only the print's own colours.
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const L = h => { const [r, g, b] = rgb(h); return .2126 * r + .7152 * g + .0722 * b; };
  const inks = T.ink && (T.look === 'duotone' ? [...T.ink, '#f6f1e4'] : T.ink);
  const byL = inks && [...inks].sort((a, b) => L(a) - L(b));
  const ink = byL ? `--block:${byL[0]};--knock:${byL[byL.length - 1]};` : '';
  const size = Math.round((SIZE[kind] || 140) * (T.tiny ? .85 : 1));
  const cls = ['tt', 'tt-' + kind, T.look ? 'look-' + T.look : '', 'band-' + z.band, 'side-' + z.side, z.backed && !['ink', 'duotone', 'mono'].includes(T.look) ? 'backed' : '', light ? 'on-light' : 'on-dark'].filter(Boolean).join(' ');
  return `<div class="${cls}" style='font-family:${FONT[kind]};${ink}--fs:${size}px'><span class="m"><span class="o">${esc(T.text)}</span><span class="f">${esc(T.text)}</span></span></div>
    ${T.badge ? `<div class="tt-badge" style='font-family:${FONT.loud}'>${esc(T.badge)}</div>` : ''}`;
}
export function fitText(frame) {
  const m = frame.querySelector('.tt .m'); if (!m) return;
  let fs = parseFloat(getComputedStyle(m.parentElement).getPropertyValue('--fs')) || 140; m.style.fontSize = fs + 'px';
  const lh = parseFloat(getComputedStyle(m).lineHeight) / fs || 1;
  // Measure the letters, not .m's scroll size: the dark backing and the speed streaks hang outside it on purpose.
  const f = m.querySelector('.f');
  // scrollWidth catches one long word (a big number) that cannot wrap and would run off the edge.
  while ((f.offsetHeight > fs * lh * 2.2 || f.offsetWidth > m.clientWidth + 2 || f.scrollWidth > f.clientWidth + 2) && fs > 30) { fs -= 4; m.style.fontSize = fs + 'px'; }
}

export const TONE_TEXT_CSS = `
.tt { position: absolute; left: 80px; right: 80px; top: 175px; display: flex; z-index: 30; pointer-events: none; }
.tt.band-low { top: auto; bottom: 175px; align-items: flex-end; }
.tt.side-left { justify-content: flex-start; text-align: left; } .tt.side-right { justify-content: flex-end; text-align: right; }
.tt.side-center { justify-content: center; text-align: center; }
.tt .m { display: inline-grid; max-width: 860px; line-height: .98; white-space: normal; text-wrap: balance; position: relative; }
.tt.side-center .m { max-width: 1150px; }
.tt.side-left .m { transform-origin: left center; } .tt.side-right .m { transform-origin: right center; }
.tt .m > span { grid-area: 1 / 1; padding: 0 .06em; }
.tt .m .o { color: transparent; }
.tt.backed .m::before { content: ''; position: absolute; inset: -30% -12%; background: radial-gradient(closest-side, #000b, #0007 60%, #0000); z-index: -1; }
/* soft: rounded, friendly, thin warm outline */
.tt-soft .m { font-weight: 700; line-height: 1.02; }
.tt-soft .o { -webkit-text-stroke: .12em #5a3420; text-shadow: 0 .06em .12em #3a200f88; color: #5a3420 !important; }
.tt-soft .f { color: #fff6e3; }
/* loud: huge, tilted, thick black outline */
.tt-loud .m { transform: rotate(-5deg); text-transform: uppercase; }
.tt-loud .o { -webkit-text-stroke: .17em #000; color: #000 !important; text-shadow: 0 .1em 0 #000, 0 .15em .1em #0008; }
.tt-loud .f { color: #ffe14d; }
/* fast: slanted forward with speed streaks */
.tt-fast .m { transform: skewX(-12deg) rotate(-3deg); }
.tt-fast .o { -webkit-text-stroke: .14em #000; color: #000 !important; }
.tt-fast .f { color: #fff; }
.tt-fast .m::after { content: ''; position: absolute; top: 18%; bottom: 18%; right: 100%; width: 1.6em; background: repeating-linear-gradient(180deg, #fff0 0 .16em, #fffd .16em .22em); mask: linear-gradient(90deg, #0000, #000); }
.tt-fast.side-right .m::after { right: auto; left: 100%; transform: scaleX(-1); }
/* stark: condensed statement, hard shadow; prints use their own inks */
.tt-stark .m { letter-spacing: .01em; line-height: .95; }
.tt-stark .f { color: #fff; text-shadow: .05em .05em 0 #000c; }
.tt.look-duotone .m, .tt.look-mono .m { background: var(--block); padding: .14em .32em .1em; transform: none; }
.tt.look-duotone .f, .tt.look-mono .f { color: var(--knock) !important; text-shadow: none !important; -webkit-text-stroke: 0 !important; }
.tt.look-duotone .o, .tt.look-mono .o { display: none; }
/* epic: widely spaced film-poster title with a soft glow */
.tt-epic .m { letter-spacing: .16em; line-height: 1.1; }
.tt-epic .f { color: #fff8ea; text-shadow: 0 0 .25em #ffd9a066, 0 .04em .08em #000a, 0 0 .5em #0008; }
/* quiet: small, low, lots of dark around it */
.tt-quiet .m { letter-spacing: .14em; }
.tt-quiet .f { color: #d6dbe2; text-shadow: 0 0 .35em #000, 0 0 .1em #000; }
/* plain: sentence case, dead straight, like a museum label */
.tt-plain .m { font-weight: 800; letter-spacing: -.01em; line-height: 1.05; max-width: 900px; }
.tt-plain .o { -webkit-text-stroke: .16em #111; color: #111 !important; text-shadow: 0 .05em .12em #0009; }
.tt-plain .f { color: #fff; }
/* comic ink: a caption box */
.tt.look-ink .m { border-radius: 0; background: #fff6cf; border: 6px solid #111; box-shadow: 10px 10px 0 #111; padding: .25em .45em; }
.tt.look-ink .f { color: #111 !important; text-shadow: none !important; }
.tt.look-ink .o { display: none; }
/* paper cut-out and clay: soft letters, a cut-paper or sculpted shadow */
.tt.look-papercut .o { text-shadow: .05em .07em .06em #0007; }
.tt.look-clay .f { color: #ffe9c9; } .tt.look-clay .o { -webkit-text-stroke: .16em #7a3d1c; }
/* pixel: pixel font, hard drop shadow */
.tt-pixel .m { line-height: 1.35; text-transform: uppercase; }
.tt-pixel .f { color: #fff; text-shadow: .12em .12em 0 #000; }
/* neon: glowing outline letters */
.tt-neon .m { text-transform: uppercase; }
.tt-neon .f { color: transparent; -webkit-text-stroke: 4px #ff4fd8; text-shadow: 0 0 .15em #ff4fd8, 0 0 .4em #b84fff; }
.tt-badge { position: absolute; right: 0; bottom: 0; z-index: 30; background: #e3000b; color: #fff; font-size: 62px; line-height: 1; padding: 22px 40px 20px 46px; text-transform: uppercase; }
`;
