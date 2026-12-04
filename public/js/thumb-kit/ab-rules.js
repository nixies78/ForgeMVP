import { TOOLKIT, FALL_GUYS, SAFE_SETTING, OVERLAY_FLAVOURS, OVERLAY_SETTING } from './cast-toolkit.js';
import { ORIGINAL_REGULARS, ORIGINAL_THEMED, NO_AI_FLAVOURS } from './cast-originals.js';
// A/B thumbnail test (2026-12-01), after the review from a thumbnail expert and a look at the top islands on fortnite.gg.
//   A = the layered composer, with a payoff pose and the new short text.
//   B = one finished image per spin ("one-shot"), painted from the same rules, with the same text on top.
// Both are generated ahead of time; a spin only looks images up, so spinning never calls an AI model.
// Shared by the browser (ab.js) and the server (thumbs.mjs builds the B prompts from shotPrompt).
import { BG_SUBJECT, THREATS, THEMED, BRANDS, ALL_CAST, FACES, faceForHook, TITLE_WORD } from './thumb-rules.js';
import { TYPE_SHORT } from './name-rules.js';
import { inkFor, FACE_RULES, PICTURE_MOODS, TONES, MOOD_STYLE, tonePrompt, wildFor } from './tone-rules.js';

// ---------- The test spins. cast = who is in the B image (themed flavours use the flavour's own costume).
export const AB_SPINS = [
  { flavour: 'Pirates', type: 'Tycoon', hook: 'Loud and stupid', cast: ['Pirates'] },
  { flavour: 'Medieval fantasy', type: 'Boss Fight', hook: 'Brutal but fair', cast: ['Medieval fantasy'] },
  { flavour: 'Haunted house', type: 'Horror Map', hook: 'Tense, then sudden', cast: ['Fishstick'] },
  { flavour: 'Space station', type: 'Simulator', hook: 'Cute on the surface', cast: ['Peely'] },
  { flavour: 'Ninjas', type: 'Box Fight', hook: 'Punishing, and proud of it', cast: ['Ninjas', 'Ninjas'] },
  { flavour: 'Star Wars', type: 'Red vs Blue', hook: 'Grand and serious', cast: ['Stormtrooper', 'The Mandalorian'] },
  { flavour: 'Dinosaurs', type: 'Racing', hook: 'So fast you barely think', cast: ['Dinosaurs'] },
  { flavour: 'Toy box', type: 'Prop Hunt', hook: "Chaotic — nobody's in control", cast: ['Cuddle Team Leader'] },
];
export const spinKey = s => `${s.flavour}|${s.type}|${s.hook}`;

// ---------- Payoff: the moment that sells the game type (beat the monster, a mountain of money, level up...).
// {hero} = the main character, {rival} = the second character, {threat} = the flavour's monster.
export const PAYOFF = {
  // No money anywhere (no coins, notes or currency symbols): wealth is shown as the empire you built and what it makes.
  Tycoon: { pose: 'cash', text: '{hero} standing on top of a huge sprawling empire they have built, factories, machines and conveyor belts pumping out a flood of {product}, glowing upgrade arrows and sparkles all around, arms thrown up in triumph' },
  Simulator: { pose: 'powerup', text: '{hero} powering up: bursting with glowing power-up energy, rising off the ground, upgrade orbs and sparkles streaming around them, a huge glowing upgrade machine behind' },
  'Boss Fight': { pose: 'strike', text: '{hero} leaping in for the final blow against {threat}, which towers over them and is reeling backwards, cracks of light bursting from where the hit lands' },
  'Horde Survival': { text: '{hero} holding the line with their back to a wall as a wave of {threat} charges in from every side' },
  'Horror Map': { text: '{hero} creeping forward with a flashlight, the beam just catching {threat} looming out of the dark right behind them, the hero has not seen it yet' },
  Infection: { text: '{hero} sprinting straight at the camera as infected arms grab at them from behind' },
  'Box Fight': { text: '{hero} and {rival} clashing mid-air in a tight arena of half-built walls and ramps, weapons swinging, building pieces exploding around them' },
  'Red vs Blue': { text: '{hero} on the blue team and {rival} on the red team charging at each other across a battlefield split down the middle into blue and red halves' },
  'Zone Wars': { text: '{hero} jumping across a gap mid-fight as a glowing purple storm wall closes in behind' },
  'Gun Game': { text: '{hero} mid-jump, swapping weapons, a fan of different weapons flying around them' },
  'Capture the Flag': { text: '{hero} sprinting off with the enemy flag over their shoulder while {rival} dives to stop them' },
  'Sports Game': { text: '{hero} striking the ball towards the goal while {rival} dives to block it' },
  Racing: { text: '{hero} drifting a vehicle round a corner at top speed in the lead, sparks and dust flying, rivals just behind' },
  'Parkour Obby': { text: '{hero} mid-leap between two impossible floating platforms over a huge drop' },
  Deathrun: { text: '{hero} sprinting just ahead of a deadly trap snapping shut behind them' },
  'Prop Hunt': { text: '{hero} disguised as one of the everyday objects in the room, peeking out with one eye while a seeker searches right next to them' },
  'Hide and Seek': { text: '{hero} squeezed into a clever hiding spot, peeking out as a seeker walks past' },
  Heist: { text: '{hero} escaping with a huge glowing gem held high as red alarm lights flash and lasers sweep' },
  'Murder Mystery': { text: '{hero} pointing dramatically at a shadowy suspect, magnifying glass raised, the clues pinned up behind' },
  'Escape Room': { text: '{hero} cracking the final lock as the vault door bursts open with light' },
  'Tower Defence': { text: '{hero} on top of a defence tower blasting back a huge charging wave of {threat}' },
  Metroidvania: { text: '{hero} standing at the edge of a vast secret underground world they have just discovered, glowing upgrades hidden in it' },
  'Open World Adventure': { text: '{hero} cresting a hill to reveal a huge open world full of landmarks, treasure glinting in the distance' },
  'Social Hub': { text: '{hero} dancing with friends at a packed party, lights and confetti everywhere' },
};

// ---------- Style: the top islands split into flat illustrated art (tycoons, simulators, collectors) and the
// in-game 3D look (PvP, horror). Picked by game type.
const ILLUSTRATED = ['Tycoon', 'Simulator', 'Prop Hunt', 'Hide and Seek', 'Social Hub', 'Parkour Obby', 'Deathrun', 'Racing', 'Open World Adventure', 'Metroidvania', 'Murder Mystery', 'Escape Room'];
export const styleFor = type => ILLUSTRATED.includes(type) ? 'illustrated' : 'render';
export const STYLE = {
  illustrated: 'Style: bold, flat, hand-painted cartoon illustration in the style of a top YouTube game thumbnail: thick dark outlines, punchy saturated colours (electric blue, purple, yellow, green), a radial burst or lightning background behind the hero, chunky simple shapes, high contrast, everything painted together in one picture.',
  render: 'Style: cinematic stylised 3D render in the Fortnite in-game art style, like a hero screenshot from the game: dramatic lighting, strong colour, sharp detail, depth of field, everything lit together in one scene.',
};

