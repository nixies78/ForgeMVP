/**
 * design-record.js - the one record every way into Forge fills, and the rules for when it is complete.
 *
 * The questions, the randomiser and the AI chat all end in the same game design document. They get there
 * by filling this record (support/gdd-design-record.md, section 3); the GDD is built from the record
 * alone, so two people who reach the same game by different tools get the same document.
 *
 * Pure functions, no DOM: the guide, the randomiser page, the chat page, the server and the tests all
 * share them.
 */

/** The fields, in the record's own order. `answers` is `[{ qId, optionValue }]`. */
export function emptyRecord() {
  return {
    gameTypeKey: null,
    brandKey: null,
    brandRulesAccepted: false,
    answers: [],
    players: null,
    playerCount: null,
    world: null,
    session: null,
    setting: null,
    tone: null,
    name: '',
    experienceLevel: null,
    team: null,
    timeAvailable: null,
    /** Which of the defaulted choices the creator has actually seen and accepted. */
    confirmed: { shape: false, tone: false },
    /** Which tool started the record: guided, randomiser or chat. */
    source: 'guided',
    /**
     * The randomiser game type a spin landed on, when that matters: several share one catalogue type (Prop
     * Hunt and Hide and Seek are both party_prop_hunt) but each has its own island names (island-names.js).
     */
    reelType: null
  };
}

/* ------------------------------------------------------------------------------------------------ */
/* The fixed values and how they read                                                                */
/* ------------------------------------------------------------------------------------------------ */

export const SHAPE_FIELDS = ['players', 'playerCount', 'world', 'session'];

/** Display labels for the record's fixed values (the slugs live in public/data/library/recipes.json). */
export const VALUE_LABELS = {
  verb: {
    fighting: 'Fighting', 'getting-through': 'Getting through', hiding: 'Hiding', hunting: 'Hunting', solving: 'Solving',
    surviving: 'Surviving', building: 'Building', collecting: 'Collecting', defending: 'Defending', scoring: 'Scoring',
    exploring: 'Exploring', sneaking: 'Sneaking', 'hanging-out': 'Hanging out'
  },
  players: {
    'teams-against-each-other': 'Teams against each other', 'everyone-for-themselves': 'Everyone for themselves',
    'a-few-against-many': 'A few against many', 'together-against-the-game': 'Together against the game', 'on-your-own': 'On your own'
  },
  playerCount: { 1: 'One player', '2-4': '2–4 players', '5-10': '5–10 players', '10-20': '10–20 players', '20-50': '20–50 players' },
  world: {
    'one-arena': 'One arena', 'a-course': 'A course', 'a-tower': 'A tower', 'rooms-and-corridors': 'Rooms and corridors',
    'a-hub-with-branches': 'A hub with branches', 'a-big-open-space': 'A big open space'
  },
  session: {
    'under-5-minutes': 'Under 5 minutes', '5-15-minutes': '5–15 minutes', '15-45-minutes': '15–45 minutes',
    'longer-than-that': 'Longer than that', 'as-long-as-you-like': 'As long as you like'
  },
  experienceLevel: { beginner: 'Complete beginner', some: 'Some experience', experienced: 'Experienced', expert: 'Expert' },
  team: { solo: 'Just me', '2-3': 'Two or three of us', '4-or-more': 'Four or more' },
  timeAvailable: { 'a-weekend': 'A weekend', 'a-few-weeks': 'A few weeks', longer: 'Longer' }
};

/** What each shape field asks, for the confirm screen and the chat panel. */
export const FIELD_LABELS = {
  gameTypeKey: 'Game type', brandKey: 'Brand', setting: 'Setting', tone: 'Tone', players: 'Who plays against whom',
  playerCount: 'How many players', world: 'The shape of the world', session: 'How long a session lasts',
  experienceLevel: 'Your UEFN experience', name: 'Game name', team: 'Who is building it', timeAvailable: 'Time available'
};

