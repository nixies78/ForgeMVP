// Tone rules (2026-12-03). The hook (tone) now reaches the picture, not just the text.
// Readable version with the reasons: IMAGE-RULES.md. Shared by the browser and thumbs.mjs.
//
// Why: the library was one image per flavour x game type, shared by all 13 hooks, and the game type picked the
// look ("Big battle" for Boss Fight and Horde Survival). So "Cosy and unhurried" got fire, a horde and "WAVE 99".
// Now each tone has its own picture rules, and they go FIRST in the prompt so the game type can't override them.
//
// To keep the image count down, tones that look alike share one image: a PICTURE MOOD. The tone's own
// differences then come from the text, font and colour grade laid over it (no extra images).

const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// ---------- Picture moods: one image per flavour x game type x mood.
export const PICTURE_MOODS = {
  calm:     { label: 'Calm',           tones: ['Cosy and unhurried', "Gentle — you can't really lose", 'Cute on the surface'] },
  wild:     { label: 'Wild',           tones: ['Loud and stupid', "Chaotic — nobody's in control", 'So fast you barely think'] },
  serious:  { label: 'Serious',        tones: ['Punishing, and proud of it', 'Brutal but fair', 'Grand and serious'] },
  dread:    { label: 'Dread',          tones: ['Tense, then sudden', 'Slow and creeping'] },
  straight: { label: 'Straight-faced', tones: ['Dry and deadpan', 'Weird, played straight'] },
};
export const moodOfTone = tone => Object.keys(PICTURE_MOODS).find(m => PICTURE_MOODS[m].tones.includes(tone)) || 'wild';

