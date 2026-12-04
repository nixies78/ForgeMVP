/**
 * example-thumbnail.js - the example thumbnail under a spin on the randomiser page (public/randomise.html).
 *
 * A MOCKUP, waiting on legal. Every picture is a finished example from the image tool (MassIconGeneration):
 * nothing is generated here. The kit in js/thumb-kit/ picks a picture for the spin and lays the island's title
 * over it in the style its hook calls for, with the AI disclaimer under it. The kit is copied unchanged from the
 * image tool, so don't edit it here: re-export it (example-thumbnails-handoff/HANDOFF.md).
 *
 * To swap the picture set, replace the folder at THUMBS_URL's folder (thumbs.json + images/) and js/thumb-kit/.
 */

import { loadThumbs, pickThumb, renderThumb } from './thumb-kit/example-thumb.js';

/** Where the picture set lives. The manifest's folder is the base for every picture path. */
export const THUMBS_URL = 'concepts/_media/example-thumbnails/thumbs.json';

/**
 * Which pictures may be shown. 'current' pictures follow every current rule (toolkit and original cast);
 * 'earlier' ones are from older rounds and fill the gaps. Set to ['current'] to show only current pictures:
 * every spin still gets one, from a looser match. `?thumbs=current` in the address does the same for one visit.
 */
export const THUMB_TIERS = typeof location !== 'undefined' && new URLSearchParams(location.search).get('thumbs') === 'current' ? ['current'] : ['current', 'earlier'];

/** A small seeded random number generator, so the same spin keeps the same picture until asked for another. */
export function seededRandom(seedText) {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/**
 * No money words on the picture (handoff rule: no coins, V-Bucks, cash or XP promises). Some island names carry
 * one ("Cash and Carry-On"); for those the picture gets the flavour and game type instead, which is what the kit
 * also shows when there is no name. The name above the picture is unchanged.
 */
export const MONEY_WORDS = /\b(coins?|v-?bucks|cash|money|dollars?|xp|loot ?box(es)?|gold ?bars?)\b/i;
export const titleForPicture = (name, spin) => (name && !MONEY_WORDS.test(name) ? name : `${spin.flavour} ${spin.type}`);

const spinKey = (spin) => `${spin.flavour}|${spin.type}|${spin.hook}`;

let libPromise = null;
const library = () => (libPromise ||= loadThumbs(THUMBS_URL).catch(() => null));

/**
 * Mount the example under the result. Returns { show(spin, title) } - call it whenever a spin lands and its
 * island name is known (or with a null spin to hide it).
 */
export function mountExampleThumbnail({ section, frame, anotherBtn }) {
  if (!section || !frame) return { show() {} };
  let spin = null, title = '', shown = [], request = 0;

  async function draw() {
    const ask = ++request;
    const lib = await library();
    if (ask !== request) return;
    if (!lib || !spin) { section.hidden = true; return; }
    let pick = pickThumb(lib, spin, { tiers: THUMB_TIERS, exclude: shown, rng: seededRandom(`${spinKey(spin)}#${shown.length}`) });
    /* Every picture has been shown for this spin: start the round again. */
    if (!pick.thumb && shown.length) { shown = []; pick = pickThumb(lib, spin, { tiers: THUMB_TIERS, rng: seededRandom(spinKey(spin)) }); }
    if (!pick.thumb) { section.hidden = true; return; }
    shown.push(pick.thumb.id);
    section.hidden = false;
    frame.dataset.thumb = pick.thumb.id;
    frame.dataset.match = pick.match;
    try {
      await renderThumb(frame, pick.thumb, spin, { title: titleForPicture(title, spin), base: lib.base });
    } catch {
      if (ask === request) section.hidden = true;
    }
  }

  anotherBtn?.addEventListener('click', () => { if (spin) draw(); });

  return {
    show(nextSpin, nextTitle) {
      const same = spin && nextSpin && spinKey(spin) === spinKey(nextSpin) && title === (nextTitle || '');
      if (same) return;
      spin = nextSpin;
      title = nextTitle || '';
      shown = [];
      draw();
    }
  };
}
