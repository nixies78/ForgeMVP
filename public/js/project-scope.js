/**
 * Project scope (2026-12-10): why the game is being made, how long there is and who is making it, asked first, so the
 * guide, the AI chat and the randomiser go as deep as the project needs. Someone planning a multi-year production
 * answers in far more depth than someone at a game jam.
 *
 * The three answers suggest a DEPTH (sketch, standard, full, production). The depth is a suggestion the creator can change:
 *   - it decides which guide pages are skipped (their best guesses stand, marked as guesses in the document);
 *   - it decides which document chapters are written, and adds a production plan for the deepest.
 *
 * The purpose also fills best guesses for the time and the team (and, for learning or a production, the experience), so
 * one tap answers most of the page. A guess is only ever a guess: whatever the creator picks stays.
 *
 * `team` is the design record's own field (design-record.js VALUE_LABELS.team); the time is `timeline`, which sets the
 * older three-way `timeAvailable` the sizing rules read.
 */

/* `light` (2026-12-10, the owner): nothing riding on it commercially, so no business case and no age-rating question (the
 * rating stays a best guess). */
export const PURPOSES = [
  { id: 'jam', label: 'Game jam or challenge', line: 'A theme and a deadline: a week or less.', depth: 0, timeline: 'week', team: 'solo', light: true },
  { id: 'learn', label: 'Learning or practice', line: 'Getting to know the tools, a course or a school project.', depth: 0, timeline: 'weeks', team: 'solo', experienceLevel: 'beginner', light: true },
  { id: 'fun', label: 'Just for fun', line: 'A hobby, with nothing riding on it.', depth: 1, timeline: 'weeks', team: 'solo', light: true },
  { id: 'portfolio', label: 'Portfolio or showcase', line: 'Showing what you can do, to get hired or noticed.', depth: 1, timeline: 'weeks', team: 'solo', light: true },
  { id: 'pitch', label: 'Prototype or pitch', line: 'Testing an idea, or pitching it to a team, studio or publisher.', depth: 2, timeline: 'weeks', team: '2-3', light: true },
  { id: 'release', label: 'To release and earn', line: 'A release aiming for players and income.', depth: 2, timeline: 'months', team: '2-3' },
  { id: 'client', label: 'Client or brand work', line: 'A game made for a company or a brand.', depth: 2, timeline: 'months', team: '2-3' },
  { id: 'production', label: 'A full production', line: 'A studio project with a long roadmap, up to AAA.', depth: 3, timeline: 'years', team: '2-3', experienceLevel: 'experienced' }
];

/** How long there is. `time` is the older three-way timeAvailable; `unit` and `total` size the document's timeline. */
export const TIMELINES = [
  /* A few hours and a weekend were too short for anything Forge plans (2026-12-10, the owner): a week or less is the shortest. */
  { id: 'week', label: 'A week or less', depth: 0, time: 'a-weekend', unit: 'days', total: 7 },
  { id: 'weeks', label: 'A few weeks', depth: 1, time: 'a-few-weeks', unit: 'weeks', total: 4 },
  { id: 'months', label: 'A few months', depth: 2, time: 'longer', unit: 'weeks', total: 16 },
  { id: 'year', label: 'About a year', depth: 3, time: 'longer', unit: 'months', total: 12 },
  { id: 'years', label: 'Several years', depth: 3, time: 'longer', unit: 'months', total: 36 }
];

/**
 * Who is making it: just me, or a team (2026-12-10, the owner: alone means no split of roles and no big source control; a
 * team means those choices, and a studio is not planned much differently). '2-3' is the team's id; '4-or-more' is kept so an
 * older design still reads, as a team.
 */
export const TEAM_CHOICES = ['solo', '2-3'];
export const TEAM_DEPTH = { solo: 0, '2-3': 1, '4-or-more': 1 };

/**
 * The depths. `skip` names the guide pages left out (their best guesses stand); `drop` the document chapters left out
 * (gdd-pro.js section ids); `plan` adds the production plan chapter.
 */
export const DEPTHS = [
  {
    id: 'sketch', label: 'Sketch', short: 'A short brief',
    line: 'A short brief: the idea, how it plays and how it looks. The fewest questions; everything else is a best guess.',
    skip: ['camera', 'controls', 'artfamily', 'artstyle', 'colours', 'keepnever', 'look', 'styleguide', 'logic', 'assets'],
    drop: ['screens', 'business', 'tech']
  },
  {
    id: 'standard', label: 'Standard', short: 'A design document',
    line: 'A design document: how it plays, how it looks, the levels, the team and the build.',
    skip: [],
    drop: ['business']
  },
  {
    id: 'full', label: 'Full', short: 'A full design document',
    line: 'Everything in Standard, plus the business case: audience, what makes it different and how it could earn.',
    skip: [],
    drop: []
  },
  {
    id: 'production', label: 'Production', short: 'A production design document',
    line: 'Everything in Full, plus a production plan: milestones, team roles, platforms, accessibility, localisation, live operations and testing.',
    skip: [],
    drop: [],
    plan: true
  }
];