// ---------- Per tone. picture = what the image must feel like; acting = what the characters do (body first: many
// characters have faces that cannot change); avoid = what kills the tone; text = how words go on (see TEXT_STYLES).
export const TONES = {
  'Cosy and unhurried': {
    picture: 'Warm, soft and peaceful. Golden lamp light or late-afternoon sun, soft shadows, warm creams, honey, sage green and soft pink. A small, snug place seen at a gentle eye-level angle, with homely detail (blankets, mugs, plants, string lights). Lots of calm space; nothing is in a hurry.',
    acting: 'Happy and cutesy: big warm smiles, sparkly happy eyes where the face can move, relaxed and snug (cuddled in a blanket, sipping a hot drink, waving). Everyone in the picture looks adorable and content.',
    avoid: 'No fire except a fireplace or candle, no explosions, no crowds or hordes, no weapons pointed at anything, no storm, no wave numbers, no speed lines, no screaming.',
    threat: 'The villain or monster of the game is cosy too: drawn cute, round and friendly, smiling and joining in the snug moment (in slippers, holding a mug, wrapped in a blanket). Never scary, never looming.',
    text: 'soft', textLine: 'name', wild: ['papercut', 'retro', 'family'] },
  "Gentle — you can't really lose": {
    picture: 'Bright, airy and safe. Soft daylight, pastel sky, rounded shapes, a wide open friendly space with a clear path. The feeling is: you will be fine here.',
    acting: 'Cheerful and unbothered: a wave, a thumbs-up or a little hop, open body language.',
    avoid: 'No danger, no drops into darkness, no sharp spikes, no angry enemies, no fire, no countdown or wave numbers.',
    threat: 'Enemies, if any, are round, soft and clearly beatable, mid-bounce or already tumbling over comically.',
    text: 'soft', textLine: 'name', wild: ['papercut', 'retro', 'family'] },
  'Cute on the surface': {
    picture: 'Sweet, pastel and adorable at first glance: candy colours, soft light, big round shapes. But ONE small, clearly visible detail is mean or wrong (a sly smirk, a hidden trap, a tiny sharp tooth, a cake with a fuse), and it is the second thing you notice.',
    acting: 'Innocent and sweet, with one sneaky tell: a glance sideways, something hidden behind the back.',
    avoid: 'No gore, no outright horror, no darkness: the meanness is a wink, not a scare.',
    threat: 'The threat looks cute too: fluffy, round, big-eyed, but with one mean detail.',
    text: 'soft', textLine: 'name', wild: ['papercut', 'portrait', 'family'] },
  'Loud and stupid': {
    picture: 'Slapstick and bright: flat sunny light, very saturated primary colours, cartoon physics. Something absurd is happening at the peak of the joke (mid-pratfall, launched by a giant spring, a pie in mid-air). Silly, not epic.',
    acting: 'Goofy and over the top: flailing limbs, mid-tumble, flung through the air, cartoon wobble. A huge open-mouthed laugh or shriek only where the face can move.',
    avoid: 'No grim or heroic framing, no dramatic sky, no movie-poster backlight, no realistic fire, no serious fighting stance.',
    threat: 'The enemies are the butt of the joke: dizzy, bonked, tangled or sliding on something. They stay the game’s own enemies; never turn them into circus clowns.',
    text: 'loud', textLine: 'promise', wild: ['pixel', 'portrait', 'bmovie'] },
  "Chaotic — nobody's in control": {
    picture: 'Too much happening at once, but still readable: lots of characters and objects flying in every direction, bright colours, a tilted camera, confetti and debris. The main character is at the centre of the mess, clearly picked out.',
    acting: 'Overwhelmed but loving it: ducking, dodging, both arms up, looking several ways at once.',
    avoid: 'No grim mood, no darkness, no single calm hero pose, no empty space except the title area.',
    threat: 'Several enemies or hazards at once, all slightly ridiculous.',
    text: 'loud', textLine: 'promise', wild: ['neon'] },
  'So fast you barely think': {
    picture: 'Pure speed: strong motion blur and speed streaks, a low camera rushing along with the action, the world smearing past at the edges, one sharp point of focus on the main character. Bright and punchy.',
    acting: 'Leaning hard into the motion, mid-sprint, mid-jump or mid-drift, eyes locked forward.',
    avoid: 'No standing still, no calm scenery shot, no clutter in the line of travel.',
    threat: 'Hazards whip past in a blur; nothing is looming.',
    text: 'fast', textLine: 'promise', wild: ['neon', 'pixel'] },
  'Punishing, and proud of it': {
    picture: 'Harsh and intimidating: a long, deadly course or arena stretching away, hard contrast, cold steel greys with one hot warning colour (red or orange). The challenge is the star; it looks hard on purpose.',
    acting: 'Gritty determination: bracing, gripping a ledge, bruised but standing. Narrowed eyes only where the face can move.',
    avoid: 'No cheerfulness, no pastel, no confetti, no easy-looking path.',
    threat: 'The obstacle or boss is large and unforgiving, shown clearly.',
    text: 'stark', textLine: 'promise', wild: ['duotone', 'portrait', 'looming', 'silhouette', 'ensemble', 'splitface'] },
  'Brutal but fair': {
    picture: 'A tense, clean duel with the challenge: the danger and the way past it are both clearly visible (the gap you can just make, the opening in the attack). Strong contrast, readable shapes, restrained colour.',
    acting: 'Focused and ready, mid-dodge or reading the pattern, calm under pressure.',
    avoid: 'No clutter that hides the challenge, no goofy acting, no confetti.',
    threat: 'One clear danger with a readable tell (wind-up glow, a pattern on the floor).',
    text: 'stark', textLine: 'promise', wild: ['duotone', 'ink', 'portrait', 'ensemble', 'splitface'] },
  'Grand and serious': {
    picture: 'Epic scale, played completely straight: a vast landscape or huge structure, a small figure against it, low sun, haze and god rays, deep restrained colours. Cinematic and still, like a film poster.',
    acting: 'Still and stoic: standing tall, looking into the distance, no cartoon reactions.',
    avoid: 'No jokes, no cartoon faces, no confetti, no clutter, no bright candy colours.',
    threat: 'If shown, the threat is distant and enormous, part of the scale.',
    text: 'epic', textLine: 'promise', wild: ['minimal', 'duotone', 'mono', 'silhouette'] },
  'Tense, then sudden': {
    picture: 'The second before the scare: a quiet, dark, still scene lit by one small light, with something just beginning to appear at the edge of the frame or behind the main character. Mostly calm, one sharp point of danger.',
    acting: 'Frozen, holding breath, listening, a hand on a door or a light raised.',
    avoid: 'No chaos, no action mid-fight, no bright colours, no gore.',
    threat: 'Barely visible: a shape in a doorway, eyes in the dark, a hand on a shoulder.',
    text: 'quiet', textLine: 'promise', wild: ['macro', 'minimal', 'portrait', 'mono', 'looming', 'splitface'] },
  'Slow and creeping': {
    picture: 'Building dread: fog, long empty corridors or fields, low cold light, muted blues and greys. Something wrong is far away and getting closer. Lots of empty space.',
    acting: 'Small in the frame, walking slowly, looking back over the shoulder.',
    avoid: 'No jump-scare moment, no bright colours, no clutter, no action.',
    threat: 'Far off and indistinct, a silhouette in the fog.',
    text: 'quiet', textLine: 'none', wild: ['minimal', 'macro', 'mono'] },
  'Dry and deadpan': {
    picture: 'Deadpan comedy, like a spoof action-comedy film poster: the world around the main character is clearly crazy and over the top (absurd chaos, wacky mayhem, things flying everywhere, enemies tumbling, cartoon explosions of confetti and foam, bright saturated colours), and in the middle of it the main character is completely calm and straight-faced. The joke is the contrast between the madness and the face.',
    acting: 'Totally deadpan in the middle of the chaos: a flat, unimpressed, slightly tired "oh, not again" look where the face can move, stiff calm posture, maybe holding something absurd with total seriousness.',
    avoid: 'No calm or empty surroundings: the scene must look clearly mad. The main character never screams, panics or grins.',
    threat: 'Enemies are part of the madness: absurd and over the top, and the main character ignores them.',
    text: 'plain', textLine: 'promise', wild: ['ink', 'portrait', 'mono'] },
  'Weird, played straight': {
    picture: 'Normal in every way except ONE impossible thing, shown clearly and treated as completely ordinary (a commuter train of ducks, a calm office on the ceiling). Natural lighting, sensible colours, a straight camera.',
    acting: 'Going about their business as if nothing were strange.',
    avoid: 'No winking at the camera, no surprised faces on the main character.',
    threat: 'Whatever the game fights is part of the one strange rule.',
    text: 'plain', textLine: 'promise', wild: ['ink', 'papercut'] },
};