// ---------- On-image text (no puns: the pun is the island's name). A promise or the mode, plus a corner badge.
export const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const BOSS = { 'Medieval fantasy': 'Dragon', Vampires: 'Vampire', Dinosaurs: 'T-Rex', Arctic: 'Yeti', Underwater: 'Kraken', 'Ancient Egypt': 'Mummy', Pirates: 'Ghost Ship', Ninjas: 'Shadow', 'Haunted house': 'Ghost', Kitchen: 'Spaghetti' };
// What each flavour's tycoon empire makes (Tycoon text and image). Nothing that reads as money or an in-game currency.
export const PRODUCT = {
  Vampires: 'Bats', Dinosaurs: 'Dino Eggs', 'Sci-fi future': 'Robots', 'Medieval fantasy': 'Swords', 'Wild West': 'Cowboy Hats',
  Underwater: 'Pearls', 'Space station': 'Rockets', 'After the end': 'Scrap', 'Ancient Egypt': 'Mummies', Pirates: 'Cannonballs',
  Cyberpunk: 'Microchips', 'Haunted house': 'Ghosts', Jungle: 'Bananas', Arctic: 'Snowballs', 'Neon city': 'Hover Cars',
  'Toy box': 'Toys', Kitchen: 'Pizzas', School: 'Gold Stars', Prison: 'Keys', Circus: 'Balloons', Superheroes: 'Capes',
  Ninjas: 'Shuriken', Zombies: 'Brains', 'Fairy tale': 'Magic Beans', 'Star Wars': 'Droids', LEGO: 'Bricks', TMNT: 'Pizzas',
  'Fall Guys': 'Jelly Beans', 'Squid Game': 'Marbles', 'The Walking Dead': 'Supply Crates', 'K-Pop Demon Hunters': 'Lightsticks',
};
const PROMISE = {
  // Not money: a big count of what the flavour's empire produces (no currency, no V-Bucks).
  Tycoon: s => PRODUCT[s.flavour] ? `${(1_000_000 + hash(s.flavour + s.hook) % 8_999_999).toLocaleString('en-US')} ${PRODUCT[s.flavour]}` : `${TITLE_WORD[s.flavour] || s.flavour} Tycoon`,
  Simulator: () => 'LV 1 → LV 999',
  'Boss Fight': s => `${BOSS[s.flavour] || TITLE_WORD[s.flavour] || s.flavour} Boss`,
  'Horror Map': () => 'Survive the Night',
  Infection: () => "Don't Get Infected",
  'Escape Room': () => 'Can You Escape?',
  'Murder Mystery': () => 'Who Did It?',
  Deathrun: () => 'Only 1% Finish',
  'Hide and Seek': () => 'Find Me If You Can',
  'Tower Defence': () => 'Wave 100',
  'Horde Survival': () => 'Wave 99',
  'Parkour Obby': () => '100 Levels',
};
// The number promise on its own (null when the type has none), for tones that keep it (tagline-rules.js).
export const promiseFor = s => s.type !== 'Boss Fight' && PROMISE[s.type] ? PROMISE[s.type](s).toUpperCase() : null;
const BADGE = { 'Boss Fight': 'Boss Event', Tycoon: 'New Update!' };
export function thumbText(s) {
  const main = PROMISE[s.type]?.(s) || `${TITLE_WORD[s.flavour] || s.flavour} ${TYPE_SHORT[s.type] || s.type}`;
  const opts = ['New Update!', 'Update', null, 'New!', null];
  const badge = BADGE[s.type] ?? opts[hash(spinKey(s) + 'b') % opts.length];
  return { main: main.toUpperCase(), badge: badge ? badge.toUpperCase() : null };
}

// ---------- Full library (2026-12-01): one B image per flavour x game type (31 x 24 = 744), shared by all 13 hooks.
// The hook still changes the on-image text and badge per spin; the picture's emotion comes from the game type.
// Legal pass (2026-12-04): Epic outfits and brand characters are never drawn. The cast is all original designs.
// Second pass (2026-12-04): the everyday cast is the brand-toolkit Fortnite outfits plus the kept original regulars;
// themed flavours use the original costumes; LEGO uses the LEGO Fortnite cast; Fall Guys the toolkit beans.
const GENERIC = [...Object.keys(TOOLKIT), ...Object.keys(ORIGINAL_REGULARS)];
const LEGO_CAST = ['LEGO Jonesy', 'LEGO Peely', 'LEGO Fishstick', 'LEGO Cuddle Team Leader', 'LEGO Meowscles', 'LEGO Beef Boss'];
export const TWO = ['Box Fight', 'Red vs Blue', 'Capture the Flag', 'Sports Game'];
const MONSTER_TYPES = ['Horror Map', 'Infection', 'Horde Survival', 'Boss Fight', 'Tower Defence'];
const MONSTER_THEMES = ['Vampires', 'Zombies']; // the monster IS the theme, so the hero is a Fortnite regular
// Who is in the image: the brand's own cast, the flavour's costume, or the Fortnite regulars (picked by a stable hash).
export function castFor(flavour, type) {
  const h = hash(flavour + '|' + type), two = TWO.includes(type);
  // A themed flavour's three costumes take turns; when the monster IS the theme, the hero is a regular.
  const themed = ORIGINAL_THEMED[flavour] && !(MONSTER_TYPES.includes(type) && MONSTER_THEMES.includes(flavour));
  if (OVERLAY_FLAVOURS.includes(flavour)) return []; // official renders are laid on top later
  const pool = themed ? Object.keys(ORIGINAL_THEMED[flavour]) : flavour === 'LEGO' ? LEGO_CAST : flavour === 'Fall Guys' ? Object.keys(FALL_GUYS) : GENERIC;
  const a = pool[h % pool.length];
  if (!two) return [a];
  const b = pool.length > 1 ? pool[(h % pool.length + 1 + (h >>> 4) % (pool.length - 1)) % pool.length] : a;
  return [a, b];
}
export const TYPE_FACE = {
  Tycoon: 'wild', Simulator: 'cheerful', 'Social Hub': 'cheerful', 'Hide and Seek': 'cheerful', 'Prop Hunt': 'wild', 'Open World Adventure': 'cheerful',
  'Horror Map': 'dread', Infection: 'dread', Racing: 'wild', 'Parkour Obby': 'wild', Deathrun: 'wild', 'Gun Game': 'wild',
};
const SETTING_EXTRA = {
  'Sci-fi future': 'a gleaming science-fiction future city with towering white spires, floating platforms, hover-cars and holographic signs',
  'After the end': 'a sunny overgrown wasteland after the end of the world: rusted cars, broken highways and ruined buildings reclaimed by plants',
  School: 'a big cartoon school: lockers, a hallway of classrooms, a chalkboard, a gym and a playground outside',
  Prison: 'a towering island prison fortress: cell blocks, searchlights, guard towers, barbed fences and a yard',
};
// Background-plate subjects carry layer instructions ("keep the right third open", "no minifigures"): drop those sentences.
const LAYER_NOTE = /keep the (right|left|bottom|top)|no (minifigures|characters|people|text|logos)|low in detail/i;
export const settingFor = f => (SAFE_SETTING[f] || OVERLAY_SETTING[f] || BG_SUBJECT[f] || BRANDS[f]?.bgs?.[0]?.subject || SETTING_EXTRA[f] || f)
  .split(/(?<=\.)\s+/).filter(x => !LAYER_NOTE.test(x)).join(' ');
