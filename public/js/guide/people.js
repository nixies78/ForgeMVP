/**
 * people.js - "Anyone special?": up to four people players get to know, after the group they see the most (crowd.js). In a game with romance they are
 * the ones to romance; in any other the page comes only when the creator asks for it (2026-12-29).
 *
 * Kept on state.design.walk: people [{ title, text: who they are, look }], peopleOwn (their own words; peopleFrom: what the reading put there),
 * peopleSkip, peopleIdeas, peopleSketch, special (asked for), seen (a dating game in which the player's character is seen too).
 *
 * Pure: no DOM, no network.
 */
import { romanceIn } from './scene.js';
import { romancedIn } from '../who-plays.js';

export const MAX_PEOPLE = 4;

/** What the page is about: { love, title, help, short (its name in the trail), does (for the AI), them: 'female' | 'male' | 'both' | null }, or null when there is none. */
export function meetsOf(design, asked) {
  const d = design || {};
  if (romanceIn(d)) return { love: true, title: 'Anyone special?', help: 'The ones you can romance. Pick up to four, or skip this.', short: 'Anyone special', does: 'gets to know them and can romance them', them: romancedIn(d.desc, d.playsLike || (d.route || {}).playsLike, d.castText ? `romance ${d.castText}` : '') };
  return asked ? { love: false, title: 'Anyone special?', help: 'People players will remember by name. Pick up to four, or skip this.', short: 'Anyone special', does: 'meets them again and again', them: null } : null;
}