// ---------- The picture brief per MOOD (the one image a group of tones shares). Written from the tones above, using
// the gentlest tone's limits, so the shared image never breaks any tone in the group.
export const MOOD_PICTURE = Object.fromEntries(Object.entries(PICTURE_MOODS).map(([m, g]) => {
  const lead = TONES[g.tones[0]];
  return [m, { picture: lead.picture, acting: lead.acting, avoid: g.tones.map(t => TONES[t].avoid).join(' '), threat: lead.threat }];
}));

// ---------- Text. Every image keeps an empty title area (ab-rules.js zonePrompt), but not every spin puts words on it.
// textLine: 'promise' = the game's promise line ("WAVE 99"), 'name' = the island's name, 'none' = no title at all.
// A promise only appears when it fits the tone (a cosy horde never says "WAVE 99").
export const TEXT_STYLES = {
  soft:  { fontSet: 'Cute',      size: 'medium', case: 'Title Case', outline: 'thin, warm dark brown', tilt: 0, badge: false, note: 'Rounded and friendly, sits gently in the title area. No badge.' },
  loud:  { fontSet: 'Bold',      size: 'huge',   case: 'UPPERCASE',  outline: 'thick black',          tilt: -6, badge: true, note: 'Huge, tilted, thick outline, may overlap the edge of the art a little.' },
  fast:  { fontSet: 'Action',    size: 'large',  case: 'UPPERCASE',  outline: 'thick black',          tilt: -4, slant: true, badge: false, note: 'Slanted forward with speed streaks behind it. Short words only.' },
  stark: { fontSet: 'Cinematic', size: 'large',  case: 'UPPERCASE',  outline: 'none, hard shadow',    tilt: 0, badge: false, note: 'Condensed, stark white or warning red. Statements: "ONLY 1% FINISH".' },
  epic:  { fontSet: 'Cinematic', size: 'medium', case: 'UPPERCASE',  outline: 'none, soft glow',      tilt: 0, tracking: 'wide', badge: false, note: 'Film-poster title, widely spaced, centred low or top. Can be left off.' },
  quiet: { fontSet: 'Spooky',    size: 'small',  case: 'UPPERCASE',  outline: 'none',                 tilt: 0, badge: false, note: 'Small and low in the frame, lots of dark space around it, or no text.' },
  plain: { fontSet: 'Cinematic', size: 'small',  case: 'Sentence case', outline: 'none',              tilt: 0, badge: false, plainFont: 'Inter, Arial, sans-serif', note: 'A plain sign or caption, set dead straight, like a label on a museum exhibit.' },
};
// Wildcard looks change the text too (or drop it).
export const WILD_TEXT = {
  minimal:  { text: 'none-or-tiny', note: 'Usually no text. If any, tiny and in the empty space.' },
  macro:    { text: 'none',         note: 'No text: the close-up is the hook.' },
  duotone:  { text: 'tone',         note: "The tone's own style, printed in whichever of the two inks stands out." },
  ink:      { text: 'plain',        note: 'A comic caption box in the top corner.' },
  papercut: { text: 'soft',         note: 'Cut-paper letters with a soft shadow.' },
  blockbuster: { text: 'tone',      note: 'Film-poster title, in the tone’s own style.' },
  silhouette: { text: 'tone',       note: 'In the tone’s own style, on the plain background.' },
  looming:  { text: 'tone',         note: 'In the tone’s own style, over the dark of the threat.' },
  ensemble: { text: 'tone', note: '' }, splitface: { text: 'tone', note: '' }, noir: { text: 'tone', note: '' }, bmovie: { text: 'tone', note: '' },
  family: { text: 'tone', note: '' }, showdown: { text: 'tone', note: '' }, disaster: { text: 'tone', note: '' }, anime: { text: 'tone', note: '' },
  shattered: { text: 'tone', note: '' }, sports: { text: 'tone', note: '' },
  retro:    { text: 'soft',         note: 'Rounded friendly letters, like a travel poster caption.' },
  pixel:    { text: 'loud',         note: 'Pixel font (Press Start 2P) with a hard drop shadow.' },
  neon:     { text: 'fast',         note: 'Glowing neon outline letters to match.' },
  portrait: { text: 'tone',         note: "The tone's own text style, on the empty side away from the face." },
  mono:     { text: 'tone',         note: "The tone's own style, printed in the one ink (or the paper colour where the ink is behind it)." },
};

