// Example thumbnails for the mockup: pick a finished picture for a spin and lay the title over it.
// The other files in thumb-kit/ are copied unchanged from the image tool (MassIconGeneration/public) so the
// text looks exactly as it does there. Don't edit them here; re-export instead.
//
//   import { loadThumbs, pickThumb, renderThumb } from './thumb-kit/example-thumb.js';
//   const lib = await loadThumbs('/_media/example-thumbnails/thumbs.json');
//   const spin = { flavour: 'Pirates', type: 'Heist', hook: 'Punishing, and proud of it' };
//   const pick = pickThumb(lib, spin);
//   await renderThumb(document.querySelector('#thumb'), pick.thumb, spin, { title: 'Ruby Crown Run' });
import { toneText, toneTextHTML, placeText, fitText, TONE_TEXT_CSS } from './tone-text.js';
import { moodOfTone, inkFor, TONES } from './tone-rules.js';
import { loadFonts } from './fonts.js';

export const DISCLAIMER = "Example thumbnail · AI-generated. This picture is here to give you a feel for your game. Use it for inspiration only. If you use it, or anything based on it, check that it meets Epic's thumbnail rules and Island Creator Rules first. You use it at your own risk.";

const KIT_CSS = `
.xt { margin: 0; }
.xt-frame { position: relative; width: 100%; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 8px; background: #1b1d22; --s: .3; }
.xt-scale { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; transform: scale(var(--s)); transform-origin: 0 0; }
.xt-scale > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.xt-note { margin-top: 6px; font: 12px/1.4 system-ui, sans-serif; opacity: .75; }
.xt-note b { font-weight: 600; }`;

let ready = false;
function setup() {
  if (ready) return; ready = true;
  loadFonts();
  document.head.insertAdjacentHTML('beforeend', `<style data-example-thumbs>${TONE_TEXT_CSS}${KIT_CSS}</style>`);
}

// The manifest's folder is the base for every image path.
export async function loadThumbs(url) {
  const res = await fetch(url); if (!res.ok) throw new Error(`thumbs.json: ${res.status}`);
  const lib = await res.json();
  lib.base = new URL('.', new URL(url, location.href)).href;
  return lib;
}

// Pick a picture at random from the closest match. Levels, best first:
// same flavour, game type and mood → same flavour and game type → same flavour and mood → same flavour → same mood → anything.
// Within a level, pictures made under the current rules win over earlier ones.
// opts.tiers: ['current'] to show only current pictures. opts.exclude: ids to skip (for a "spin again" button).
export function pickThumb(lib, spin, { tiers = ['current', 'earlier'], rng = Math.random, exclude = [] } = {}) {
  const mood = moodOfTone(spin.hook);
  const pool = lib.thumbs.filter(t => tiers.includes(t.tier) && !exclude.includes(t.id));
  const levels = [
    ['exact', t => t.flavour === spin.flavour && t.type === spin.type && t.mood === mood],
    ['flavour+type', t => t.flavour === spin.flavour && t.type === spin.type],
    ['flavour+mood', t => t.flavour === spin.flavour && t.mood === mood],
    ['flavour', t => t.flavour === spin.flavour],
    ['mood', t => t.mood === mood],
    ['any', () => true],
  ];
  for (const [match, test] of levels) {
    const hit = pool.filter(test); if (!hit.length) continue;
    const best = hit.some(t => t.tier === 'current') ? hit.filter(t => t.tier === 'current') : hit;
    return { thumb: best[Math.floor(rng() * best.length)], match, mood, choices: best.length };
  }
  return { thumb: null, match: 'none', mood, choices: 0 };
}

// Draw the picture with the title laid over it, plus the disclaimer, into container.
// The words follow the spin's hook: the island name for calm and grand hooks, a tagline for loud and fast ones,
// nothing for "Slow and creeping" and for close-ups. title is the island's name from the design document.
export async function renderThumb(container, thumb, spin, { title, base, disclaimer = true } = {}) {
  setup();
  const src = new URL(thumb.file, base || container.dataset.base || location.href).href;
  container.innerHTML = `<figure class="xt"><div class="xt-frame"><div class="xt-scale"><img alt="" crossorigin="anonymous"></div></div>${disclaimer ? `<figcaption class="xt-note"><b>Example thumbnail · AI-generated.</b> ${DISCLAIMER.split('AI-generated. ')[1]}</figcaption>` : ''}</figure>`;
  const frame = container.querySelector('.xt-frame'), scale = container.querySelector('.xt-scale'), img = scale.querySelector('img');
  const resize = () => frame.style.setProperty('--s', frame.clientWidth / 1920);
  new ResizeObserver(resize).observe(frame); resize();
  await new Promise((ok, fail) => { img.onload = ok; img.onerror = () => fail(new Error('image failed: ' + src)); img.src = src; });
  await document.fonts.ready;
  if (!TONES[spin.hook]) return { text: 'none', why: 'unknown hook' };
  // The words are about the creator's game (their flavour and type); the look and inks come from the picture.
  const l = { flavour: spin.flavour, type: spin.type, mood: thumb.mood, wild: thumb.look === 'standard' ? undefined : thumb.look };
  const tt = toneText(l, spin.hook, title || `${spin.flavour} ${spin.type}`);
  if (!tt || tt.style === 'none') return { text: 'none' };
  if (tt.ink) tt.ink = inkFor({ flavour: thumb.flavour, type: thumb.type, mood: thumb.mood, wild: thumb.look, ink: thumb.ink }).css;
  const zone = placeText(img, thumb.titleArea, tt.style);
  scale.insertAdjacentHTML('beforeend', toneTextHTML(tt, zone));
  fitText(scale);
  document.fonts.addEventListener('loadingdone', () => fitText(scale));
  return { text: tt.style, words: tt.text, zone };
}