const BRAND_STYLE = {
  LEGO: 'Everything, characters, props and world, is built from LEGO bricks in the LEGO Fortnite style, shiny plastic with studs.',
  'Fall Guys': 'The characters are Fall Guys beans, in the glossy pastel Fall Guys art style.',
  // Star Wars, Squid Game, The Walking Dead, TMNT, K-Pop Demon Hunters: no brand style (2026-12-04).
  'The Walking Dead': 'Spooky and moody: fog, long shadows, cold greens and purples, still all-ages, no gore.',
};
export const LIBRARY = (flavours, types) => flavours.filter(f => !NO_AI_FLAVOURS.includes(f)).flatMap(flavour => types.map(type => ({ kind: 'shot', lib: true, flavour, type, cast: castFor(flavour, type), face: TYPE_FACE[type] || 'determined' })));

// ---------- B prompt
export const ORIGINALITY = 'Every character is an original design for this game: none may look like an existing Fortnite outfit or any character from a film, comic, TV show, book or other game. No logos, no brand emblems.';
// Named Fortnite characters (toolkit, LEGO Fortnite, Fall Guys) match their reference; everyone else stays original.
const originalityFor = l => !l.cast.length || l.cast.every(n => ORIGINAL_CAST_NAMES.has(n)) ? ORIGINALITY
  : 'The named characters must match their reference images exactly. Any other figure in the scene (crowd, enemies, extras) is an original design that does not look like any existing Fortnite outfit or any character from a film, comic, TV show or other game. No logos, no brand emblems.';
const ORIGINAL_CAST_NAMES = new Set([...Object.keys(ORIGINAL_REGULARS), ...Object.values(ORIGINAL_THEMED).flatMap(o => Object.keys(o))]);
// Overlay brands: the picture has no characters; the official renders go on the side away from the title.
const overlayNote = l => { const z = textZoneFor(l), side = z.side === 'left' ? 'RIGHT' : z.side === 'right' ? 'LEFT' : 'LEFT and RIGHT';
  return `NO characters, people or creatures anywhere in the image, except the enemy if there is one, which stays well away from that side (on the other side below the title area, or far in the background). Official character art will be placed over the ${side} side of the frame later, so keep that side's lower two-thirds as open ground (an empty street, stage or floor) with nothing important in it. The scene, props, light and mood tell the story on their own.`; };
const lc = s => s.charAt(0).toLowerCase() + s.slice(1).replace(/\.$/, '');
const descOf = (name, flavour) => ALL_CAST()[name]?.desc || THEMED[name] || BRANDS[flavour]?.cast || name;
export const shotRefs = l => [...new Set(l.cast.map(n => ALL_CAST()[n]?.ref).filter(Boolean))];
export function shotPrompt(l) {
  const face = l.face || faceForHook(l.hook);
  const [hero, rival] = l.cast;
  const pay = (PAYOFF[l.type]?.text || `{hero} in the middle of an exciting ${l.type} game`)
    .replaceAll('{hero}', 'the main character').replaceAll('{rival}', rival ? 'the second character' : 'a rival')
    .replaceAll('{threat}', THREATS[l.flavour] ? lc(THREATS[l.flavour]) : 'a huge monster')
    .replaceAll('{product}', (PRODUCT[l.flavour] || 'what they make').toLowerCase());
  const who = !hero ? [overlayNote(l)] : [`Main character: ${descOf(hero, l.flavour)}`, rival ? `Second character: ${rival === hero ? 'another one of the same kind, in a different colour' : descOf(rival, l.flavour)}` : '']
    .concat([...new Set(l.cast.map(n => ALL_CAST()[n]?.face).filter(Boolean))]).filter(Boolean);
  return [
    `A finished 16:9 thumbnail image for a Fortnite (UEFN) island: a ${l.type} game set in this world: ${lc(settingFor(l.flavour))}.`,
    hero ? `The moment that sells the game: ${pay}.` : `The place where this game happens, ready for the heroes to arrive: show its setting, props and danger so the game type reads at a glance${MONSTER_TYPES.includes(l.type) && THREATS[l.flavour] ? `, with ${lc(THREATS[l.flavour])} looming` : ''}.`,
    ...who,
    // A character whose face is fixed (helmet, mask, burger, bear head) gets the mood through the body only: a
    // human expression on top ("gritted teeth") is what drew extra mouths and eyes.
    !hero ? '' : l.cast.some(n => ALL_CAST()[n]?.face && !ALL_CAST()[n].faceMoves) ? `Emotion, shown through body language: ${FACES[face].body.replace('Body language: ', '')}` : `Emotion: ${FACES[face].prompt.replace('Expression: ', '')}`,
    hero ? FACE_RULES : '',
    originalityFor(l),
    shotRefs(l).length ? 'The reference images show exactly what the characters look like: match their shapes, colours, outfits and proportions closely, in new poses. Do not copy the reference backgrounds.' : '',
    STYLE[styleFor(l.type)],
    BRAND_STYLE[l.flavour] || '',
    'Composition: one cohesive scene, not a collage. The main character is big and close to the camera, on the RIGHT half of the frame, with their head and face in the middle of the image height (never in the top third), mid-action, slight tilted camera, strong depth, the payoff object or threat clearly visible. The UPPER-LEFT area (the left half of the top third) must be open and simple, just sky, wall or soft background with no faces, heads or important objects in it, because a big title will be laid over it later. Keep the bottom-right corner free of faces too.',
    'No text, no letters, no numbers, no logos, no UI, no watermark anywhere in the image. No money of any kind: no coins, no paper money or banknotes, no dollar or currency signs, no V-Bucks. All-ages, no blood.',
  ].filter(Boolean).join('\n\n');
}
export const AB_SHOTS = AB_SPINS.map(s => ({ kind: 'shot', ...s }));

