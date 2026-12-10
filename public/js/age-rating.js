/**
 * Age rating (2026-12-10): the "What age is it for?" question asks for a target age rating instead of an age group.
 *
 * The scale is PEGI's (3, 7, 12, 16, 18), with the nearest ESRB rating beside it. The pairs are close equivalents, not exact
 * matches: the two boards judge content differently. A rating chosen here is a target. The real one comes from the IARC
 * questionnaire when the game is published.
 *
 * The rules per category are this tool's own plain summary of what each rating allows, written for designers. They are not
 * PEGI's or ESRB's wording. The page draws its own rating badges (a coloured age badge and an ESRB letter tag), not the
 * boards' logos, which are trademarks.
 *
 * `caps` limit the later route questions: scare 1 to 5 and violence 1 to 4 (route-data.js SCARE and VIOLENCE), and whether
 * flickering or flashing lights may be offered.
 *
 * `lost` is the share of players too young for the rating: a BEST GUESS, not a measurement. No public source gives Fortnite
 * players by age at these cut points (checked 2026-12-10: Epic publishes none, and the third-party figures disagree). Replace
 * these numbers when better ones are known; the page says they are a guess.
 */

export const RATINGS = [
  {
    id: 'pegi3', age: 3, pegi: 'PEGI 3', esrb: 'E (Everyone)', esrbShort: 'E', label: 'PEGI 3', colour: 'green',
    line: 'Suitable for all ages, young children included.',
    caps: { scare: 1, violence: 1, flicker: false },
    lost: 0,
    rules: {
      violence: 'Only very mild, comical violence: bonks and zaps, nobody gets hurt.',
      fear: 'Nothing frightening. A little mystery is fine.',
      gore: 'None.',
      language: 'None.',
      sex: 'None.',
      drugs: 'None.',
      gambling: 'None.',
      flashing: 'None.'
    }
  },
  {
    id: 'pegi7', age: 7, pegi: 'PEGI 7', esrb: 'E (Everyone)', esrbShort: 'E', label: 'PEGI 7', colour: 'green',
    line: 'For 7 and over: mild scares, cartoon fighting.',
    caps: { scare: 2, violence: 1, flicker: false },
    lost: 5,
    rules: {
      violence: 'Mild, unrealistic violence against fantasy characters.',
      fear: 'Mild scares: spooky places, shadows and odd noises.',
      gore: 'None.',
      language: 'None.',
      sex: 'None.',
      drugs: 'None.',
      gambling: 'None.',
      flashing: 'None.'
    }
  },
  {
    id: 'pegi12', age: 12, pegi: 'PEGI 12', esrb: 'E10+ to T (Teen)', esrbShort: 'E10+', label: 'PEGI 12', colour: 'amber',
    line: 'For 12 and over: weapons and eliminations, no blood. Where Fortnite itself sits.',
    caps: { scare: 3, violence: 2, flicker: false },
    lost: 20,
    rules: {
      violence: 'Fantasy or unrealistic violence against human-like characters: weapons and eliminations, no blood.',
      fear: 'Tense chases and frightening moments.',
      gore: 'None.',
      language: 'Mild bad language.',
      sex: 'Mild innuendo at most.',
      drugs: 'None.',
      gambling: 'None.',
      flashing: 'None.'
    }
  },
  {
    id: 'pegi16', age: 16, pegi: 'PEGI 16', esrb: 'T (Teen) to M (Mature 17+)', esrbShort: 'T', label: 'PEGI 16', colour: 'amber',
    line: 'For 16 and over: realistic fighting, some blood, real horror.',
    caps: { scare: 4, violence: 3, flicker: true },
    lost: 40,
    rules: {
      violence: 'Realistic violence against people.',
      fear: 'Jump scares, dread and horror themes.',
      gore: 'Some blood, no gore.',
      language: 'Swearing.',
      sex: 'Sexual references, no explicit content.',
      drugs: 'Alcohol and tobacco can be shown.',
      gambling: 'None.',
      flashing: 'Allowed, with a warning at the start.'
    }
  },
  {
    id: 'pegi18', age: 18, pegi: 'PEGI 18', esrb: 'M (Mature 17+)', esrbShort: 'M', label: 'PEGI 18', colour: 'red',
    line: 'Adults only: everything is open.',
    caps: { scare: 5, violence: 4, flicker: true },
    lost: 50,
    rules: {
      violence: 'Graphic violence.',
      fear: 'Intense horror.',
      gore: 'Blood and gore.',
      language: 'Strong bad language.',
      sex: 'Explicit sexual content.',
      drugs: 'Illegal drug use can be shown.',
      gambling: 'Simulated gambling (no real money).',
      flashing: 'Allowed, with a warning at the start.'
    }
  }
];

/** The categories the page lists under the slider, in order. */
export const CATEGORIES = [
  ['violence', 'Violence'],
  ['fear', 'Fear and horror'],
  ['gore', 'Blood and gore'],
  ['language', 'Bad language'],
  ['sex', 'Sexual content'],
  ['drugs', 'Drugs, alcohol and tobacco'],
  ['gambling', 'Gambling'],
  ['flashing', 'Flashing lights']
];

/** The best guess when nothing is chosen yet: PEGI 12, where Fortnite itself is rated. */
export const RATING_GUESS = 'pegi12';

/** The age groups this question used to offer, for saved games, links and older chats: each becomes the nearest rating. */
export const AGE_ALIAS = { u10: 'pegi7', '10-12': 'pegi12', teen: 'pegi16', adult: 'pegi18', all: 'pegi3' };

/** A rating id from a rating id or an old age group; null for anything else. */
export function ratingId(v) {
  if (!v) return null;
  if (RATINGS.some((r) => r.id === v)) return v;
  return AGE_ALIAS[v] || null;
}

/** The rating entry for a rating id or an old age group, or null. */
export const ratingOf = (v) => RATINGS.find((r) => r.id === ratingId(v)) || null;

/** The page and document label: "PEGI 12 (about ESRB E10+ to T (Teen))". */
export const ratingLabel = (v) => {
  const r = ratingOf(v);
  return r ? `${r.pegi} (about ESRB ${r.esrb})` : '';
};

/**
 * The old age group a rating stands nearest to, for the rules written for age groups (the business case flags):
 * PEGI 3 is for everyone, PEGI 7 for young children, PEGI 12 for 10 to 12 and up, PEGI 16 for teens, PEGI 18 for adults.
 */
export const ageGroupOf = (v) => ({ pegi3: 'all', pegi7: 'u10', pegi12: '10-12', pegi16: 'teen', pegi18: 'adult' })[ratingId(v)] || null;