export const valueLabel = (field, value) => (VALUE_LABELS[field] && VALUE_LABELS[field][value]) || value || '';

/* ------------------------------------------------------------------------------------------------ */
/* What a creator may choose: only what the library has reviewed content for                         */
/* ------------------------------------------------------------------------------------------------ */

/**
 * The ids a creator may be offered (library decision 4: reviewed entries only; dev mode sees drafts).
 * A game type also has to exist in the guide's catalogue, since its questions and devices come from there.
 */
export function offeredIds(lib, { devMode = false, dataset = null } = {}) {
  const ids = (kind) =>
    new Set(Object.values(lib[kind] || {}).filter((e) => devMode || e.status === 'reviewed').map((e) => e.id));
  const gameTypes = ids('gameType');
  if (dataset) for (const key of [...gameTypes]) if (!dataset.gameTypes[key]) gameTypes.delete(key);
  return { gameTypes, settings: ids('setting'), brands: ids('brand'), tones: ids('tone'), worlds: ids('world'), players: ids('players') };
}

/* ------------------------------------------------------------------------------------------------ */
/* Defaults, completeness and the next step                                                          */
/* ------------------------------------------------------------------------------------------------ */

/**
 * Fill every empty shape field, and the tone, from the game type's defaults. Values already set are kept,
 * so a choice the creator made (or the randomiser spun) is never overwritten.
 */
export function applyDefaults(record, lib) {
  const type = record.gameTypeKey && (lib.gameType || {})[record.gameTypeKey];
  if (!type) return record;
  const d = type.parts.defaults || {};
  for (const field of SHAPE_FIELDS) if (!record[field] && d[field]) record[field] = d[field];
  if (!record.tone && d.tone) record.tone = d.tone;
  return record;
}

/** The questions the chosen game type asks, from the guide's catalogue. */
export function typeQuestions(dataset, record) {
  const type = record.gameTypeKey && dataset.gameTypes[record.gameTypeKey];
  return (type && type.questions) || [];
}

export const isRealBrand = (brandKey) => Boolean(brandKey && brandKey !== 'original');

/**
 * Every required field still missing, in the order the guided flow asks for them. Each item names the
 * screen that fills it, so the next step is simply the first item.
 */
export function missingSteps(record, dataset) {
  const out = [];
  if (!record.gameTypeKey || !dataset.gameTypes[record.gameTypeKey]) {
    out.push({ field: 'gameTypeKey', screen: record.categoryKey ? 'gametype' : 'category' });
    return out;
  }
  for (const q of typeQuestions(dataset, record)) {
    if (!record.answers.some((a) => a.qId === q.id)) out.push({ field: 'answers', qId: q.id, screen: 'question' });
  }
  if (!record.confirmed.shape || SHAPE_FIELDS.some((f) => !record[f])) out.push({ field: 'shape', screen: 'shape' });
  if (!record.brandKey) out.push({ field: 'brandKey', screen: 'brand' });
  if (isRealBrand(record.brandKey) && !record.brandRulesAccepted) out.push({ field: 'brandRulesAccepted', screen: 'restriction' });
  if (!isRealBrand(record.brandKey) && !record.setting) out.push({ field: 'setting', screen: 'setting' });
  if (!record.tone || !record.confirmed.tone) out.push({ field: 'tone', screen: 'tone' });
  if (!record.experienceLevel) out.push({ field: 'experienceLevel', screen: 'experience' });
  return out;
}

/** The screen that fills the first missing field, or the sign-off page when nothing is missing. */
export function nextStep(record, dataset) {
  const first = missingSteps(record, dataset)[0];
  return first ? { screen: first.screen, qId: first.qId || null } : { screen: 'signoff' };
}

/** True when a GDD can be signed off: every required field set, and the game named. */
export function readyToSign(record, dataset) {
  return missingSteps(record, dataset).length === 0 && Boolean(String(record.name || '').trim());
}