// ---------- Variety test v2 (2026-12-03): so a big library doesn't look the same everywhere, the GAME TYPE picks
// one of six families (look + camera shot + lighting) and the FLAVOUR gives a different location per family.
// Still fully decided by the spin: nothing random, nothing generated at spin time.
export const FAMILY_OF = {
  'Box Fight': 'fight', 'Zone Wars': 'fight', 'Red vs Blue': 'fight', 'Gun Game': 'fight', 'Capture the Flag': 'fight',
  Deathrun: 'speed', 'Parkour Obby': 'speed', Racing: 'speed', 'Sports Game': 'speed',
  'Prop Hunt': 'sneak', 'Hide and Seek': 'sneak', Infection: 'sneak', 'Murder Mystery': 'sneak', 'Horror Map': 'sneak', 'Escape Room': 'sneak', Heist: 'sneak',
  Tycoon: 'build', Simulator: 'build', 'Tower Defence': 'build',
  'Boss Fight': 'battle', 'Horde Survival': 'battle',
  Metroidvania: 'explore', 'Open World Adventure': 'explore', 'Social Hub': 'explore',
};
export const FAMILY = {
  fight: { label: 'Fight', look: 'Style: crisp, punchy stylised 3D render in the Fortnite in-game art style, like a hero screenshot from the game, sharp detail.',
    shot: 'Camera: low angle, close on the clash, the action in a strong diagonal across the frame, speed lines, debris and building pieces flying towards the camera.',
    light: 'Lighting: hard bright midday sun, deep blue sky, saturated team colours (blue against orange-red).' },
  speed: { label: 'Speed', look: 'Style: bold, flat, hand-painted cartoon illustration like a top YouTube game thumbnail: thick dark outlines, chunky simple shapes, very saturated colours, high contrast.',
    shot: 'Camera: ultra-wide fisheye lens, the main character leaping or racing straight towards the camera, the course curving away behind them, strong motion blur at the edges of the frame.',
    light: 'Lighting: bright sunny morning, clear turquoise sky with fluffy white clouds.' },
  sneak: { label: 'Sneak and spook', look: 'Style: moody, cinematic stylised 3D render in the Fortnite art style, soft and atmospheric, still colourful and all-ages.',
    shot: 'Camera: tight close-up, the main character half-hidden behind a doorway, wall or object, peeking round it with wide eyes; what they are hiding from or chasing is in the background, slightly out of focus.',
    light: 'Lighting: a dark night-time scene lit by one strong coloured light (eerie green, purple, or a red alarm glow), deep shadows, a bright rim light on the character\'s face so it pops.' },
  build: { label: 'Build and grow', look: 'Style: glossy, toy-like 3D diorama, like a miniature tilt-shift model of a game world: chunky rounded shapes, bright candy colours, soft plastic shine.',
    shot: 'Camera: raised three-quarter view looking down over the whole sprawling base, everything visible at once like a model; the main character big in the foreground at one side, looking proud.',
    light: 'Lighting: warm golden late-afternoon sun, long soft shadows.' },
  battle: { label: 'Big battle', look: 'Style: epic cinematic stylised 3D render, like a movie poster in the Fortnite art style.',
    shot: 'Camera: extreme low angle from the ground, the main character in the foreground, the giant threat or the horde filling the frame and towering over them; a huge sense of scale.',
    light: 'Lighting: dramatic backlight, a stormy sky with a burst of light behind the threat, everything edged in glowing rim light, embers drifting in the air.' },
  explore: { label: 'Explore and hang out', look: 'Style: rich painted storybook illustration in a friendly cartoon style, soft brush textures, luminous colour, like fantasy adventure concept art.',
    shot: 'Camera: wide establishing shot, the main character seen from behind or three-quarter and smaller in the frame, the vast world opening up in front of them as the star of the image.',
    light: 'Lighting: magical sunset glow, pink and orange sky, soft haze and floating specks of light.' },
};
const SHOT_FOR_TYPE = {
  'Social Hub': 'Camera: a big crowded group shot, the main character at the front of a happy crowd of characters partying together, all facing the camera.',
  'Red vs Blue': 'Camera: low angle, the two teams charging at each other from left and right, meeting in the middle, debris flying towards the camera.',
};
// A location per family for each flavour (test flavours first; others fall back to the flavour's one setting).
export const LOCATIONS = {
  Pirates: {
    fight: 'the deck of a big pirate galleon mid sea battle, cannons, rigging and torn sails, another ship alongside',
    speed: 'a sunny tropical island with palm trees, rope bridges, wooden docks and a turquoise lagoon',
    sneak: 'a dark sea cave full of shipwreck timbers, rock pools, hanging lanterns and dripping stalactites',
    build: 'a busy pirate harbour town of wooden docks, warehouses, cranes, shipyards and moored ships',
    battle: 'the open sea in a raging storm around a pirate ship, huge waves and lightning',
    explore: 'a lush jungle island with waterfalls, ancient stone ruins and a skull-shaped mountain',
  },
  Kitchen: {
    fight: 'a giant kitchen countertop arena among huge pots, pans, cutting boards and stacks of plates',
    speed: 'a course across a giant kitchen: sliding plates, spinning mixers, conveyor belts of food and table-top jumps',
    sneak: 'inside a giant dark pantry and open fridge at night, shelves of jars and boxes, the cold fridge light spilling out',
    build: 'a sprawling giant restaurant food factory of ovens, mixers, pipes and conveyor belts',
    battle: 'a giant stovetop with roaring flaming burners and huge bubbling pots',
    explore: 'a whole world made of food: cake mountains, chocolate rivers, broccoli forests and candy villages',
  },
  LEGO: {
    fight: 'a LEGO brick battle arena of half-built brick walls, ramps and towers',
    speed: 'a LEGO brick obstacle course over sunny brick hills, rivers and floating platforms',
    sneak: 'a dark LEGO brick castle dungeon with flickering torches and secret doors',
    build: 'a sprawling LEGO brick village with farms, workshops, windmills and buildings half built',
    battle: 'LEGO brick mountains above a glowing lava valley',
    explore: 'a vast LEGO Fortnite open world of grassy brick plains, forests, rivers and distant mountains',
  },
};
export const V2_TEST_FLAVOURS = Object.keys(LOCATIONS);