// ---------- Ink sets (2026-12-04). The two-colour print was always orange and navy, and "monochrome" read as plain
// black and white. Each print now gets an ink set, chosen by the spin (or fixed by the test). css = the colours the
// text overlay uses so the words look printed in the same inks.
export const DUO_INKS = [
  { name: 'hot orange and deep navy',    paper: 'off-white', css: ['#ff6a1a', '#14213d'] },
  { name: 'hot pink and deep teal',      paper: 'off-white', css: ['#ff3d8b', '#0b4f5c'] },
  { name: 'acid yellow and deep violet', paper: 'off-white', css: ['#f4e225', '#3b1c6e'] },
  { name: 'tomato red and dark green',   paper: 'cream',     css: ['#e8402a', '#123d2a'] },
  { name: 'electric blue and tangerine', paper: 'off-white', css: ['#1f5cff', '#ff8a1f'] },
];
// Reviewed 2026-12-04: the pale-paper risographs (pink on grey, green on cream) looked washed out. Every set is now
// a dark ink on a strong paper colour (or a bright ink on black), so the print has real solid darks.
export const MONO_INKS = [
  { name: 'cyanotype: deep Prussian blue on pale blue-white paper', css: ['#e9f1f7', '#123a6b'] },
  { name: 'blood red ink on black paper',                          css: ['#0b0b0b', '#d4141c'] },
  { name: 'bright gold ink on deep navy paper',                    css: ['#0d1430', '#f2b632'] },
  { name: 'emerald green ink on black paper',                      css: ['#0a0a0a', '#19c46b'] },
  { name: 'dark navy ink on bright orange paper',                  css: ['#ff7a1a', '#101a3a'] },
];
export const inkFor = l => {
  const list = l.wild === 'mono' ? MONO_INKS : DUO_INKS;
  return list[(l.ink ?? hash(`${l.flavour}|${l.type}|${l.mood}`) % list.length) % list.length];
};
// Promises that clash with a tone are swapped for the island name.
export const textLineFor = (tone, promise) => {
  const t = TONES[tone];
  if (!t || t.textLine === 'none') return null;
  if (t.textLine === 'name') return 'name';
  return promise ? 'promise' : 'name';
};

