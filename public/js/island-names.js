/**
 * island-names.js - the finished island name for a design, from the island text hand-off.
 *
 * Every randomiser result has a reviewed name (and a backup, a pitch and a description) written for it,
 * keyed by the randomiser's own reel names: "<flavour or brand>|<game type>|<hook>". The hand-off is split
 * by flavour into public/data/island-names/<slug>.json (tools/island-names.mjs); this module turns a design
 * record into those three names, fetches the one file it needs, and answers with the island.
 *
 * Any tool's design gets a name this way, not only a spin: the guided questions and the chat land on the
 * same three reel values, so the same game gets the same name whichever way it was made.
 *
 * Pure apart from `fetchJson`, which the caller supplies, so the tests run it in node.
 */

import { slugify } from '../concepts/randomiser-1-slots/randomiser.js';

const cache = new Map();

/**
 * The randomiser's names for a record's flavour (or brand), game type and hook, or null when a part is
 * missing. Several randomiser game types share one catalogue type (Prop Hunt and Hide and Seek are both
 * `party_prop_hunt`); `record.reelType` says which one a spin landed on, and otherwise the first is used.
 */
export function reelNamesFor(record, reels) {
  const typeName =
    (record.reelType && reels.game_types.some((t) => t.name === record.reelType && t.key === record.gameTypeKey) && record.reelType) ||
    (reels.game_types.find((t) => t.key === record.gameTypeKey) || {}).name;
  let flavour = null;
  if (record.brandKey && record.brandKey !== 'original') {
    flavour = Object.entries(reels.brand_ids || {}).find(([, id]) => id === record.brandKey)?.[0] || null;
  } else if (record.setting) {
    flavour = (reels.flavours.find((f) => slugify(f.name) === record.setting) || {}).name || null;
  }
  const hook = record.tone ? (reels.hooks.find((h) => slugify(h.name) === record.tone) || {}).name || null : null;
  return flavour && typeName && hook ? { flavour, type: typeName, hook } : null;
}

/**
 * The island for a record: { name, backup, pitch, whatYouDo, lines, key }, or null when the design is not
 * complete enough to have one, or the hand-off left it unnamed. `fetchJson(path)` reads a file under
 * public/data/island-names/.
 */
export async function islandFor(record, reels, fetchJson) {
  const names = reelNamesFor(record, reels);
  if (!names) return null;
  const file = `${slugify(names.flavour)}.json`;
  if (!cache.has(file)) cache.set(file, fetchJson(file).catch(() => null));
  const data = await cache.get(file);
  const island = data && data.entries && data.entries[`${names.type}|${names.hook}`];
  if (!island || !island.name) return null;
  return { ...island, key: `${names.flavour}|${names.type}|${names.hook}` };
}