// ---------- Text zones (2026-12-03). Each image is painted with an empty TITLE AREA in a known place, so the text
// never lands on a face. The zone is decided by the spin (family + a stable hash for left/right), stored with the
// image, and the overlay just reads it. Zones sit inside Epic's safe band (not in the top or bottom 15%).
// zone = { band: 'top' | 'low', side: 'left' | 'center' | 'right' }
const TOP_CENTRE = ['explore'];
export function textZoneFor(l) {
  const fam = l.wild ? null : FAMILY_OF[l.type];
  if (l.wild === 'macro' || l.wild === 'minimal') return { band: 'top', side: hash(l.flavour + l.type) % 2 ? 'right' : 'left' };
  if (TOP_CENTRE.includes(fam) && !['Box Fight', 'Social Hub'].includes(l.type)) return { band: 'top', side: 'center' };
  return { band: 'top', side: hash(l.flavour + '|' + l.type) % 2 ? 'right' : 'left' };
}
const SIDE_WORD = { left: 'LEFT', right: 'RIGHT', center: 'CENTRE' };
export function zonePrompt(z) {
  const other = z.side === 'left' ? 'right' : z.side === 'right' ? 'left' : null;
  return [
    `TITLE AREA: a big title will be laid over the ${z.side === 'center' ? 'top centre' : 'upper ' + z.side} of the image later (from about 15% to 45% down, ${z.side === 'center' ? 'the middle half of the width' : 'the ' + z.side + ' 45% of the width'}).`,
    'Keep that area simple and calm: open sky, a plain wall, smoke, fog or soft out-of-focus background only. No faces, heads, characters or important objects in it. That includes the enemy, monster or boss: never put the threat in the title area.',
    other ? `Put the main character, their face and any enemy or boss on the ${other.toUpperCase()} side of the image or low in the frame, away from the title area.` : 'Put the characters and their faces below the title area, in the lower half of the image or at the far left and right edges.',
    'Keep faces out of the top 15% and the bottom 15% of the image, where the game puts its own labels.',
  ].join(' ');
}