// ---------- Wildcards: about 1 image in 6 per mood uses a wildcard look that suits the tone, picked by a stable
// hash of the spin, so variety costs no extra images (it replaces a normal one).
export const WILD_SHARE = 6;

// Some looks only suit certain game types (feedback 2026-12-04).
export const WILD_TYPES = { splitface: ['Murder Mystery', 'Infection'], ensemble: ['Heist', 'Capture the Flag'] };
export function wildFor(flavour, type, mood) {
  const fits = [...new Set(PICTURE_MOODS[mood].tones.flatMap(t => TONES[t].wild))].filter(w => !WILD_TYPES[w] || WILD_TYPES[w].includes(type));
  const h = hash(`${flavour}|${type}|${mood}`);
  return h % WILD_SHARE === 0 && fits.length ? fits[(h >> 3) % fits.length] : null;
}

// ---------- Faces. The biggest cause of extra eyes: the old prompt gave every character a human expression
// ("narrowed eyes, gritted teeth") on top of a face that can't move or that has its own eyes.
export const FACE_RULES = 'Faces: every character has exactly the eyes, mouth and features in their description and no others: no extra eyes, no second face, no human teeth or eyebrows added to a non-human head. Where a character\'s face cannot change, show the mood only through body language.';

// The prompt block for a picture mood (goes first, before the game type's scene).
export function tonePrompt(mood) {
  const p = MOOD_PICTURE[mood];
  return [
    `TONE (most important, overrides anything below that disagrees): ${p.picture}`,
    `Acting: ${p.acting}`,
    `Threats: ${p.threat}`,
    `Avoid: ${p.avoid}`,
  ].join('\n');
}

// ---------- Rendering style per mood (replaces the game type's family look, which made a cosy horde a movie poster).
export const MOOD_STYLE = {
  calm:     'Style: soft, warm stylised 3D render in the Fortnite art style, gentle and inviting, like a cosy screenshot: rounded shapes, soft shadows, a little glow on warm lights.',
  wild:     'Style: bold, flat, hand-painted cartoon illustration like a top YouTube game thumbnail: thick dark outlines, chunky simple shapes, very saturated primary colours, high contrast.',
  serious:  'Style: cinematic stylised 3D render in the Fortnite art style, like a film poster: restrained deep colours, strong contrast, sharp detail.',
  dread:    'Style: dark, atmospheric stylised 3D render in the Fortnite art style: deep shadows, one small light source, fog, still all-ages.',
  straight: 'Style: bright, crisp stylised 3D render in the Fortnite art style, like a comedy film poster: clean even light, saturated colours, everything sharp and readable.',
};
