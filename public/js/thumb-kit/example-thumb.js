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

// The legal caption under every example picture, in the owner's own words. The wording it replaced was filler
// (a model's draft, never reviewed copy); the original is kept for the record in support/example-thumbnail-disclaimer.txt.
// It is the one place the caption's words live - renderThumb below prints this string and nothing else - and the one
// link in it is written INTO the sentence rather than kept beside it: "[the words](the url)" is a marker that the
// caption helper below turns into an <a>, which is what lets the sentence stay one readable string here (it can be
// read in full without following the markup) and what stops the link's words being written a second time, free to
// drift away from the words the caption prints. The link is Epic's published thumbnail policy - the page that
// actually answers "Check Epic's thumbnail and Island Creator rules before use."
// The sentence that used to close the caption asked the reader to use the picture at their own risk. The owner cut
// it - "seems pointless without 'use' before ... i say we just remove for now" - so it is REMOVED rather than
// reworded: no trace of it is left in this file, and nothing stands in its place.
export const DISCLAIMER = "AI-generated example, inspiration only. [Check Epic's thumbnail and Island Creator rules](https://dev.epicgames.com/documentation/fortnite/thumbnail-image-policies) before use.";

// The caption is drawn the way it always was - its opening sentence in bold (.xt-note b), the rest of it in the
// note's own ink - and where that break falls is read off the constant, so the wording still lives in one place
// and a change of wording cannot leave half an old sentence printed behind it. The one marked-up run in the text
// is the external link, turned into an anchor here: target and rel are stated because this one leaves the mockup
// for Epic's own documentation, and noopener is what stops the opened page reaching back through window.opener.
const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const anchors = (s) => s.replace(LINK, (_, words, href) => `<a href="${href}" target="_blank" rel="noopener">${words}</a>`);

function disclaimerHTML(text = DISCLAIMER) {
  const lead = (text.match(/^[^.]+\./) || [''])[0];
  const rest = text.slice(lead.length).trim();
  return lead ? `<b>${lead}</b> ${anchors(rest)}` : anchors(text);
}

const KIT_CSS = `
.xt { margin: 0; }
.xt-frame { position: relative; width: 100%; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 8px; background: #1b1d22; --s: .3; }
.xt-scale { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; transform: scale(var(--s)); transform-origin: 0 0; }
.xt-scale > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.xt-note { margin-top: 6px; font: 12px/1.4 system-ui, sans-serif; opacity: .75; }
.xt-note b { font-weight: 600; }
/* The caption's one link, and it is meant to read as small print rather than as a button: it takes the note's own
   ink (color: inherit, so it is the same --fn-text/--fn-text-muted the caption is already set in, not the page's
   accent) and gains nothing but an underline, lifted 2px off the descenders so 12px text stays readable. The
   pointer and the keyboard both get a second step - a 2px rule and the note's own ink at full strength - rather
   than a colour change, because a link that only changes colour on hover is invisible to a keyboard or a
   colour-blind eye. Scoped to .xt-note, which is the caption alone: no other link on any page that mounts this
   kit can be reached by these two rules. */
.xt-note a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }
.xt-note a:hover, .xt-note a:focus-visible { color: var(--fn-text, #fff); text-decoration-thickness: 2px; }`;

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
  container.innerHTML = `<figure class="xt"><div class="xt-frame"><div class="xt-scale"><img alt="" crossorigin="anonymous"></div></div>${disclaimer ? `<figcaption class="xt-note">${disclaimerHTML()}</figcaption>` : ''}</figure>`;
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
