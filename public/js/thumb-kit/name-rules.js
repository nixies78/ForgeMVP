// Name + tagline rules (agreed 2026-11-25).
// TITLE: an idiom / pop-culture phrase tied to the flavour, twisted 1–2 words towards the game type or hook.
//        Never the raw game type. 2–4 words. (Written by a language model or by hand; see data/names-sample.json.)
// TAGLINE: [hook word, only if it's a visual style or pace] + [flavour] + [game type]. Built here, no model needed.

// Hook → tagline word. null = a comedy/writing direction, which is left out of the tagline.
export const HOOK_TAG = {
  'Dry and deadpan': null,
  'Loud and stupid': 'Chaotic',
  'Punishing, and proud of it': 'Hardcore',
  'Brutal but fair': 'Hardcore',
  'Cute on the surface': 'Cute',
  "Gentle — you can't really lose": 'Casual',
  'Cosy and unhurried': 'Cosy',
  'Tense, then sudden': null,
  'Slow and creeping': 'Creepy',
  'So fast you barely think': 'High-Speed',
  "Chaotic — nobody's in control": 'Chaotic',
  'Grand and serious': 'Epic',
  'Weird, played straight': null,
};
// Flavour → the word used in the tagline (an adjective where one reads better).
export const FLAVOUR_TAG = {
  Vampires: 'Vampire', Dinosaurs: 'Dino', 'Sci-fi future': 'Sci-Fi', 'Medieval fantasy': 'Medieval', 'Wild West': 'Western',
  Underwater: 'Underwater', 'Space station': 'Space Station', 'After the end': 'Wasteland', 'Ancient Egypt': 'Egyptian',
  Pirates: 'Pirate', Cyberpunk: 'Cyberpunk', 'Haunted house': 'Haunted', Jungle: 'Jungle', Arctic: 'Arctic', 'Neon city': 'Neon',
  'Toy box': 'Toy Box', Kitchen: 'Kitchen', School: 'School', Prison: 'Prison', Circus: 'Circus', Superheroes: 'Superhero',
  Ninjas: 'Ninja', Zombies: 'Zombie', 'Fairy tale': 'Fairy Tale',
  'Star Wars': 'Star Wars', LEGO: 'LEGO', TMNT: 'TMNT', 'Fall Guys': 'Fall Guys', 'Squid Game': 'Squid Game',
  'The Walking Dead': 'Walking Dead', 'K-Pop Demon Hunters': 'K-Pop Demon',
};
export const GAME_TYPE_WORDS = ['Box Fight', 'Zone Wars', 'Red vs Blue', 'Gun Game', 'Deathrun', 'Parkour Obby', 'Obby', 'Racing', 'Prop Hunt',
  'Hide and Seek', 'Infection', 'Murder Mystery', 'Escape Room', 'Horror Map', 'Tycoon', 'Simulator', 'Tower Defence', 'Horde Survival',
  'Boss Fight', 'Capture the Flag', 'Sports Game', 'Metroidvania', 'Open World Adventure', 'Heist', 'Social Hub'];

// One line only: the strapline looks much worse on two lines. ~22 characters fit one line at the strap size.
export const STRAP_MAX = 22;
// Shorter names used when the full one doesn't fit.
export const TYPE_SHORT = {
  'Parkour Obby': 'Obby', 'Murder Mystery': 'Mystery', 'Horde Survival': 'Survival', 'Tower Defence': 'Defence',
  'Capture the Flag': 'CTF', 'Open World Adventure': 'Adventure', 'Hide and Seek': 'Hide & Seek', 'Horror Map': 'Horror',
  'Escape Room': 'Escape', 'Social Hub': 'Hangout', 'Sports Game': 'Sports', 'Box Fight': 'Box Fights', 'Boss Fight': 'Boss Fight',
};
export const FLAVOUR_SHORT = { 'Space Station': 'Space', 'K-Pop Demon': 'K-Pop', 'Walking Dead': 'Walker', 'Fairy Tale': 'Fairy Tale', Underwater: 'Deep Sea', 'Star Wars': 'Star Wars' };
// Candidates from most to least complete; the first that fits one line wins.
export function taglineOptions(flavour, type, hook) {
  const h = HOOK_TAG[hook], f = FLAVOUR_TAG[flavour] || flavour, fs = FLAVOUR_SHORT[f] || f, t = type, ts = TYPE_SHORT[type] || type;
  const opts = [[h, f, t], [h, f, ts], [f, t], [f, ts], [h, fs, ts], [fs, ts]].map(a => a.filter(Boolean).join(' '));
  return [...new Set(opts)];
}
export const tagline = (flavour, type, hook) => {
  const o = taglineOptions(flavour, type, hook);
  return o.find(t => t.length <= STRAP_MAX) || o[o.length - 1];
};

// Long titles go on two balanced lines so they stay big. Prefer breaking after a comma; otherwise the
// break that makes the two lines closest in length.
export const ONE_LINE_MAX = 14;
export function splitTitle(title) {
  if (title.length <= ONE_LINE_MAX) return [title];
  const w = title.split(' ');
  if (w.length < 2) return [title];
  let best = null;
  for (let i = 1; i < w.length; i++) {
    const a = w.slice(0, i).join(' '), b = w.slice(i).join(' ');
    let cost = Math.abs(a.length - b.length);
    if (a.endsWith(',')) cost -= 6;                        // a natural pause
    if (/^(the|a|an|of|and|&)$/i.test(w[i - 1])) cost += 8; // don't end a line on a small word
    if (!best || cost < best.cost) best = { cost, lines: [a, b] };
  }
  return best.lines;
}

// Checks shown on each card (warnings, not rejections, while the rules are being tuned).
export function checkTitle(title, type) {
  const words = title.split(/\s+/).length;
  const lines = splitTitle(title);
  const warn = [];
  if (words < 2 || words > 4) warn.push(`${words} words (rule: 2–4)`);
  const longest = Math.max(...lines.map(l => l.length));
  if (longest > 16) warn.push(`a line of ${longest} chars, the title will be small`);
  if (Math.max(...title.split(' ').map(w => w.length)) > 11) warn.push('a word longer than 11 letters');
  const hit = GAME_TYPE_WORDS.find(g => title.toLowerCase().includes(g.toLowerCase()));
  if (hit) warn.push(`contains the game type "${hit}"`);
  if (/:/.test(title)) warn.push('has a colon/subtitle');
  return { chars: title.length, words, lines: lines.length, warn };
}
export function checkTagline(t) {
  const words = t.split(/\s+/).length;
  const warn = [];
  if (t.length > STRAP_MAX) warn.push(`${t.length} chars, may not fit one line`);
  return { words, warn };
}