// ---------- Wildcard looks (test 2026-12-03): a few images that look nothing like the rest (minimal, limited
// palette, unusual media), so a randomised run has real variety. Each is tested on the game type it suits best.
const ELEMENT = {
  Vampires: 'a huge swirling swarm of bats', Pirates: 'thick rolling sea fog', Kitchen: 'a billowing cloud of steam from a giant pot',
  LEGO: 'an avalanche of tumbling LEGO bricks',
};
export const WILD = {
  minimal: { label: 'Minimal', type: 'Horror Map',
    scene: f => `Extremely minimal: almost the whole frame is one flat, dark, single-colour background with lots of empty space. Out of ${ELEMENT[f] || 'swirling darkness'} only the main character's face emerges, lit from below, eyes wide. Nothing else in the image.`,
    style: 'Style: minimalist graphic poster art: very few shapes, huge negative space, one dark background colour and one bright accent colour.' },
  duotone: { label: 'Two-colour print', type: 'Boss Fight',
    style: l => { const k = inkFor({ ...l, wild: 'duotone' }); return `Style: two-colour screen-print poster: ONLY two ink colours (${k.name}) on ${k.paper} paper, halftone dot shading, bold flat shapes, slight print misregistration. No other colours at all.`; } },
  macro: { label: 'Extreme close-up', type: 'Hide and Seek',
    scene: () => 'An extreme close-up of the main character\'s face, cropped tight so it fills the frame from the eyebrows to the chin: both eyes AND the mouth clearly visible, pulling a big, strong expression that shows exactly how the game feels (wide-eyed terror, a huge manic grin, gritted determination, a stifled scream). Behind them, out of focus but readable, a hint of what they are reacting to.',
    style: 'Style: cinematic stylised 3D render in the Fortnite art style, very shallow depth of field, everything outside the eye soft.' },
  papercut: { label: 'Paper cut-out', type: 'Open World Adventure',
    style: 'Style: layered paper-cut craft diorama: every shape cut from coloured card and stacked in layers with soft shadows between them, visible paper texture, a limited palette of five colours.' },
  ink: { label: 'Comic ink', type: 'Murder Mystery',
    style: 'Style: black and white comic-book ink drawing, heavy black shadows and cross-hatching, with ONE spot colour (bright red) used only on the key clue. Everything else is black and white.' },
  pixel: { label: 'Pixel art', type: 'Parkour Obby',
    style: 'Style: chunky 16-bit retro pixel art like a classic console game, limited palette, big crisp pixels, no smoothing.' },
  // 2026-12-04: one ink on coloured paper (not plain black and white), and stylised face close-ups.
  mono: { label: 'One-ink print', type: 'Horror Map',
    style: l => `Style: a one-colour print: ${inkFor({ ...l, wild: 'mono' }).name}. The whole image uses only that ONE ink on that paper, with halftone dots and solid areas for shading, bold graphic shapes, like a screen-printed gig poster. Rich and high contrast: big areas of solid ink, the darkest shadows are solid ink, the paper colour stays strong and saturated. Never washed out, faded or pastel. No other colours at all.` },
  portrait: { label: 'Face close-up', type: 'Boss Fight',
    scene: () => "A tight close-up portrait of the main character: their head and shoulders fill one side of the frame (about 60% of the width), facing the camera or in three-quarter view, so their face is huge and instantly recognisable. The game shows only as a small, simple hint behind them.",
    style: l => PORTRAIT_LOOK[l.mood] || PORTRAIT_LOOK.wild },
  neon: { label: 'Neon line', type: 'Racing',
    style: 'Style: a synthwave neon world: the background and scenery are drawn only as bright glowing neon outlines (hot pink, cyan, purple) on pure black, with no filled surfaces. The characters are NOT outlines: they are solid, fully rendered stylised 3D in the Fortnite art style, lit by the pink and cyan neon glow.' },
  // Film-poster looks (2026-12-04, after feedback): borrowed from how film posters sell a feeling at a glance.
  blockbuster: { label: 'Blockbuster poster', type: 'Boss Fight',
    scene: () => 'A painted blockbuster adventure-film poster montage: the main character\'s face and shoulders huge on one side, and below and around them smaller moments from the game (the villain looming, a chase, a big burst of light) arranged in one flowing composition.',
    style: 'Style: painted 1980s adventure movie poster: airbrushed painterly detail, warm sunset orange against deep teal, dramatic rim light, a sense of an epic story.' },
  silhouette: { label: 'Silhouette poster', type: 'Box Fight',
    scene: () => 'A graphic film poster: the main character as one bold, solid silhouette in a strong pose, and inside the silhouette the whole world and action of the game is shown (a double exposure). Around it a plain background of one strong colour.',
    style: 'Style: modern minimalist film poster: one silhouette, a double exposure inside it, a plain single-colour background, crisp and elegant.' },
  looming: { label: 'Looming threat poster', type: 'Horror Map',
    scene: () => 'A classic monster-movie poster: the main character small near the bottom of the frame, unaware or bracing, while the threat looms enormous behind or beneath them and fills most of the image, so the scale says everything.',
    style: 'Style: cinematic painted monster-movie poster: deep shadows, one strong light, rich dark colours, all-ages scary, no gore.' },
  // Ten more film-poster looks (2026-12-04), to pick from.
  ensemble: { label: 'Crew line-up poster', type: 'Heist',
    scene: () => 'An action-film crew poster: the main character striding towards the camera at the front of a V-shaped line-up of their crew, all in slow motion, with a huge burst of light and flying debris behind them.',
    style: 'Style: glossy action-blockbuster poster: teal and orange grade, hard rim light, sharp stylised 3D in the Fortnite art style.' },
  splitface: { label: 'Split face poster', type: 'Infection',
    scene: () => 'A thriller poster: the main character’s face fills the frame, split cleanly down the middle: one half normal, the other half turned by the game (infected, haunted, villainous), with a different colour and light on each half.',
    style: 'Style: bold psychological-thriller poster: two contrasting colour grades meeting in one sharp line, dramatic lighting, stylised 3D in the Fortnite art style.' },
  noir: { label: 'Neon noir poster', type: 'Murder Mystery',
    scene: () => 'A neo-noir detective poster: rain-slick street at night, the main character in a long coat under a streetlight, a shadowy suspect silhouetted in a doorway behind, light through blinds striping the walls.',
    style: 'Style: neo-noir film poster: deep blue shadows and hot red neon, wet reflections, heavy contrast, moody and cinematic, all-ages.' },
  bmovie: { label: 'B-movie poster', type: 'Horde Survival',
    scene: () => 'A 1950s B-movie poster: a gigantic monster from the game grabbing at a tiny town, the main character in the foreground pulling a huge over-the-top shocked face, searchlights and little fleeing figures.',
    style: 'Style: lurid painted 1950s B-movie poster: saturated reds, yellows and greens, visible brush strokes, worn printed-paper texture, deliberately over the top and fun.' },
  family: { label: 'Animated film poster', type: 'Social Hub',
    scene: () => 'A family animated-film poster: the main character in the middle of a big happy group of characters, all with huge expressive faces, posed together and bursting out towards the camera, a bright sky behind.',
    style: 'Style: glossy 3D animated family-movie poster: bright saturated colours, soft clean light, big readable shapes, warm and funny.' },
  showdown: { label: 'Showdown poster', type: 'Box Fight',
    scene: () => 'A wide showdown poster: two rivals facing each other from the far left and far right, small against a vast landscape, a huge low sun or moon between them, long shadows reaching towards each other.',
    style: 'Style: epic widescreen western-showdown poster: a big sky gradient from deep orange to dark purple, strong silhouettes, dust in the air, cinematic.' },
  disaster: { label: 'Disaster movie poster', type: 'Deathrun',
    scene: () => 'A disaster-movie poster: the main character sprinting straight at the camera while an enormous catastrophe from the game’s world fills the whole background behind them (a giant wave, an avalanche, a collapsing tower, a meteor shower).',
    style: 'Style: blockbuster disaster-movie poster: huge scale, dramatic stormy light, flying debris, stylised 3D in the Fortnite art style.' },
  anime: { label: 'Anime key art', type: 'Open World Adventure',
    scene: () => 'An anime film key visual: the main character small on a hilltop or rooftop, looking up at a breathtaking sky full of towering clouds, with the game’s world stretching away below.',
    style: 'Style: painted anime film key art: luminous hand-painted skies, crisp clean line work on the character, soft summer light, wistful and beautiful.' },
  shattered: { label: 'Shattered glass poster', type: 'Escape Room',
    scene: () => 'A thriller poster made of shattered glass: the image is broken into big sharp shards flying apart, each shard showing a different moment from the game, with the main character’s face in the largest shard.',
    style: 'Style: sleek thriller poster: cool steel blues with one hot accent colour, crisp reflections on the glass edges, dramatic and clean.' },
  sports: { label: 'Underdog sports poster', type: 'Sports Game',
    scene: () => 'An underdog sports-film poster: the main character seen from a low angle, backlit by blazing stadium floodlights, mid-moment of the big play, the crowd a blur of lights behind.',
    style: 'Style: inspirational sports-drama poster: blazing lens flares, haze, warm gold against deep blue, gritty and triumphant, stylised 3D in the Fortnite art style.' },
  retro: { label: 'Vintage travel poster', type: 'Open World Adventure',
    style: 'Style: a vintage 1950s travel poster: flat screen-printed shapes, a limited sunny palette of five colours, bold simple geometry, soft grain, an inviting view that makes you want to go there.' },
};
export const WILD_TEST_FLAVOURS = ['Vampires', 'Pirates', 'Kitchen', 'LEGO'];
export const WILD_TEST = () => WILD_TEST_FLAVOURS.flatMap(flavour => Object.entries(WILD).map(([wild, w]) => ({ kind: 'shot', v: 3, wild, flavour, type: w.type, cast: castFor(flavour, w.type), face: TYPE_FACE[w.type] || 'determined' })));
export function shotPromptWild(l) {
  const w = WILD[l.wild];
  const base = shotPrompt({ ...l, v: undefined }).split('\n\n');
  const place = LOCATIONS[l.flavour]?.[FAMILY_OF[l.type]] || lc(settingFor(l.flavour));
  return [
    w.scene ? `A finished 16:9 thumbnail image for a Fortnite (UEFN) ${l.type} island with a ${l.flavour.toLowerCase()} theme.` : `A finished 16:9 thumbnail image for a Fortnite (UEFN) island: a ${l.type} game set in ${place}.`,
    w.scene ? `The image: ${w.scene(l.flavour)}` : base[1],
    ...base.slice(2).filter(p => !p.startsWith('Style:') && !p.startsWith('Composition:') && !p.startsWith('No text')),
    w.style,
    'Composition: one bold, simple image that reads instantly at a small size.', zonePrompt(textZoneFor(l)),
    base[base.length - 1],
  ].filter(Boolean).join('\n\n');
}
export const V2_TEST = types => V2_TEST_FLAVOURS.flatMap(flavour => types.map(type => ({ kind: 'shot', v: 2, flavour, type, cast: castFor(flavour, type), face: TYPE_FACE[type] || 'determined' })));
export function shotPromptV2(l) {
  const fam = FAMILY[FAMILY_OF[l.type] || 'fight'];
  const base = shotPrompt({ ...l, v: undefined }).split('\n\n');
  const place = LOCATIONS[l.flavour]?.[FAMILY_OF[l.type]] || lc(settingFor(l.flavour));
  return [
    `A finished 16:9 thumbnail image for a Fortnite (UEFN) island: a ${l.type} game set in ${place}.`,
    ...base.slice(1).filter(p => !p.startsWith('Style:') && !p.startsWith('Composition:') && !p.startsWith('No text')),
    fam.look, SHOT_FOR_TYPE[l.type] || fam.shot, fam.light,
    'Composition: one cohesive scene, not a collage.', zonePrompt(textZoneFor(l)),
    base[base.length - 1],
  ].filter(Boolean).join('\n\n');
}