export const purposeOf = (id) => PURPOSES.find((p) => p.id === id) || null;
/** Older timeline ids read as the shortest one now offered. */
const TIMELINE_ALIAS = { hours: 'week', weekend: 'week' };
export const timelineOf = (id) => TIMELINES.find((t) => t.id === (TIMELINE_ALIAS[id] || id)) || null;
export const depthOf = (id) => DEPTHS.find((d) => d.id === id) || null;

/**
 * The depth the answers suggest: the purpose counts twice, the time and the team once each, and the average is rounded.
 * A game jam made alone in a weekend is a sketch; a studio's multi-year production is a production.
 */
export function suggestDepth({ purpose, timeline, team }) {
  const p = purposeOf(purpose);
  if (!p) return null;
  const t = timelineOf(timeline || p.timeline);
  const tm = TEAM_DEPTH[team || p.team];
  const score = (2 * p.depth + (t ? t.depth : p.depth) + (tm === undefined ? p.depth : tm)) / 4;
  return DEPTHS[Math.max(0, Math.min(DEPTHS.length - 1, Math.round(score)))].id;
}

/**
 * Fill what the scope answers settle, on a design record or the guide's design object. `confirmed` says what the creator
 * picked: a picked field is never guessed over.
 *   - the purpose guesses the time and the team, and for learning or a production the experience;
 *   - the time sets timeAvailable (the older three-way size) and counts as answering it;
 *   - the depth follows the answers until the creator picks one.
 * Returns the record.
 */
export function applyScope(record) {
  const p = purposeOf(record.purpose);
  if (!p) return record;
  const c = (record.confirmed = record.confirmed || {});
  if (TIMELINE_ALIAS[record.timeline]) record.timeline = TIMELINE_ALIAS[record.timeline];
  if (!c.timeline || !timelineOf(record.timeline)) record.timeline = p.timeline;
  /* The team follows the purpose while it is the purpose's guess (teamFromPurpose); a team the creator picked stays. The
   * scope page asks who is making it, so the later "Who is building it?" page has nothing left to ask either way. */
  if (!c.team || c.teamFromPurpose || !Object.hasOwn(TEAM_DEPTH, record.team)) {
    record.team = p.team;
    c.teamFromPurpose = true;
  }
  c.team = true;
  const t = timelineOf(record.timeline);
  if (t) {
    record.timeAvailable = t.time;
    c.timeAvailable = true;
  }
  if (p.experienceLevel && !record.experienceLevel) record.experienceLevel = p.experienceLevel;
  if (!c.depth || !depthOf(record.depth)) record.depth = suggestDepth(record);
  return record;
}

/** The depth in force: the record's own, or the one its answers suggest, or null before the scope is known. */
export const depthFor = (record) => (record && depthOf(record.depth) ? record.depth : record && record.purpose ? suggestDepth(record) : null);

/** True when the depth leaves this guide page out. */
export const skipsScreen = (record, screen) => {
  const d = depthOf(depthFor(record));
  return Boolean(d && d.skip.includes(screen));
};

/** True when the purpose has nothing riding on it commercially: no business case, no age-rating question. */
export const isLight = (record) => Boolean(record && purposeOf(record.purpose) && purposeOf(record.purpose).light);

/** True when the depth (or a light purpose, for the business case) leaves this document chapter out. No scope: nothing is. */
export const dropsSection = (record, id) => {
  if (id === 'business' && isLight(record)) return true;
  const d = depthOf(depthFor(record));
  return Boolean(d && d.drop.includes(id));
};

/** Words in a description that say the purpose, for the AI chat and typed answers. */
export const PURPOSE_WORDS = [
  ['jam', /\b(game ?jam|jam|hackathon|challenge|deadline)\b/i],
  ['learn', /\b(learn|learning|practi[cs]e|course|school|class|homework|tutorial|student)\b/i],
  ['portfolio', /\b(portfolio|showcase|show ?reel|get hired|job)\b/i],
  ['pitch', /\b(prototype|pitch|proof of concept|vertical slice|demo for)\b/i],
  ['release', /\b(release|publish|earn|money|income|payout|commercial|sell)\b/i],
  ['client', /\b(client|brand|agency|commission|for a company)\b/i],
  ['production', /\b(aaa|studio|production|multi-?year|years|big team)\b/i],
  ['fun', /\b(fun|friends|hobby|for myself|just because)\b/i]
];

/** The purpose a piece of text names, or null. */
export function purposeFromText(text) {
  const t = String(text || '');
  const hit = PURPOSE_WORDS.find(([, re]) => re.test(t));
  return hit ? hit[0] : null;
}