/* ------------------------------------------------------------------------------------------------ */
/* Handing a record from one tool to another                                                         */
/* ------------------------------------------------------------------------------------------------ */

const SIMPLE = ['gameTypeKey', 'brandKey', 'players', 'playerCount', 'world', 'session', 'setting', 'tone', 'experienceLevel', 'team', 'timeAvailable', 'name', 'reelType', 'source'];

/**
 * The record as URL query parameters, so the randomiser and chat pages can hand over to the guide with a
 * plain link (index.html?<query>#/next). Only known fields are written.
 */
export function recordToQuery(record) {
  const params = new URLSearchParams();
  params.set('from', record.source || 'guided');
  for (const field of SIMPLE) if (field !== 'source' && record[field]) params.set(field, String(record[field]));
  if (record.answers && record.answers.length) params.set('answers', record.answers.map((a) => `${a.qId}:${a.optionValue}`).join(','));
  if (record.brandRulesAccepted) params.set('brandRulesAccepted', '1');
  const confirmed = Object.entries(record.confirmed || {}).filter(([, v]) => v).map(([k]) => k);
  if (confirmed.length) params.set('confirmed', confirmed.join(','));
  return params.toString();
}

/**
 * Read a record back from a query string, checking every value against the data so a stale or edited
 * link cannot put something into the record the app does not know. Unknown values are dropped and
 * reported in `ignored`.
 */
export function recordFromQuery(search, { dataset, lib }) {
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const record = emptyRecord();
  const ignored = [];
  if (!params.get('from')) return { record: null, ignored };
  record.source = ['guided', 'randomiser', 'chat'].includes(params.get('from')) ? params.get('from') : 'guided';
  const vocab = lib.recipes.vocab;
  const ok = {
    gameTypeKey: (v) => Boolean(dataset.gameTypes[v]),
    brandKey: (v) => v === 'original' || dataset.brands.some((b) => b.id === v),
    setting: (v) => Boolean((lib.setting || {})[v]),
    tone: (v) => Boolean((lib.tone || {})[v]),
    players: (v) => vocab.players.includes(v),
    playerCount: (v) => vocab.playerCount.includes(v),
    world: (v) => vocab.world.includes(v),
    session: (v) => vocab.session.includes(v),
    experienceLevel: (v) => vocab.experienceLevel.includes(v),
    team: (v) => vocab.team.includes(v),
    timeAvailable: (v) => ['a-weekend', 'a-few-weeks', 'longer'].includes(v),
    name: (v) => v.length <= 60,
    reelType: (v) => v.length <= 40
  };
  for (const [field, check] of Object.entries(ok)) {
    const value = params.get(field);
    if (value === null || value === '') continue;
    if (check(value)) record[field] = value;
    else ignored.push(`${field}=${value}`);
  }
  const questions = typeQuestions(dataset, record);
  for (const pair of (params.get('answers') || '').split(',').filter(Boolean)) {
    const [qId, optionValue] = pair.split(':');
    const q = questions.find((x) => x.id === qId);
    if (q && (q.options || []).some((o) => o.value === optionValue)) record.answers.push({ qId, optionValue });
    else ignored.push(`answer ${pair}`);
  }
  record.brandRulesAccepted = params.get('brandRulesAccepted') === '1';
  for (const key of (params.get('confirmed') || '').split(',')) if (key in record.confirmed) record.confirmed[key] = true;
  return { record, ignored };
}

/** The guide's answer shape ({ qId, qPrompt, optionValue, optionLabel }) for a record's answers. */
export function guideAnswers(dataset, record) {
  const questions = typeQuestions(dataset, record);
  return record.answers
    .map((a) => {
      const q = questions.find((x) => x.id === a.qId);
      const o = q && (q.options || []).find((x) => x.value === a.optionValue);
      return q && o ? { qId: q.id, qPrompt: q.prompt, optionValue: o.value, optionLabel: o.label } : null;
    })
    .filter(Boolean);
}