// ---------- Tone test v4 (2026-12-03): the tone reaches the picture (tone-rules.js). One image per flavour x game type x
// PICTURE MOOD (5 moods cover the 13 tones). The tone brief goes first; the game type's scene comes from the island's
// own "what you do" text for the mood's lead tone (already written in that tone), not from the old action payoff.
// About 1 in 6 becomes a wildcard look that suits the tone, chosen by the spin, so variety costs no extra images.
// The close-up's treatment follows the mood, so a close-up never breaks the tone.
const PORTRAIT_LOOK = {
  calm: 'Style: soft painterly stylised portrait, warm pastel colours, gentle rim light, a plain soft-focus warm background like a storybook cover.',
  wild: 'Style: bold pop-art cartoon portrait: thick black outlines, flat saturated colours, a background of bright radiating comic-book burst lines and halftone dots.',
  serious: 'Style: dramatic cinematic poster portrait: hard rim light from behind, deep shadows across half the face, a dark smoky background, restrained deep colours.',
  dread: 'Style: a dark portrait lit only from below by one small light, everything else falling into black, cold muted colours, film grain.',
  straight: 'Style: deadpan comedy-poster portrait: the face completely straight and unimpressed, while absurd chaos explodes all around their head (flying objects, confetti, foam, wacky mayhem), bright saturated colours, crisp even light.',
};
export const MOOD_FACE = { calm: 'cheerful', wild: 'wild', serious: 'determined', dread: 'dread', straight: 'deadpan' };
export const V4_TEST_SPINS = [
  { flavour: 'Kitchen', type: 'Horde Survival' }, { flavour: 'Kitchen', type: 'Boss Fight' }, { flavour: 'LEGO', type: 'Escape Room' },
];
const v4 = (flavour, type, mood, wild) => ({ kind: 'shot', v: 4, flavour, type, mood, hook: PICTURE_MOODS[mood].tones[0], cast: castFor(flavour, type), face: MOOD_FACE[mood], wild: wild || undefined });
// The 15 normal images (wildcards as the library would pick them), plus one wildcard per mood on Kitchen Horde
// Survival so every wildcard look that suits a tone can be judged (20 images in all).
export const V4_TEST = () => [
  ...V4_TEST_SPINS.flatMap(({ flavour, type }) => Object.keys(PICTURE_MOODS).map(mood => v4(flavour, type, mood, wildFor(flavour, type, mood)))),
  ...Object.keys(PICTURE_MOODS).map(mood => v4('Kitchen', 'Horde Survival', mood, TONES[PICTURE_MOODS[mood].tones[0]].wild[0])),
];
// Extra test (2026-12-04): coloured ink sets, one-ink prints, face close-ups and a second eye close-up.
export const V4_EXTRA = () => [
  ['Kitchen', 'Boss Fight', 'serious', 'duotone', 1], ['LEGO', 'Escape Room', 'serious', 'duotone', 2],
  ['Kitchen', 'Boss Fight', 'dread', 'mono', 0], ['LEGO', 'Escape Room', 'dread', 'mono', 1], ['LEGO', 'Escape Room', 'straight', 'mono', 2],
  ['Kitchen', 'Boss Fight', 'wild', 'portrait'], ['Kitchen', 'Boss Fight', 'serious', 'portrait'], ['LEGO', 'Escape Room', 'calm', 'portrait'],
  ['LEGO', 'Escape Room', 'straight', 'portrait'], ['Kitchen', 'Horde Survival', 'dread', 'portrait'], ['Kitchen', 'Horde Survival', 'wild', 'portrait'],
  ['Kitchen', 'Boss Fight', 'straight', 'mono', 3], ['LEGO', 'Escape Room', 'dread', 'macro'], ['Kitchen', 'Horde Survival', 'straight', 'mono', 4], ['Kitchen', 'Boss Fight', 'serious', 'mono', 2],
].map(([f, t, m, w, ink]) => ({ ...v4(f, t, m, w), ...(ink != null ? { ink } : {}), extra: true }));
// Batch 2 (2026-12-04): the same coloured prints and stylised close-ups across other flavours, so they can be judged
// beyond Kitchen and LEGO. Every one-ink and two-ink set is used once; a face close-up in every mood; four more eyes.
export const V4_EXTRA2 = () => [
  ['Vampires', 'Horror Map', 'dread', 'mono', 1], ['Pirates', 'Boss Fight', 'serious', 'mono', 0], ['Ancient Egypt', 'Murder Mystery', 'straight', 'mono', 3],
  ['Zombies', 'Horde Survival', 'dread', 'mono', 4], ['Wild West', 'Gun Game', 'serious', 'mono', 2],
  ['Ninjas', 'Box Fight', 'serious', 'duotone', 0], ['Dinosaurs', 'Boss Fight', 'serious', 'duotone', 2], ['Superheroes', 'Boss Fight', 'serious', 'duotone', 4],
  ['Cyberpunk', 'Heist', 'serious', 'duotone', 1],
  ['Vampires', 'Boss Fight', 'serious', 'portrait'], ['Pirates', 'Tycoon', 'wild', 'portrait'], ['Dinosaurs', 'Racing', 'wild', 'portrait'],
  ['Fairy tale', 'Social Hub', 'calm', 'portrait'], ['Haunted house', 'Horror Map', 'dread', 'portrait'], ['Prison', 'Escape Room', 'straight', 'portrait'],
  ['Ninjas', 'Hide and Seek', 'calm', 'portrait'],
  ['Haunted house', 'Hide and Seek', 'dread', 'macro'], ['Underwater', 'Horror Map', 'dread', 'macro'], ['Jungle', 'Prop Hunt', 'wild', 'macro'],
  ['Space station', 'Infection', 'dread', 'macro'],
].map(([f, t, m, w, ink]) => ({ ...v4(f, t, m, w), ...(ink != null ? { ink } : {}), extra: 2 }));
// Style sampler (2026-12-04): a bigger sample so the moods and looks can be told apart.
//   Mood grid: six flavours, each in all five moods, always the normal look (no wildcard), so only the mood changes.
//   Looks: two more flavours for every wildcard look that batch 2 did not cover, each in a mood that suits it.
export const SAMPLE_MOOD_SPINS = [
  { flavour: 'Pirates', type: 'Tycoon' }, { flavour: 'Vampires', type: 'Boss Fight' }, { flavour: 'Dinosaurs', type: 'Racing' },
  { flavour: 'Space station', type: 'Escape Room' }, { flavour: 'Toy box', type: 'Prop Hunt' }, { flavour: 'Wild West', type: 'Horde Survival' },
];
// Cast test (2026-12-04, second pass): one picture for each way a character now gets into a picture.
export const CAST_TEST = () => [
  ['Neon city', 'Racing', 'wild'], ['Kitchen', 'Box Fight', 'wild'], ['Pirates', 'Heist', 'serious'], ['Vampires', 'Horror Map', 'dread'],
  ['Star Wars', 'Red vs Blue', 'serious'], ['Squid Game', 'Deathrun', 'dread'], ['The Walking Dead', 'Horde Survival', 'dread'],
  ['LEGO', 'Parkour Obby', 'wild'], ['Fall Guys', 'Sports Game', 'wild'], ['TMNT', 'Boss Fight', 'wild'], ['K-Pop Demon Hunters', 'Social Hub', 'calm'],
].map(([f, t, m]) => ({ ...v4(f, t, m), sample: 'cast' }));
export const SAMPLE = () => [
  ...SAMPLE_MOOD_SPINS.flatMap(({ flavour, type }) => Object.keys(PICTURE_MOODS).map(mood => ({ ...v4(flavour, type, mood, null), sample: 'mood' }))),
  ...[
    ['Jungle', 'Open World Adventure', 'calm', 'papercut'], ['Underwater', 'Social Hub', 'calm', 'papercut'],
    ['Toy box', 'Social Hub', 'calm', 'clay'], ['Circus', 'Simulator', 'wild', 'clay'],
    ['Arctic', 'Parkour Obby', 'wild', 'pixel'], ['Medieval fantasy', 'Deathrun', 'wild', 'pixel'],
    ['Cyberpunk', 'Racing', 'wild', 'neon'], ['Space station', 'Racing', 'wild', 'neon'],
    ['School', 'Murder Mystery', 'straight', 'ink'], ['Wild West', 'Box Fight', 'serious', 'ink'],
    ['Arctic', 'Horror Map', 'dread', 'minimal'], ['Medieval fantasy', 'Boss Fight', 'serious', 'minimal'],
  ].map(([f, t, m, w]) => ({ ...v4(f, t, m, w), sample: 'look' })),
  ...[
    ['Pirates', 'Boss Fight', 'serious', 'blockbuster'], ['Ancient Egypt', 'Open World Adventure', 'serious', 'blockbuster'], ['Space station', 'Horde Survival', 'serious', 'blockbuster'],
    ['Ninjas', 'Box Fight', 'serious', 'silhouette'], ['Wild West', 'Gun Game', 'serious', 'silhouette'], ['Medieval fantasy', 'Open World Adventure', 'serious', 'silhouette'],
    ['Underwater', 'Horror Map', 'dread', 'looming'], ['Dinosaurs', 'Hide and Seek', 'dread', 'looming'], ['Arctic', 'Boss Fight', 'serious', 'looming'],
    ['Jungle', 'Open World Adventure', 'calm', 'retro'], ['Space station', 'Social Hub', 'calm', 'retro'], ['Pirates', 'Social Hub', 'calm', 'retro'],
  ].map(([f, t, m, w]) => ({ ...v4(f, t, m, w), sample: 'poster' })),
  ...[
    ['Cyberpunk', 'Heist', 'serious', 'ensemble'], ['Medieval fantasy', 'Heist', 'serious', 'ensemble'], ['Neon city', 'Heist', 'serious', 'ensemble'],
    ['Vampires', 'Infection', 'serious', 'splitface'], ['Zombies', 'Infection', 'serious', 'splitface'], ['Haunted house', 'Murder Mystery', 'serious', 'splitface'],
    ['Neon city', 'Murder Mystery', 'serious', 'noir'], ['Cyberpunk', 'Murder Mystery', 'serious', 'noir'], ['Space station', 'Murder Mystery', 'serious', 'noir'],
    ['Dinosaurs', 'Horde Survival', 'wild', 'bmovie'], ['Underwater', 'Boss Fight', 'wild', 'bmovie'], ['Sci-fi future', 'Horde Survival', 'wild', 'bmovie'],
    ['Kitchen', 'Social Hub', 'calm', 'family'], ['Circus', 'Social Hub', 'wild', 'family'], ['Fairy tale', 'Open World Adventure', 'calm', 'family'],
    ['Wild West', 'Red vs Blue', 'serious', 'showdown'], ['Ninjas', 'Zone Wars', 'serious', 'showdown'], ['Medieval fantasy', 'Box Fight', 'serious', 'showdown'],
    ['After the end', 'Deathrun', 'serious', 'disaster'], ['Arctic', 'Deathrun', 'serious', 'disaster'], ['Jungle', 'Racing', 'wild', 'disaster'],
    ['Fairy tale', 'Metroidvania', 'serious', 'anime'], ['Sci-fi future', 'Open World Adventure', 'calm', 'anime'], ['Ninjas', 'Open World Adventure', 'serious', 'anime'],
    ['Haunted house', 'Escape Room', 'serious', 'shattered'], ['Prison', 'Escape Room', 'serious', 'shattered'], ['Space station', 'Metroidvania', 'serious', 'shattered'],
    ['School', 'Sports Game', 'serious', 'sports'], ['Superheroes', 'Sports Game', 'serious', 'sports'], ['Dinosaurs', 'Sports Game', 'serious', 'sports'],
  ].map(([f, t, m, w]) => ({ ...v4(f, t, m, w), sample: 'poster2' })),
];
export function shotPromptV4(l) {
  const base = shotPrompt({ ...l, v: undefined }).split('\n\n');
  // The game type's location for loud and serious moods; a calm or straight-faced picture uses the flavour's plain
  // setting (Kitchen's "battle" location is a flaming stovetop), and dread uses the dark "sneak" location.
  const locFam = l.mood === 'dread' ? 'sneak' : ['wild', 'serious'].includes(l.mood) && FAMILY_OF[l.type] !== 'sneak' ? FAMILY_OF[l.type] : null;
  const place = (locFam && LOCATIONS[l.flavour]?.[locFam]) || lc(settingFor(l.flavour));
  const w = l.wild ? WILD[l.wild] : null;
  const keep = base.slice(2).filter(p => !p.startsWith('Style:') && !p.startsWith('Composition:') && !p.startsWith('No text'));
  return [
    tonePrompt(l.mood),
    `A finished 16:9 thumbnail image for a Fortnite (UEFN) island: a ${l.type} game set in ${place}.`,
    !l.cast.length ? base[1] : l.what ? `What the player does (show this, in the tone above): ${l.what}` : base[1],
    // Test 1 (calm and straight-faced Boss Fights showed no boss): the game type must still read at a glance,
    // and the flavour's own monster is named, drawn in the tone (a cosy boss is big but harmless-looking).
    `It must be obvious at a glance that this is a ${l.type} game.`,
    MONSTER_TYPES.includes(l.type) && THREATS[l.flavour] ? `The enemy is ${lc(THREATS[l.flavour])}, drawn to fit the TONE above.` : '',
    ...keep,
    w ? (typeof w.style === 'function' ? w.style(l) : w.style) : MOOD_STYLE[l.mood],
    !l.cast.length ? 'Whatever the style above, draw the place as a stylised 3D game environment, lit so that glossy 3D character renders will sit naturally on top of it.' : '',
    w ? 'Composition: one bold, simple image that reads instantly at a small size.' : 'Composition: one cohesive scene, not a collage. Camera and lighting follow the TONE above.',
    w?.scene ? `The image: ${w.scene(l.flavour)}${l.wild === 'macro' ? ' The character must be recognisable at once.' : ''}` : '',
    'No signs, labels, posters or speech bubbles with writing on them.',
    zonePrompt(textZoneFor(l)),
    base[base.length - 1],
  ].filter(Boolean).join('\n\n');
}
