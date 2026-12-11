/**
 * randomise-page.js - the rules behind Forge's randomiser page (public/randomise.html), as pure functions.
 *
 * Two jobs, both tested in node by tests/randomise-page.test.mjs:
 *
 *   - which reel entries the page may spin: only what Forge can build a document for, which is what the
 *     content library offers (offeredIds in design-record.js: reviewed entries only, drafts too in dev mode);
 *   - the design record a spin hands to the guide, and the link that carries it there.
 *
 * The page itself (randomise-app.js) loads the data and wires these into the machine. No DOM here.
 */

import { emptyRecord, applyDefaults, recordToQuery } from './design-record.js';
import { applyScope, purposeOf } from './project-scope.js';

/**
 * Keep the reel entries the library offers.
 *   flavour reel  = flavours whose slug is an offered setting + brands whose brandKey is an offered brand
 *   game type reel = types whose `key` is an offered game type (several entries may share a key: all stay)
 *   hook reel     = hooks whose slug is an offered tone
 * `offered` is what offeredIds(lib, ...) returns. The reels' order is kept.
 */
export function filterReelsByLibrary(reels, offered) {
  return {
    f: reels.f.filter((e) =>
      e.kind === 'brand' ? offered.brands.has(e.brandKey) : offered.settings.has(e.slug)),
    t: reels.t.filter((e) => Boolean(e.key) && offered.gameTypes.has(e.key)),
    h: reels.h.filter((e) => offered.tones.has(e.slug))
  };
}

/**
 * The design record one spin starts. The tone was chosen on the reel, so it counts as confirmed; the shape
 * fields are filled from the game type's defaults but left unconfirmed, so the guide asks about them.
 * `purpose` (project-scope.js), when picked, is the creator's: it fills best guesses for the team, the time and the depth.
 */
export function recordFromSpin({ flavour, type, hook }, lib, purpose = null) {
  const record = emptyRecord();
  record.source = 'randomiser';
  record.gameTypeKey = type.key;
  /* Which of the randomiser's game types it was, for the island name (Prop Hunt and Hide and Seek share a key). */
  record.reelType = type.name;
  if (flavour.kind === 'brand') {
    record.brandKey = flavour.brandKey;
    record.setting = null;
  } else {
    record.brandKey = 'original';
    record.setting = flavour.slug;
  }
  record.tone = hook.slug;
  record.confirmed.tone = true;
  applyDefaults(record, lib);
  record.confirmed.shape = false;
  if (purposeOf(purpose)) {
    record.purpose = purpose;
    applyScope(record);
  }
  return record;
}

/** The link that opens the guide on a record: index.html?<record>&go=quick#/next (the guide fills every answer, then asks how much the creator does themselves). */
export const handOverUrl = (record) => `index.html?${recordToQuery(record)}&go=quick#/next`;
