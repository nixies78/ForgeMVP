import { TOOLKIT_CAST, SAFE_THREAT } from './cast-toolkit.js';
import { ORIGINAL_CAST, refPrompt } from './cast-originals.js';
// Shared rules for the thumbnail composer (imported by the browser and by thumbs.mjs).
// How a spin (flavour/brand × game type × hook) turns into layers:
//   background ← flavour/brand · props ← game type · character pose ← game type · face ← hook · who ← flavour/brand

// ---------- Poses (from game type). Themed and brand casts may only have one pose per GROUP.
export const POSES = {
  battle:    { label: 'Battle',      group: 'action',  prompt: 'Battle-ready pose: leaning forward, fists raised or holding the character’s own signature weapon ready (no guns unless the character always carries one), never pointed at the viewer.' },
  move:      { label: 'On the move', group: 'action',  prompt: 'Mid-action pose: sprinting or leaping forward, hair and clothes blown back, dynamic angle.' },
  sneak:     { label: 'Sneaking',    group: 'stealth', prompt: 'Sneaking pose: crouched low, peeking sideways, one finger to the lips.' },
  flee:      { label: 'Fleeing',     group: 'stealth', prompt: 'Fleeing pose: backing away, glancing over the shoulder, holding a flashlight.' },
  detective: { label: 'Detective',   group: 'brains',  prompt: 'Detective pose: holding a magnifying glass up to one eye, the other hand on the chin.' },
  explore:   { label: 'Explorer',    group: 'brains',  prompt: 'Explorer pose: shading the eyes with one hand, looking into the distance, a map in the other hand.' },
  cash:      { label: 'Cashing in',  group: 'chill',   prompt: 'Celebrating pose: both arms up, holding fans of plain green paper money and plain gold coins. No symbols, letters, logos or V-Bucks on the money or coins.' },
  hangout:   { label: 'Hanging out', group: 'chill',   prompt: 'Relaxed pose: waving at the camera mid dance move.' },
  sport:     { label: 'Sports',      group: 'action',  prompt: 'Sports pose: wearing a {kit} team sports kit (jersey with a big number, shorts, socks and boots) as their own version of it, mid-kick or dribbling a football, the ball clearly visible, dynamic and athletic.' },
  drive:     { label: 'Driving',     group: 'action',  prompt: 'Racing pose: seated in {vehicle}, gripping the controls and leaning hard into a turn, speed lines behind. Show the whole vehicle, facing slightly left.' },
  lookback:  { label: 'Looking back', group: 'stealth', prompt: 'Turning away to flee, looking back over the shoulder at something huge behind them, one arm raised as if to shield themselves.' },
  // Payoff poses (A/B test, 2026-12-01): the moment that sells the game type.
  strike:    { label: 'Striking',    group: 'action',  prompt: 'Victory strike pose: leaping forward and up at something huge in front of them, their own signature weapon swung high overhead for the final blow, cape or clothes flying, triumphant and fearless.' },
  powerup:   { label: 'Powering up', group: 'chill',   prompt: 'Levelling-up pose: fists clenched at the sides, rising slightly off the ground in a burst of glowing energy, sparkles and light streaming up around them, thrilled.' },
  // Tone poses (2026-12-01): used by the serious / horror treatments in moods.js toneFor, never picked from the game type.
  heroic:    { label: 'Heroic',      group: 'tone', prompt: 'Heroic pose: standing tall and still, seen from a low camera angle, body turned three-quarters, gazing past the camera into the distance, coat or cape lifting in the wind, one hand resting on their own signature weapon or tool held low and calm, never pointed at the viewer.' },
  silhouette:{ label: 'Silhouette',  group: 'tone', noFace: true, prompt: 'Seen from BEHIND: the back of the character faces the camera and they look away into the distance, standing still and alert, one hand holding a small flashlight low at their side. The face is not visible at all.' },
};
// Game type → pose. "versus" types show two Battle characters facing each other.
export const TYPE_POSE = {
  'Box Fight': 'battle', 'Red vs Blue': 'battle', 'Capture the Flag': 'battle', 'Sports Game': 'sport',
  'Zone Wars': 'battle', 'Gun Game': 'battle', 'Boss Fight': 'lookback', 'Horde Survival': 'lookback', 'Tower Defence': 'battle',
  'Deathrun': 'move', 'Parkour Obby': 'move', 'Racing': 'drive',
  'Prop Hunt': 'sneak', 'Hide and Seek': 'sneak', 'Heist': 'sneak',
  'Horror Map': 'flee', 'Infection': 'flee',
  'Murder Mystery': 'detective', 'Escape Room': 'detective',
  'Tycoon': 'cash', 'Simulator': 'cash',
  'Metroidvania': 'explore', 'Open World Adventure': 'explore',
  'Social Hub': 'hangout',
};
export const VERSUS_TYPES = ['Box Fight', 'Red vs Blue', 'Capture the Flag', 'Sports Game'];
// Co-op ("Together against the game") types show two characters side by side.
export const DUO_TYPES = ['Escape Room', 'Horror Map', 'Tower Defence', 'Horde Survival', 'Boss Fight', 'Heist'];
export const layoutModeFor = type => VERSUS_TYPES.includes(type) ? 'versus' : DUO_TYPES.includes(type) ? 'duo' : 'solo';

// ---------- Faces (from hook)
export const FACES = {
  deadpan:    { label: 'Deadpan',    hooks: ['Dry and deadpan', 'Weird, played straight'], prompt: 'Expression: completely deadpan and unimpressed, one eyebrow raised, flat mouth, half-lidded eyes.', body: 'Body language: slouched, arms folded or one hand on the hip, head tilted, totally unimpressed.' },
  wild:       { label: 'Wild',       hooks: ['Loud and stupid', "Chaotic — nobody's in control", 'So fast you barely think'], prompt: 'Expression: screaming with excitement, mouth wide open, eyes huge, totally over the top.', body: 'Body language: arms flung wide, jumping or leaning hard towards the camera, totally over the top.' },
  determined: { label: 'Determined', hooks: ['Punishing, and proud of it', 'Brutal but fair', 'Grand and serious'], prompt: 'Expression: intense and determined, narrowed eyes, gritted teeth.', body: 'Body language: shoulders squared, fists clenched, leaning forward, ready to go.' },
  cheerful:   { label: 'Cheerful',   hooks: ["Gentle — you can't really lose", 'Cosy and unhurried', 'Cute on the surface'], prompt: 'Expression: big warm happy smile, bright eyes, relaxed and friendly.', body: 'Body language: bouncy and open, waving or giving a thumbs-up, relaxed and friendly.' },
  dread:      { label: 'Dread',      hooks: ['Tense, then sudden', 'Slow and creeping'], prompt: 'Expression: frozen with dread, eyes wide, mouth slightly open, eyebrows up, sweating.', body: 'Body language: shrinking back, knees bent, hands raised defensively, trembling.' },
};
export const faceForHook = hook => Object.keys(FACES).find(k => FACES[k].hooks.includes(hook)) || 'determined';
export const HOOKS = Object.values(FACES).flatMap(f => f.hooks);

// ---------- Who (from flavour / brand)
// desc: what they look like. face: what may move on the face (omit = a normal expressive face).
// ref: an official render in data/cast-refs/, sent to models that accept reference images.
export const GENERIC_CAST = {
  Jonesy: { desc: 'Jonesy, the classic Fortnite default soldier: short brown hair, light stubble, a green-grey tactical outfit.' },
  Peely: { ref: 'peely.png',
    desc: 'Peely from Fortnite: a tall, slim, smooth yellow banana that is the whole character. The top of the peel is split open into two or three floppy flaps around a short brown stem tip. Thin yellow banana-skin arms and hands, no clothes, no shorts.',
    face: 'His face is ONLY two solid glossy dark-brown oval eyes with no pupils, no whites and no eyebrows, and one tiny simple mouth. No nose, no teeth, no cheeks, no human features. The eyes never change shape; only the tiny mouth may change a little.' },
  Fishstick: { desc: 'Fishstick, the Fortnite fish man: a smooth orange fish head with a pale yellow-white lower lip and chin, on a tall, thin orange fish-skinned body with long thin arms and bare webbed-looking feet. A tan knit cap with a small knot on top, a sleeveless teal-green jumpsuit with buttons that ends in baggy knee-length shorts, a brown belt with a pouch.',
    face: 'His face is ONLY two big round white eyes with small black pupils, set high on the sides of the fish head, and one big pale fish mouth with thick lips. Exactly two eyes. No eyebrows, no nose, no human teeth. The eyes stay round; show the mood mostly through body language and a little through the mouth.' },
  'Cuddle Team Leader': { ref: 'cuddle-team-leader.png',
    desc: 'Cuddle Team Leader from Fortnite: a full-body pink fluffy teddy-bear costume. The head IS the bear head, a pink furry mascot head with two big round white cartoon eyes with small black pupils, a small dark nose and a stitched smile, and round pink ears. A white belly patch with a black broken-heart symbol, black straps and belts around the chest, waist and thighs, pink furry arms and legs.',
    face: 'There is NO human face anywhere: never show a person inside the costume, never a hood with a face under it. The bear head may only tilt; its eyes and stitched mouth do not change.' },
  Meowscles: { ref: 'meowscles.png',
    desc: 'Meowscles from Fortnite: a calico cat head (white muzzle with orange and dark navy patches, pointed ears) on a huge, shirtless, hairless, extremely muscular human body with pale skin. A brown leather shoulder holster strap across the chest, dark navy jeans with a brown belt, and a calico cat tail.',
    face: 'Keep a calm, smug cat face with small eyes and a small closed cat mouth. Emotion may show a little through the eyes and ears, but no wide-open screaming mouth, no human teeth and no cartoon googly eyes.' },
  'Beef Boss': { ref: 'beef-boss.png',
    desc: 'Beef Boss from Fortnite: the whole head is a cheeseburger. A sesame bun top with a green olive on a cocktail stick, two big round white googly eyes sitting on top of the bun, and a long red tongue hanging out between the bun and the patty, lettuce and cheese. Body: a purple-blue long-sleeved shirt and orange-tan dungarees with a patch, a belt pouch.',
    face: 'There is no other face: no teeth, no eyebrows, no nose and no angry burger mouth. The tongue always hangs out; only the googly eyes may look in different directions.' },
  // From the first test run:
  Explorer: { desc: 'A Fortnite-style explorer in a casual outfit.' },
  Commander: { desc: 'A Fortnite-style space commander in sleek armour.' },
  Racer: { desc: 'A Fortnite-style racer with goggles and a racing jacket.' },
  // Serious cast (Grand and serious hook): Fortnite-style but not comedy characters.
  Ranger: { serious: true, desc: 'A Fortnite-style hooded ranger: a long dark-green hooded cloak over leather armour, a quiver on the back, a bow in one hand, a weathered calm face under the hood.' },
  Veteran: { serious: true, desc: 'A Fortnite-style battle-worn veteran soldier: scratched dark armour plates over a combat jacket, a scar across one eyebrow, short grey-streaked hair.' },
  Warden: { serious: true, desc: 'A Fortnite-style armoured warden: heavy dark steel armour with gold trim, a long torn crimson cape, a greatsword held point-down, a stern face.' },
};
export const SERIOUS_LOOK = 'One Fortnite-style character, stylised 3D render in the Fortnite art style, but played completely straight: a calm, stoic, serious expression, no cartoon exaggeration, no smile, mouth closed. Cinematic and moody, dramatic low-angle hero shot, strong warm rim light from behind, restrained deep colours. Waist-up to knees-up. Only the character, nothing behind it, no text.';
export const SILHOUETTE_LOOK = 'Stylised 3D render in the Fortnite art style, lit almost entirely from behind: the character is mostly a dark shape in shadow with only a thin bright rim of light along the outline of the head, shoulders and arms. Full body from behind, standing on nothing. Only the character, nothing behind it, no text.';
export const castEntry = l => l.kind !== 'char' ? null : l.group === 'generic' ? GENERIC_CAST[l.cast] || null : BRANDS?.[l.group]?.members?.[l.cast] || null;
export const bgVariant = l => l.variant ? BRANDS[l.flavour]?.bgs?.find(b => b.variant === l.variant) || null : null;
export const refOptional = l => l.kind === 'bg' && !!bgVariant(l)?.optional;
export const castRef = l => l.kind === 'bg' ? bgVariant(l)?.ref || BRANDS[l.flavour]?.bgRef || null : castEntry(l)?.ref || null;
const FORTNITE_LOOK = 'One Fortnite-style character, stylised 3D render in the Fortnite art style, waist-up, facing the camera at a slight angle, with a big, readable reaction like a YouTube thumbnail. Crisp silhouette, clean rim light, bright saturated colours. Only the character, nothing behind it, no text.';
// Flavours whose costume is the point. Everything else uses the generic cast.
export const THEMED = {
  Vampires: 'A Fortnite-style vampire count: pale skin, slicked-back hair, a high-collared red-and-black cape.',
  Dinosaurs: 'A Fortnite-style character in a goofy green dinosaur onesie with the hood up.',
  Pirates: 'A Fortnite-style pirate captain: tricorn hat, eyepatch, long red coat.',
  Ninjas: 'A Fortnite-style ninja in a dark outfit with a coloured headband.',
  Superheroes: 'A Fortnite-style superhero in a bright costume with a cape and mask.',
  Zombies: 'A cartoon Fortnite-style zombie: green skin, torn clothes, goofy rather than gory.',
  'Medieval fantasy': 'A Fortnite-style knight in shining armour.',
  'Wild West': 'A Fortnite-style cowboy with a hat and bandana.',
  'Ancient Egypt': 'A Fortnite-style pharaoh with a gold headdress.',
  'Sci-fi future': 'A Fortnite-style astronaut in a sleek white suit.',
  Cyberpunk: 'A Fortnite-style cyberpunk with neon visor and glowing implants.',
  Circus: 'A Fortnite-style ringmaster with a top hat and red tailcoat.',
};
// Brands keep their own look on every layer.
const HELMET = 'The face is completely hidden by the helmet, which never changes. Show the mood only through body language and the tilt of the head.';
export const BRANDS = {
  // Star Wars: the Fortnite skins from the Star Wars asset pack, so it keeps the Fortnite look.
  'Star Wars': {
    fortnite: true,
    look: null, // uses the Fortnite look
    bg: 'A sandy desert outpost on a Star Wars-style planet at twin sunset: domed adobe buildings, moisture vaporators, a parked starfighter, two suns low in an orange sky. In the Fortnite x Star Wars art style.',
    members: {
      Stormtrooper: { ref: 'sw-stormtrooper.png', face: HELMET,
        desc: 'An Imperial Stormtrooper from the Fortnite x Star Wars collaboration: glossy white armour, a white helmet with black eye lenses, a grey brow stripe, blue side vents and a dark mouth grille, black under-suit at the joints.' },
      'Boba Fett': { ref: 'sw-boba-fett.png', face: HELMET,
        desc: 'Boba Fett from the Fortnite x Star Wars collaboration: a battle-scarred olive-green Mandalorian helmet with a dark T-shaped visor outlined in dark red, a rangefinder antenna on one side, olive-green chest and shoulder armour plates over a grey flight suit, dark neck seal.' },
      'The Mandalorian': { ref: 'sw-mandalorian.png', face: HELMET,
        desc: 'The Mandalorian from the Fortnite x Star Wars collaboration: a polished silver beskar helmet with a dark T-shaped visor and a small rangefinder stalk, silver beskar armour plates, a brown-grey cowl around the neck, a dark flight suit.' },
      Wookiee: { ref: 'sw-wookiee.png',
        face: 'The head is a furry brown Wookiee mask with two big round blue cartoon eyes, a pale scar stripe across the forehead fur and a small open mouth with little fangs. The eyes and mouth never change shape; show the mood through body language.',
        desc: 'A Wookiee character from the Fortnite x Star Wars collaboration: a shaggy brown furry Wookiee head with big round blue cartoon eyes, on a body in a tan shirt with a brown leather bandolier of metal pouches.' },
    },
  },
  // K-Pop Demon Hunters: Fortnite skins from the asset pack + the level as the background reference.
  'K-Pop Demon Hunters': {
    fortnite: true,
    look: null,
    bgRef: 'kpdh-level.png',
    bg: 'A Seoul side street at night in the Fortnite art style: glowing Korean shop signs including a bathhouse sign, a small yellow taxi, a parked delivery truck, warm orange shop windows, bollards along the pavement, tall neon city towers behind. Moody blue night with warm orange light.',
    members: {
      Rumi: { ref: 'kpdh-rumi.png',
        desc: 'Rumi from the Fortnite x K-Pop Demon Hunters collaboration: very long violet-purple hair in one thick braid down to her knees, tied with a yellow ribbon; a cropped mustard-yellow leather moto jacket with patches over a lilac ribbed crop top; navy high-waisted shorts with a pink waistband; tall navy boots with pink and green stripes.' },
      Mira: { ref: 'kpdh-mira.png',
        desc: 'Mira from the Fortnite x K-Pop Demon Hunters collaboration: very long straight pink hair in a high ponytail, dramatic eye make-up; a black cropped band T-shirt with a pastel mountain graphic; a studded shoulder pad with silver chain fringe on one shoulder; a glossy yellow mini skirt with a chain; black thigh-high boots with pink knee pads; fingerless gloves.' },
      Demon: { ref: 'kpdh-demon.png',
        face: 'It has NO face at all: a smooth, featureless, bald head with faint swirl markings. Show the mood only through its body: hunched, long clawed fingers, head tilt.',
        desc: 'The demon from the Fortnite x K-Pop Demon Hunters collaboration: a tall, gaunt, skeletal humanoid with very long thin arms and legs, a tiny waist and long clawed fingers, made of glowing white light fading to magenta-purple at the edges, with faint purple swirl tattoos across the head and chest, bare feet.' },
      Zoey: { ref: 'kpdh-zoey.png',
        desc: 'Zoey from the Fortnite x K-Pop Demon Hunters collaboration: dark navy-black hair in a low braided bun with short blunt bangs; a teal bandeau crop top with a halter strap; baggy navy cargo trousers with lime-yellow panels and loose teal suspender straps; a gold tassel charm at the hip; chunky navy-and-lime sneakers; gold bracelets.' },
    },
  },
  // Squid Game: Fortnite skins from the asset pack; two levels → two background variants.
  'Squid Game': {
    fortnite: true,
    look: null,
    bgs: [
      { variant: 'stairs', ref: 'sg-level-stairs.png', subject: 'A bright, surreal Squid Game-style game room in the Fortnite art style: lime-green walls with blocky staircases climbing the walls, huge oval portal doorways, magenta walkways, a tight-rope course of black wires across the room and giant gold statues.' },
      { variant: 'dorm', ref: 'sg-level-dorm.png', subject: 'A huge Squid Game-style players dormitory in the Fortnite art style, seen from a high balcony: white tiled walls, rows of stacked steel bunk beds, a concrete floor with glowing blue and orange lines and a glowing circle and cross symbol, a giant glowing piggy bank hanging from the ceiling.' },
    ],
    members: {
      'Square Guard': { ref: 'sg-guard-square.png', face: 'The face is completely hidden by a smooth black mesh mask, which never changes. Show the mood only through body language and the tilt of the head.',
        desc: 'A masked guard from the Fortnite x Squid Game collaboration: a hot-pink hooded jumpsuit with a black zip and black belt, black gloves and black boots, and a smooth black mesh face mask with a white SQUARE outline on it.' },
      'Triangle Guard': { ref: 'sg-guard-triangle.png', face: 'The face is completely hidden by a smooth black mesh mask, which never changes. Show the mood only through body language and the tilt of the head.',
        desc: 'A masked guard from the Fortnite x Squid Game collaboration: a hot-pink hooded jumpsuit with a black zip and black belt, black gloves and black boots, and a smooth black mesh face mask with a white TRIANGLE outline on it.' },
      'Circle Guard': { ref: 'sg-guard-circle.png', face: 'The face is completely hidden by a smooth black mesh mask, which never changes. Show the mood only through body language and the tilt of the head.',
        desc: 'A masked guard from the Fortnite x Squid Game collaboration: a hot-pink hooded jumpsuit with a black zip and black belt, black gloves and black boots, and a smooth black mesh face mask with a white CIRCLE outline on it.' },
      'Player 324': { ref: 'sg-player-324.png',
        desc: 'Player 324 from the Fortnite x Squid Game collaboration: a teal-green tracksuit with cream stripes down the sleeves and legs, a blue patch with a white circle and a "324" number patch on the chest, white slip-on shoes, shaggy dark shoulder-length hair with bangs.' },
    },
  },
  // Fall Guys: its own glossy jellybean look on characters and backgrounds.
  'Fall Guys': {
    look: 'One character in the Fall Guys art style: a glossy, squishy, rounded 3D jellybean body with short stubby arms and legs, bright pastel candy colours, soft studio lighting, waist-up, facing the camera at a slight angle, with a big readable reaction like a YouTube thumbnail. Crisp silhouette. Only the character, nothing behind it, no text.',
    bgs: [
      { variant: 'course', subject: 'A bright Fall Guys-style obstacle course floating in a sunny sky, in the glossy pastel Fall Guys art style: spinning striped bars, giant fans, inflatable walls, bouncy pads, candy-coloured platforms and fluffy clouds. Keep the right third and the bottom third open and low in detail. No characters, no text, no logos, no UI.' },
      { variant: 'finale', subject: 'A Fall Guys-style finale arena in the glossy pastel Fall Guys art style: layers of hexagonal floor tiles floating in a pink-and-purple sky, a giant crown on a pedestal, confetti and stage lights. Keep the right third and the bottom third open and low in detail. No characters, no text, no logos, no UI.' },
    ],
    members: {
      'Pink Bean': { faceMoves: true, face: 'A Fall Guys bean face: two big round black eyes with white highlights and a simple cartoon mouth; no nose, no eyebrows, no teeth unless the mouth is wide open. Show the mood with the eyes, mouth and a lot of wobbly body language.', desc: 'A classic Fall Guys bean in its default plain pink colour, no costume.' },
      'Blue Bean': { faceMoves: true, face: 'A Fall Guys bean face: two big round black eyes with white highlights and a simple cartoon mouth; no nose, no eyebrows, no teeth unless the mouth is wide open. Show the mood with the eyes, mouth and a lot of wobbly body language.', desc: 'A Fall Guys bean in bright sky blue with a yellow stripe pattern and a little sporty headband.' },
      'Hot Dog Bean': { faceMoves: true, face: 'A Fall Guys bean face: two big round black eyes with white highlights and a simple cartoon mouth; no nose, no eyebrows, no teeth unless the mouth is wide open. Show the mood with the eyes, mouth and a lot of wobbly body language.', desc: 'A Fall Guys bean dressed in a full hot-dog costume: the bean is the sausage, wrapped in a soft bun, with a squiggle of mustard on top; its face shows through the front.' },
    },
  },
  // LEGO: in a LEGO Island every Fortnite outfit switches to its LEGO Minifigure style, so the cast is our
  // Fortnite cast as minifigures (reusing their references), on LEGO Fortnite-style brick-built backgrounds.
  LEGO: {
    look: 'One LEGO Minifigure in the LEGO Fortnite art style: glossy ABS plastic, real minifigure proportions with a cylindrical head, C-shaped claw hands and moulded hair, helmet or headgear pieces, crisp studio lighting, waist-up, facing the camera at a slight angle, with a big readable reaction. Only the minifigure, nothing behind it, no text, no LEGO logo.',
    bgs: [
      { variant: 'grasslands', subject: 'A LEGO Fortnite-style grasslands village built entirely from LEGO bricks: brick-built houses and a windmill, round brick trees, green baseplate hills, a stud-covered path, a bright blue sky with brick clouds. Glossy plastic, toy-scale depth of field. Keep the right third and the bottom third open and low in detail. No minifigures, no text, no logos.' },
      { variant: 'frostlands', subject: 'A LEGO Fortnite-style snowy mountain valley built entirely from LEGO bricks: white and light-blue brick mountains, brick pine trees, a frozen lake of transparent blue tiles, a brick-built cabin with glowing windows, northern lights. Glossy plastic, toy-scale depth of field. Keep the right third and the bottom third open and low in detail. No minifigures, no text, no logos.' },
    ],
    members: Object.fromEntries(['Jonesy', 'Peely', 'Fishstick', 'Cuddle Team Leader', 'Meowscles', 'Beef Boss'].map(n => [`LEGO ${n}`, {
      // No reference: the Fortnite renders pull the result back to the Fortnite look instead of a minifigure.
      refNote: 'The reference image shows the original Fortnite character: keep its colours, outfit and recognisable features, but rebuild it as a LEGO Minifigure. Do not copy the background.',
      // A character with its own head (fish, banana, bear, cat, burger) keeps it as a moulded LEGO head piece:
      // adding the usual printed minifigure face on top is what gave them a second pair of eyes.
      face: GENERIC_CAST[n].face
        ? `The head is one moulded LEGO piece shaped like the character's own head, with no printed minifigure face added on top. ${GENERIC_CAST[n].face}`
        : 'A printed minifigure face: simple black eyes, eyebrows and a printed mouth showing the mood.',
      faceMoves: !GENERIC_CAST[n].face,
      desc: `The LEGO Minifigure version of ${GENERIC_CAST[n].desc.replace(/\.$/, '')}. Every part is LEGO plastic: printed details on the torso and legs, moulded head or headgear piece.`,
    }])),
  },
  // TMNT: official UEFN brand (the four Turtles; Krang, Casey Jones, Bebop and Rocksteady can be added the same way).
  TMNT: {
    fortnite: true,
    look: null,
    bgs: [
      { variant: 'city', ref: 'tmnt-level-city.png', optional: true, subject: 'A New York City street at night in the Fortnite x TMNT art style: brick tenement buildings with fire escapes and water towers, a glowing neon diner sign with a striped awning, billboards, warm street lamps, a starry purple sky.' },
      { variant: 'rooftop', ref: 'tmnt-level-rooftop.png', optional: true, subject: 'New York City rooftops on a bright day in the Fortnite x TMNT art style: brick rooftops, water towers, string lights, a pizza-shop sign, skyscrapers behind, cracked concrete.' },
      { variant: 'dimension-x', subject: 'Dimension X in the Fortnite x TMNT art style: an alien purple-and-teal landscape with floating rocks, glowing crystals and a huge spherical Technodrome fortress on the horizon under a swirling space sky.' },
    ],
    members: {
      Leonardo: { desc: 'The Fortnite x TMNT version of Leonardo: a chunky, muscular green mutant turtle in the stylised Fortnite art style, with a blue bandana mask tied over the eyes with long trailing tails, a big brown shell on the back, a cream plastron on the chest, brown leather belt and pads, elbow and knee pads, and twin katanas on his back.' },
      Michelangelo: { desc: 'The Fortnite x TMNT version of Michelangelo: a chunky, muscular green mutant turtle in the stylised Fortnite art style, with a orange bandana mask tied over the eyes with long trailing tails, a big brown shell on the back, a cream plastron on the chest, brown leather belt and pads, elbow and knee pads, and nunchucks.' },
      Donatello: { desc: 'The Fortnite x TMNT version of Donatello: a chunky, muscular green mutant turtle in the stylised Fortnite art style, with a purple bandana mask tied over the eyes with long trailing tails, a big brown shell on the back, a cream plastron on the chest, brown leather belt and pads, elbow and knee pads, and a long bo staff and some tech gadgets.' },
      Raphael: { desc: 'The Fortnite x TMNT version of Raphael: a chunky, muscular green mutant turtle in the stylised Fortnite art style, with a red bandana mask tied over the eyes with long trailing tails, a big brown shell on the back, a cream plastron on the chest, brown leather belt and pads, elbow and knee pads, and twin sai.' },
    },
  },
  'The Walking Dead': {
    plain: true,
    look: 'Gritty, realistic, cinematic character portrait in the style of The Walking Dead TV series, waist-up, realistic proportions and skin, moody desaturated photographic lighting, NOT Fortnite style. Only the character, nothing behind it, no text, no gore, no blood.',
    cast: 'A tough survivor in worn denim and leather with a bandana.',
    bg: 'An overgrown abandoned small-town street at dusk, crashed cars, boarded windows, a few distant shambling silhouettes. Realistic, cinematic, desaturated, in the style of The Walking Dead TV series. No gore.',
  },
};
// Every cast member that can have a reference image, by name.
export const ALL_CAST = () => ({ ...GENERIC_CAST, ...Object.fromEntries(Object.values(BRANDS).flatMap(b => Object.entries(b.members || {}))), ...TOOLKIT_CAST, ...ORIGINAL_CAST });
export const castGroupFor = flavour => BRANDS[flavour] ? flavour : THEMED[flavour] ? flavour : 'generic';

// ---------- Backgrounds and props
const BG_LOOK = 'Background plate for a Fortnite island thumbnail, wide 16:9. Bright, saturated, stylised 3D game art in the Fortnite look, strong depth, dramatic lighting, simple readable shapes. Keep the right third and the bottom third open and low in detail, because characters and props will be placed there later. No characters, no people, no text, no logos, no UI.';
const PROPS_LOOK = 'Isolated cluster of props for a Fortnite island thumbnail, to be layered over a background. No V-Bucks, no logos, no currency symbols, no letters on anything. Stylised 3D game art in the Fortnite look, bright saturated colours, chunky readable shapes, slight low-angle hero view. One tight group of objects and nothing else. No characters, no text, no floor, no ground shadow.';
export const BG_SUBJECT = {
  Vampires: 'The grand hall of a gothic vampire castle at night: red velvet drapes, tall arched windows with a huge full moon, candelabras.',
  Dinosaurs: 'A lush prehistoric jungle valley with a smoking volcano in the distance and bright blue sky, giant ferns, a waterfall.',
  'Haunted house': 'The dark entrance hall of a haunted Victorian mansion, a sweeping staircase, cobwebs, flickering green-blue ghost light.',
  'Space station': 'The outside of a huge orbital space station above a glowing blue planet, a starfield and a distant nebula.',
  'Toy box': "A giant child's bedroom seen from toy height: huge building blocks, a bed like a mountain, warm sunny light.",
  Underwater: 'A bright coral reef deep underwater: shafts of sunlight from above, colourful coral, a sunken ship in the distance, bubbles.',
  Pirates: 'A pirate cove: a big pirate ship with black sails, a sandy beach with palm trees, a treasure-island skull rock.',
  'The Walking Dead': BRANDS['The Walking Dead'].bg,
  'Ancient Egypt': 'A vast desert with great pyramids and a giant sphinx, a temple entrance with carved columns, palm trees along the Nile.',
  Jungle: 'A dense rainforest with a towering waterfall, giant leaves, hanging vines and a mossy stone temple half hidden in the trees.',
  'Neon city': 'A futuristic neon city at street level: glowing signs in pink, cyan and yellow shapes (no readable words), elevated trains, rain-slick streets.',
  Circus: 'A grand circus big-top tent interior: a sawdust ring, red-and-gold stripes, trapezes high above, spotlights and stands full of balloons.',
  'Fairy tale': 'An enchanted fairy-tale forest: a winding path to a tall castle tower, giant mushrooms, glowing fireflies and a gingerbread cottage.',
  Zombies: 'An abandoned shopping-mall car park overrun by a cartoon zombie horde in the distance, flickering street lights, broken shop signs with no readable words, boarded-up doors.',
  'Wild West': 'A dusty frontier town main street: a wooden saloon with swinging doors, a sheriff office, a water tower, red desert mesas behind, tumbleweeds.',
  Superheroes: 'A big-city skyline seen from a rooftop: skyscrapers, a searchlight in the sky, a giant hero statue, flying cars.',
  Kitchen: 'A giant chaotic kitchen seen from countertop height: towering stacked pans, a bubbling pot, a huge window behind, flour drifting in the air.',
  Ninjas: 'A misty mountain-top dojo at the top of steep stone stairs: pagoda rooftops, cherry blossom trees, paper lanterns, layered mountains behind.',
  Cyberpunk: 'A rain-soaked cyberpunk city street: towering buildings covered in glowing pink and cyan neon shapes (no readable words), flying cars, holographic adverts, wet reflective ground.',
  'Medieval fantasy': 'A grand medieval castle on a cliff above a village: tall towers with banners, a stone bridge, a dragon circling far in the distance.',
  Arctic: 'A frozen Arctic landscape: towering ice cliffs, a glacier, deep snow drifts, a frozen sea with ice floes.',
  'Star Wars': BRANDS['Star Wars'].bg,
  'K-Pop Demon Hunters': BRANDS['K-Pop Demon Hunters'].bg,
};
export const PROPS_SUBJECT = {
  Tycoon: 'A huge overflowing pile of gold coins, stacked gold bars and glowing rubies, with a few gold goblets.',
  'Parkour Obby': 'A stack of bright floating parkour platforms, jump pads, a checkpoint flag and a spinning orange bar.',
  'Prop Hunt': 'A jumble of everyday household props: an old lamp, a wooden chair, a barrel, a teapot and a potted plant, one with cartoon eyes peeking out.',
  'Tower Defence': 'A cluster of futuristic defence turrets and laser cannons on a metal base, glowing energy cells beside them.',
  Racing: 'A group of chunky race cars bursting out of an orange race track loop, with a few scattered cones.',
  'Box Fight': 'A pile of wooden building walls, ramps and crates, with a big golden trophy and two crossed glowing blue and red pickaxes.',
  'Murder Mystery': 'A mystery clue pile: a big magnifying glass, a knocked-over candlestick, a torn letter, footprints card, a question-mark sign.',
  'Horror Map': 'A creepy pile of horror props: a flickering lantern, a broken doll, chains, a cracked mirror and an old key.',
};

// ---------- Art direction (moods.js): one shared lighting brief so every layer matches,
// dark/bright background plates, props per setting family, and threats.
export const NEUTRAL_LIGHT = 'Lighting: neutral soft studio key light from the upper left, no coloured light, no glow or light effects, so it can be colour-graded later. The same clean stylised 3D render style as Fortnite (not painterly, not 2D, not photographic).';
export const PLATE_LIGHT = {
  bright: 'Clear bright daylight, crisp and colourful.',
  dark: 'Night-time version: deep teal and purple shadows, moonlight, and one warm light source (lanterns, windows or a fire) so warm colours can pop against it. Moody and low-key, but the shapes still read clearly.',
};
// Props: game type × setting family (moods.js FAMILY), so the props belong to the background.
export const PROPS_FAMILY = {
  Deathrun: {
    Historical: 'A deathrun trap course: swinging blade pendulums, a spike pit, crumbling stone tiles and a rolling boulder.',
    Nature: 'A deathrun trap course: snapping vine traps, a log swinging on ropes, a pit of spikes made of sharpened sticks and falling rocks.',
    Future: 'A deathrun trap course: laser grids, a crusher piston, a spinning energy blade and collapsing glass tiles.',
    Everyday: 'A deathrun trap course: a giant swinging pie, spring-loaded boxing gloves, a juggling-pin cannon and a trapdoor.',
  },
  'Hide and Seek': {
    Historical: 'Hiding spots: a large clay pot, a sarcophagus lid slightly open, a woven basket and a stack of scrolls, with a peeking pair of eyes.',
    Nature: 'Hiding spots: a hollow log, a giant leaf, a bush with a peeking pair of eyes and a mossy stone idol.',
    Future: 'Hiding spots: a vending machine, a holographic crate, a ventilation hatch and a recycling bin, with a peeking pair of eyes.',
    Everyday: 'Hiding spots: a circus trunk, a pile of balloons, a costume rack and a cannon, with a peeking pair of eyes.',
  },
  'Horde Survival': {
    Historical: 'A survival barricade: a wooden spiked wall, a stack of torches, a pile of spears and a bell on a post.',
    Nature: 'A survival barricade: a bamboo wall, a campfire, a pile of coconuts and a rope bridge post.',
    Future: 'A survival barricade: energy shield panels, an ammo crate with glowing cells and an emergency beacon.',
    Everyday: 'A survival barricade: stacked crates, a popcorn cart, a pile of juggling pins and a megaphone.',
  },
  'Sports Game': {
    Historical: 'A sports pile: a leather ball, two wooden goal posts with red and blue banners, a laurel trophy.',
    Nature: 'A sports pile: a coconut ball, two bamboo goal posts with red and blue flags, a stone trophy.',
    Future: 'A sports pile: a glowing hover-ball, two neon goal hoops in red and blue, a holographic scoreboard with no numbers.',
    Everyday: 'A sports pile: a giant football, two red and blue goals, a whistle and a gold trophy.',
  },
  'Open World Adventure': {
    Historical: 'An adventure pile: a rolled treasure map, a compass, a lantern, a coil of rope and an ornate key.',
    Nature: 'An adventure pile: a machete-free explorer kit: a map, binoculars, a canteen, a compass and a glowing idol.',
    Future: 'An adventure pile: a holo-map, a scanner gadget, a jetpack and a glowing data core.',
    Everyday: 'An adventure pile: a folded map, a backpack, a camera, a compass and a balloon bundle.',
  },
  Heist: {
    Spooky: 'A heist pile: a cracked crypt vault door, a sack of cursed gold, a crowbar and a candle-lit floor plan.',
    Historical: 'A heist pile: a bank safe with a big dial, sacks of gold coins tied with string, a stick of cartoon dynamite and a lasso.',
    Nature: 'A heist pile: a sunken treasure chest with pearls, a diving lamp, a coil of rope and a glowing gem.',
    Everyday: 'A heist pile: a vault door with a big dial, money bags, a laser-beam grid frame and a grappling hook.',
  },
  Infection: {
    Spooky: 'A quarantine pile: a toppled barricade, a cracked lab flask oozing green slime, a biohazard barrel and a flickering torch.',
    Historical: 'A quarantine pile: a wanted poster with a skull, a cracked medicine bottle with green fumes, a wagon wheel and a lantern.',
    Nature: 'A quarantine pile: glowing green coral, a cracked diving helmet, a jar of glowing jellyfish and a warning buoy.',
    Everyday: 'A quarantine pile: a cracked petri dish with green goo, a hazmat mask, caution tape and a knocked-over traffic cone.',
  },
  Simulator: {
    Spooky: 'A collector pile: stacked glowing soul jars, a counter showing upgrade arrows (no numbers), and a pile of skull tokens.',
    Historical: 'A collector pile: stacked gold nuggets, a pickaxe, a mine cart and a sack of ore.',
    Nature: 'A collector pile: stacked pearls and shells, a fishing net full of glowing fish and a treasure jar.',
    Everyday: 'A collector pile: stacked cupcakes, cookies and donuts on cake stands with upgrade arrows above them (no numbers).',
  },
  'Capture the Flag': {
    Spooky: 'Two tattered flags, one red and one blue, on crooked posts in a graveyard, with a broken fence between them.',
    Historical: 'Two cavalry flags, one red and one blue, on wooden poles beside a stack of hay bales and a wagon wheel.',
    Nature: 'Two flags, one red and one blue, on coral posts on the seabed with a treasure chest between them.',
    Everyday: 'Two flags, one red and one blue, on rooftop poles with sandbags and supply crates.',
  },
  'Escape Room': {
    Spooky: 'An escape-room pile: a chained crypt door, a skull with a key in its teeth, an old combination padlock and a cryptic map.',
    Historical: 'An escape-room pile: a barred jail cell door, a ring of keys on a hook, a padlocked chest and a torn treasure map.',
    Nature: 'An escape-room pile: a porthole hatch, a brass diving key, a sealed bottle with a map inside and a clam holding a pearl.',
    Everyday: 'An escape-room pile: a locked door with a keypad, a padlock, a puzzle box, a key on a string and a clue note.',
  },
  // Racing: track pieces only (no vehicles): the character is the one driving.
  Racing: {
    Historical: 'Race-track pieces with no vehicles: a wooden finish post with a banner, hay-bale barriers, a checkered flag and a gold trophy cup.',
    Future: 'Race-track pieces with no vehicles: glowing neon track barriers, a holographic finish-line gate and a boost pad.',
    Spooky: 'Race-track pieces with no vehicles: crooked gravestone barriers, a cracked lantern on a pole and a tattered checkered flag.',
    Nature: 'Race-track pieces with no vehicles: a fallen-log ramp, boulder barriers, giant ferns and a bone-made finish post.',
    Everyday: 'Race-track pieces with no vehicles: stacked tyres, traffic cones, a red-and-white barrier and a checkered finish flag.',
    Bean: 'Fall Guys-style course pieces with no vehicles: a big spinning striped bar, bouncy jump pads, a giant fan and a finish arch, glossy pastel plastic.',
  },
  'Prop Hunt': {
    Historical: 'A jumble of castle props: a suit of armour, a barrel, a wooden stool, a candelabra and a potted plant, one with cartoon eyes peeking out.',
    Future: 'A jumble of lab props: a server rack, a water cooler, a robot vacuum, a holo-plant and a crate, one with cartoon eyes peeking out.',
    Spooky: 'A jumble of crypt props: a coffin, a candle stand, a gargoyle, an old trunk and a cobwebbed chair, one with cartoon eyes peeking out.',
    Nature: 'A jumble of jungle props: a mossy rock, a fern, a stump, a coconut and a dinosaur egg, one with cartoon eyes peeking out.',
    Everyday: 'A jumble of dojo props: a paper lantern, a bonsai tree, a gong, a straw mat and a teapot, one with cartoon eyes peeking out.',
    Bean: 'A jumble of Fall Guys-style props: a giant fruit, a bouncy ball, a traffic cone and a jelly block, glossy pastel, one with cartoon eyes.',
  },
  'Boss Fight': {
    Historical: 'A broken castle gate, a giant war hammer stuck in the ground, scattered shields and a treasure chest.',
    Future: 'A cracked boss arena floor with a glowing energy core, scattered drone parts and a shield generator.',
    Spooky: 'A crypt altar with a cracked coffin, blood-red candles, chains and a giant ornate key.',
    Nature: 'A cracked volcanic rock with a huge dinosaur skull, giant claw marks and glowing lava cracks.',
    Everyday: 'A training dojo arena: wooden dummies, a broken gong and a giant scroll.',
    Bean: 'A Fall Guys-style boss arena: a giant swinging hammer, a crown on a podium and bouncy floor tiles, glossy pastel.',
  },
  'Murder Mystery': {
    Historical: 'A clue pile: a big magnifying glass, a knocked-over goblet, a torn parchment, a wax-sealed letter and a dagger-free scabbard.',
    Future: 'A clue pile: a holographic magnifier, a cracked datapad, a footprint scan and a blinking evidence drone.',
    Spooky: 'A clue pile: a magnifying glass, a spilled candlestick, a torn letter, a cracked pocket watch and a rose.',
    Nature: 'A clue pile: a magnifying glass, giant footprints in mud, a cracked dinosaur egg and a torn safari hat.',
    Everyday: 'A clue pile: a magnifying glass, a knocked-over teacup, a torn letter, a footprint card and a question-mark sign.',
    Bean: 'A Fall Guys-style clue pile: a giant magnifying glass, a knocked-over crown and jelly footprints, glossy pastel.',
  },
  'Red vs Blue': {
    Historical: 'Two crossed banners, one red and one blue, on wooden poles, a pile of shields and a battering ram.',
    Future: 'Two glowing team flags, one red and one blue, energy barriers and a stack of supply crates.',
    Spooky: 'Two tattered team flags, one red and one blue, on crooked graveyard posts with gravestones between them.',
    Nature: 'Two team flags, one red and one blue, stuck in boulders either side of a fallen log bridge.',
    Everyday: 'Two team flags, one red and one blue, a pile of sandbags and supply crates.',
    Bean: 'Two Fall Guys-style team flags, one red and one blue, on bouncy pastel podiums.',
  },
  Tycoon: {
    Historical: 'A treasure pile: gold doubloons, jewelled goblets, a crown and an open wooden chest overflowing with gems.',
    Future: 'A pile of glowing credit chips, stacked energy crystals and a holographic cash display.',
    Spooky: 'A pile of cursed gold coins with skull markings, melting candles and a cracked jewellery box.',
    Nature: 'A pile of amber chunks, giant pearls, raw crystals and gold nuggets on a mossy rock.',
    Everyday: 'A huge pile of paper cash stacks, gold coins and a giant piggy bank.',
    Brick: 'A pile of LEGO gold bricks, gold studs and a LEGO treasure chest, all LEGO pieces.',
  },
  'Parkour Obby': {
    Historical: 'A run of floating wooden crates, barrels and broken ship planks with a checkpoint flag on a pole.',
    Future: 'A run of floating glowing hover-pads, a jump pad with a light ring and a holographic checkpoint gate.',
    Spooky: 'A run of floating crumbling gravestones and broken coffins with a lantern on a hook as the checkpoint.',
    Nature: 'A run of floating ice blocks and rock pillars with a checkpoint flag stuck in snow.',
    Everyday: 'A run of floating toy blocks, a spring jump pad and a striped checkpoint flag.',
    Brick: 'A run of floating LEGO baseplates and LEGO bricks with a LEGO checkpoint flag, all LEGO pieces.',
  },
  'Tower Defence': {
    Historical: 'A small stone watchtower with a cannon, a ballista and a stack of cannonballs.',
    Future: 'A cluster of laser turrets and a shield generator on a metal base, glowing energy cells beside them.',
    Spooky: 'A crooked graveyard gate with a spell-casting lantern tower and jars of glowing potions.',
    Nature: 'A snow fort wall with an ice-ball catapult and a pile of snowballs.',
    Everyday: 'A wall of toy blocks with a toy cannon and a pile of foam darts.',
    Brick: 'A LEGO castle wall with a LEGO cannon and LEGO studs as ammo, all LEGO pieces.',
  },
  'Horror Map': {
    Historical: 'A creepy pile: a cracked ship lantern, a rusty anchor chain, a torn treasure map and a skull in a tricorn hat.',
    Future: 'A creepy pile: a flickering broken robot head, sparking cables, a cracked helmet visor and an emergency light.',
    Spooky: 'A creepy pile: a flickering lantern, a broken porcelain doll, chains, a cracked mirror and an old key.',
    Nature: 'A creepy pile: a frozen lantern, claw-marked ice, giant footprints in snow and a torn scarf.',
    Everyday: 'A creepy pile: a jack-in-the-box with a broken spring, a one-eyed teddy, a music box and a night-light.',
    Brick: 'A creepy pile of LEGO pieces: a LEGO lantern, a LEGO skeleton arm, LEGO chains and a LEGO cauldron.',
  },
  'Box Fight': {
    Historical: 'A pile of wooden crates, barrels and ship planks with two crossed cutlasses and a gold trophy.',
    Future: 'A pile of metal wall panels and ramps with two crossed energy pickaxes and a glowing trophy.',
    Spooky: 'A pile of broken coffins and gravestones with two crossed rusty shovels and a skull trophy.',
    Nature: 'A pile of ice walls and snow ramps with two crossed ice pickaxes and a frozen trophy.',
    Everyday: 'A pile of wooden building walls, ramps and crates with two crossed pickaxes, one red and one blue, and a gold trophy.',
    Brick: 'A pile of LEGO walls and LEGO ramps with two crossed LEGO pickaxes and a LEGO trophy, all LEGO pieces.',
  },
};
// Threats: the thing coming for you, for horror / infection / horde / boss compositions.
export const THREATS = {
  'Ancient Egypt': 'A towering mummy pharaoh unravelling bandages, glowing blue eyes and a gold headdress, arms reaching forward.',
  Jungle: 'A huge giant snake rearing up, hood flared, glowing yellow eyes.',
  'Neon city': 'A hulking rogue robot made of neon tubes and scrap, glowing magenta eyes, arms wide.',
  Circus: 'A towering creepy ringmaster clown with a too-wide grin and a top hat, all-ages spooky rather than gory.',
  'Fairy tale': 'The Big Bad Wolf, huge and looming, in a tattered cloak, glowing eyes and a toothy grin.',
  'Star Wars': 'A giant battle droid in the Fortnite x Star Wars style, glowing red eyes, arms raised.',
  Zombies: 'A huge hulking cartoon zombie brute, green skin, torn clothes, arms reaching forward, goofy-scary rather than gory.',
  'Wild West': 'A gang of masked outlaw bandits in long dusty coats, cowboy hats and bandanas over their faces, in the Fortnite style, all-ages.',
  Underwater: 'A giant kraken with huge curling tentacles reaching forward and big glowing eyes.',
  Superheroes: 'A towering supervillain in a dark armoured suit and a long cape, glowing fists raised.',
  Kitchen: 'A giant angry kitchen monster made of spaghetti and meatballs with a saucepan for a helmet, arms raised.',
  TMNT: 'Rocksteady from the Fortnite x TMNT collaboration: a hulking mutant rhino in combat gear and goggles, fists raised.',
  Vampires: 'A towering vampire lord with huge bat wings spread wide, glowing red eyes and a high-collared cape. No blood.',
  Dinosaurs: 'A huge roaring Tyrannosaurus rex, jaws wide open, leaning forward.',
  Ninjas: 'A giant shadow ninja master with glowing eyes, a tattered dark cloak and a huge katana raised.',
  Cyberpunk: 'A hulking security mech with a red visor, heavy armoured arms and glowing vents.',
  'Medieval fantasy': 'A huge armoured dragon with wings half spread, smoke curling from its jaws.',
  'Fall Guys': 'A giant grumpy Fall Guys bean in a spiked wrestler costume, fists raised, in the glossy Fall Guys style.',
  'Haunted house': 'A tall translucent ghost in a tattered sheet-like shroud with glowing hollow eyes, long reaching arms.',
  Pirates: 'A ghostly skeleton pirate captain with a glowing green aura, a tattered coat and a rusty cutlass raised.',
  'Space station': 'A tall sleek alien creature with a long head, glowing eyes and long clawed arms reaching forward.',
  'Toy box': 'A giant creepy jack-in-the-box clown with a long neck spring and a too-wide grin, looming forward.',
  Arctic: 'A huge furry white yeti with icy blue eyes, arms raised and roaring.',
  LEGO: 'A LEGO skeleton minifigure warrior with glowing red eyes, holding a LEGO sword, in the LEGO Fortnite style, all LEGO plastic.',
  ...SAFE_THREAT, // brands with no usable official art: original threats only
};

// ---------- The test set: what the "Generate test set" button makes (on top of the first run's 15 images).
export const TEST_SET = (() => {
  const L = [];
  for (const f of ['Vampires', 'Dinosaurs', 'Haunted house', 'Space station', 'Toy box', 'Underwater', 'Pirates', 'The Walking Dead', 'Star Wars', 'K-Pop Demon Hunters', 'Arctic']) L.push({ kind: 'bg', flavour: f });
  for (const [f, b] of Object.entries(BRANDS)) for (const v of b.bgs || []) L.push({ kind: 'bg', flavour: f, variant: v.variant });
  for (const t of Object.keys(PROPS_SUBJECT)) L.push({ kind: 'items', type: t });
  // Generic cast: every pose those 8 game types need × every face, rotating through the six named characters.
  const names = ['Jonesy', 'Peely', 'Fishstick', 'Cuddle Team Leader', 'Meowscles', 'Beef Boss'];
  let i = 0;
  for (const pose of ['battle', 'move', 'sneak', 'flee', 'detective', 'cash']) for (const face of Object.keys(FACES)) {
    L.push({ kind: 'char', group: 'generic', cast: names[i++ % names.length], pose, face });
  }
  // A few themed / brand ones to test fallbacks and the brand look.
  L.push({ kind: 'char', group: 'Vampires', cast: 'Vampires', pose: 'sneak', face: 'dread' });
  L.push({ kind: 'char', group: 'Vampires', cast: 'Vampires', pose: 'battle', face: 'determined' });
  L.push({ kind: 'char', group: 'Pirates', cast: 'Pirates', pose: 'cash', face: 'cheerful' });
  L.push({ kind: 'char', group: 'Pirates', cast: 'Pirates', pose: 'battle', face: 'wild' });
  L.push({ kind: 'char', group: 'The Walking Dead', cast: 'The Walking Dead', pose: 'flee', face: 'dread' });
  L.push({ kind: 'char', group: 'The Walking Dead', cast: 'The Walking Dead', pose: 'battle', face: 'determined' });
  // Star Wars brand cast (refs from the asset pack). Two Battle images so versus has a pair.
  for (const [cast, pose, face] of [
    ['Stormtrooper', 'battle', 'determined'], ['Stormtrooper', 'battle', 'wild'],
    ['Boba Fett', 'sneak', 'deadpan'], ['Boba Fett', 'cash', 'determined'],
    ['The Mandalorian', 'move', 'determined'], ['The Mandalorian', 'flee', 'dread'],
    ['Wookiee', 'cash', 'cheerful'], ['Wookiee', 'detective', 'wild'],
  ]) L.push({ kind: 'char', group: 'Star Wars', cast, pose, face });
  for (const [cast, pose, face] of [
    ['Rumi', 'battle', 'determined'], ['Rumi', 'move', 'wild'],
    ['Mira', 'battle', 'wild'], ['Mira', 'cash', 'deadpan'],
    ['Zoey', 'sneak', 'cheerful'], ['Zoey', 'detective', 'dread'],
    ['Demon', 'battle', 'determined'], ['Demon', 'sneak', 'dread'],
  ]) L.push({ kind: 'char', group: 'K-Pop Demon Hunters', cast, pose, face });
  for (const [cast, pose, face] of [
    ['Square Guard', 'battle', 'determined'], ['Triangle Guard', 'battle', 'deadpan'], ['Circle Guard', 'sneak', 'dread'],
    ['Square Guard', 'cash', 'deadpan'], ['Player 324', 'move', 'wild'], ['Player 324', 'flee', 'dread'], ['Player 324', 'detective', 'determined'],
  ]) L.push({ kind: 'char', group: 'Squid Game', cast, pose, face });
  for (const [cast, pose, face] of [
    ['Pink Bean', 'move', 'wild'], ['Pink Bean', 'battle', 'determined'], ['Blue Bean', 'battle', 'wild'],
    ['Blue Bean', 'sneak', 'cheerful'], ['Hot Dog Bean', 'cash', 'cheerful'], ['Hot Dog Bean', 'flee', 'dread'],
  ]) L.push({ kind: 'char', group: 'Fall Guys', cast, pose, face });
  for (const [cast, pose, face] of [
    ['LEGO Jonesy', 'battle', 'determined'], ['LEGO Jonesy', 'move', 'wild'], ['LEGO Peely', 'cash', 'cheerful'],
    ['LEGO Cuddle Team Leader', 'sneak', 'deadpan'], ['LEGO Fishstick', 'detective', 'dread'], ['LEGO Meowscles', 'battle', 'wild'],
  ]) L.push({ kind: 'char', group: 'LEGO', cast, pose, face });
  for (const [cast, pose, face] of [
    ['Leonardo', 'battle', 'determined'], ['Leonardo', 'move', 'wild'], ['Michelangelo', 'cash', 'cheerful'], ['Michelangelo', 'battle', 'wild'],
    ['Donatello', 'detective', 'determined'], ['Donatello', 'sneak', 'deadpan'], ['Raphael', 'battle', 'determined'], ['Raphael', 'flee', 'dread'],
  ]) L.push({ kind: 'char', group: 'TMNT', cast, pose, face });
  // Art-direction test group (moods.js TEST_GROUP): missing plates, props per family, threats.
  L.push({ kind: 'bg', flavour: 'Pirates', light: 'dark' }, { kind: 'bg', flavour: 'Toy box', light: 'dark' },
         { kind: 'bg', flavour: 'Arctic', light: 'bright' }, { kind: 'bg', flavour: 'Arctic', light: 'dark' });
  for (const type of ['Tycoon', 'Parkour Obby', 'Tower Defence', 'Horror Map', 'Box Fight']) for (const family of ['Historical', 'Future', 'Spooky', 'Nature', 'Everyday', 'Brick']) L.push({ kind: 'items', type, family });
  for (const flavour of ['Haunted house', 'Pirates', 'Space station', 'Toy box', 'Arctic', 'LEGO']) L.push({ kind: 'threat', flavour });
  L.push({ kind: 'char', group: 'LEGO', cast: 'LEGO Jonesy', pose: 'flee', face: 'dread' });
  // Art-direction test group 2.
  L.push({ kind: 'bg', flavour: 'Dinosaurs', light: 'dark' },
         { kind: 'bg', flavour: 'Ninjas', light: 'bright' }, { kind: 'bg', flavour: 'Ninjas', light: 'dark' },
         { kind: 'bg', flavour: 'Cyberpunk', light: 'bright' }, { kind: 'bg', flavour: 'Cyberpunk', light: 'dark' },
         { kind: 'bg', flavour: 'Medieval fantasy', light: 'bright' }, { kind: 'bg', flavour: 'Medieval fantasy', light: 'dark' });
  for (const type of ['Racing', 'Prop Hunt', 'Boss Fight', 'Murder Mystery', 'Red vs Blue']) for (const family of ['Historical', 'Future', 'Spooky', 'Nature', 'Everyday', 'Bean']) L.push({ kind: 'items', type, family });
  for (const flavour of ['Vampires', 'Dinosaurs', 'Ninjas', 'Cyberpunk', 'Medieval fantasy', 'Fall Guys']) L.push({ kind: 'threat', flavour });
  for (const [group, pose, face] of [
    ['Ninjas', 'battle', 'determined'], ['Ninjas', 'sneak', 'dread'], ['Ninjas', 'move', 'wild'],
    ['Medieval fantasy', 'battle', 'determined'], ['Medieval fantasy', 'detective', 'deadpan'], ['Medieval fantasy', 'move', 'cheerful'],
    ['Cyberpunk', 'battle', 'wild'], ['Cyberpunk', 'sneak', 'deadpan'], ['Cyberpunk', 'detective', 'determined'],
    ['Vampires', 'move', 'wild'], ['Vampires', 'detective', 'dread'],
    ['Dinosaurs', 'battle', 'determined'], ['Dinosaurs', 'sneak', 'cheerful'],
  ]) L.push({ kind: 'char', group, cast: group, pose, face });
  L.push({ kind: 'char', group: 'Fall Guys', cast: 'Blue Bean', pose: 'detective', face: 'wild' }, { kind: 'char', group: 'Fall Guys', cast: 'Pink Bean', pose: 'move', face: 'determined' });
  // Driving (racing) and looking back (fleeing a boss), from the group 2 review.
  const drivers = ['Jonesy', 'Fishstick', 'Cuddle Team Leader', 'Meowscles', 'Beef Boss'];
  Object.keys(FACES).forEach((face, i) => L.push({ kind: 'char', group: 'generic', cast: drivers[i], pose: 'drive', face }));
  for (const [group, face] of [['Vampires', 'wild'], ['Dinosaurs', 'wild'], ['Ninjas', 'determined'], ['Cyberpunk', 'wild'], ['Medieval fantasy', 'determined']]) L.push({ kind: 'char', group, cast: group, pose: 'drive', face });
  L.push({ kind: 'char', group: 'Fall Guys', cast: 'Pink Bean', pose: 'drive', face: 'wild' });
  for (const [cast, face] of [['Jonesy', 'dread'], ['Fishstick', 'dread'], ['Peely', 'wild'], ['Meowscles', 'deadpan']]) L.push({ kind: 'char', group: 'generic', cast, pose: 'lookback', face });
  L.push({ kind: 'char', group: 'Fall Guys', cast: 'Blue Bean', pose: 'lookback', face: 'dread' }, { kind: 'char', group: 'LEGO', cast: 'LEGO Jonesy', pose: 'lookback', face: 'dread' });
  // Art-direction test group 3.
  for (const f of ['Zombies', 'Wild West', 'Superheroes', 'Kitchen']) L.push({ kind: 'bg', flavour: f, light: 'bright' }, { kind: 'bg', flavour: f, light: 'dark' });
  L.push({ kind: 'bg', flavour: 'Underwater', light: 'dark' });
  for (const type of ['Heist', 'Infection', 'Simulator', 'Capture the Flag', 'Escape Room']) for (const family of ['Spooky', 'Historical', 'Nature', 'Everyday']) L.push({ kind: 'items', type, family });
  for (const flavour of ['Zombies', 'Wild West', 'Underwater', 'Superheroes', 'Kitchen', 'TMNT']) L.push({ kind: 'threat', flavour });
  for (const [group, pose, face] of [
    ['Zombies', 'battle', 'wild'], ['Zombies', 'sneak', 'deadpan'], ['Zombies', 'cash', 'cheerful'], ['Zombies', 'detective', 'dread'],
    ['Wild West', 'battle', 'determined'], ['Wild West', 'sneak', 'dread'], ['Wild West', 'cash', 'wild'], ['Wild West', 'detective', 'deadpan'],
    ['Superheroes', 'battle', 'determined'], ['Superheroes', 'sneak', 'cheerful'], ['Superheroes', 'cash', 'wild'], ['Superheroes', 'detective', 'determined'],
  ]) L.push({ kind: 'char', group, cast: group, pose, face });
  // Art-direction test group 4.
  for (const f of ['Ancient Egypt', 'Jungle', 'Neon city', 'Circus', 'Fairy tale']) L.push({ kind: 'bg', flavour: f, light: 'bright' }, { kind: 'bg', flavour: f, light: 'dark' });
  L.push({ kind: 'bg', flavour: 'Star Wars', light: 'dark' });
  for (const type of ['Deathrun', 'Hide and Seek', 'Horde Survival', 'Sports Game', 'Open World Adventure']) for (const family of ['Historical', 'Nature', 'Future', 'Everyday']) L.push({ kind: 'items', type, family });
  for (const flavour of ['Ancient Egypt', 'Jungle', 'Neon city', 'Circus', 'Fairy tale', 'Star Wars']) L.push({ kind: 'threat', flavour });
  const explorers = ['Jonesy', 'Peely', 'Fishstick', 'Cuddle Team Leader', 'Beef Boss'];
  Object.keys(FACES).forEach((face, i) => L.push({ kind: 'char', group: 'generic', cast: explorers[i], pose: 'explore', face }));
  for (const [group, pose, face] of [
    ['Ancient Egypt', 'move', 'wild'], ['Ancient Egypt', 'sneak', 'dread'], ['Ancient Egypt', 'explore', 'determined'], ['Ancient Egypt', 'battle', 'determined'],
    ['Circus', 'move', 'cheerful'], ['Circus', 'sneak', 'deadpan'], ['Circus', 'explore', 'wild'], ['Circus', 'battle', 'wild'],
  ]) L.push({ kind: 'char', group, cast: group, pose, face });
  L.push({ kind: 'char', group: 'Star Wars', cast: 'Wookiee', pose: 'explore', face: 'cheerful' }, { kind: 'char', group: 'Star Wars', cast: 'Stormtrooper', pose: 'move', face: 'wild' });
  // Sports Game: the two sides wear red and blue kits (versus layout: red on the left, blue on the right).
  const players = ['Jonesy', 'Fishstick', 'Peely', 'Meowscles', 'Beef Boss'];
  Object.keys(FACES).forEach((face, i) => { L.push({ kind: 'char', group: 'generic', cast: players[i], pose: 'sport', face, kit: 'red' }, { kind: 'char', group: 'generic', cast: players[(i + 2) % 5], pose: 'sport', face, kit: 'blue' }); });
  for (const [group, cast] of [['Ancient Egypt', 'Ancient Egypt'], ['Circus', 'Circus'], ['Star Wars', 'Stormtrooper']]) L.push({ kind: 'char', group, cast, pose: 'sport', face: 'determined', kit: 'red' }, { kind: 'char', group, cast: cast === 'Stormtrooper' ? 'Wookiee' : cast, pose: 'sport', face: 'wild', kit: 'blue' });
  // Second Battle image per themed cast, so versus spins get a real opponent instead of a mirror.
  for (const [group, face] of [['Medieval fantasy', 'wild'], ['Superheroes', 'wild'], ['Ninjas', 'wild'], ['Wild West', 'wild'], ['Vampires', 'wild'],
    ['Zombies', 'determined'], ['Dinosaurs', 'wild'], ['Cyberpunk', 'determined'], ['Pirates', 'determined']]) L.push({ kind: 'char', group, cast: group, pose: 'battle', face });
  // Tone test (group 5): silhouettes from behind for horror, a serious cast in heroic poses for Grand and serious.
  for (const cast of ['Jonesy', 'Peely', 'Fishstick', 'Cuddle Team Leader']) L.push({ kind: 'char', group: 'generic', cast, pose: 'silhouette', face: 'dread' });
  for (const cast of ['Ranger', 'Veteran', 'Warden', 'Jonesy']) L.push({ kind: 'char', group: 'generic', cast, pose: 'heroic', face: 'determined' });
  for (const group of ['Medieval fantasy', 'Ancient Egypt', 'Pirates', 'Vampires']) L.push({ kind: 'char', group, cast: group, pose: 'heroic', face: 'determined' });
  // A/B test: payoff poses for the layered version (A).
  L.push({ kind: 'char', group: 'Pirates', cast: 'Pirates', pose: 'cash', face: 'wild' },
         { kind: 'char', group: 'Medieval fantasy', cast: 'Medieval fantasy', pose: 'strike', face: 'determined' },
         { kind: 'char', group: 'generic', cast: 'Peely', pose: 'powerup', face: 'cheerful' });
  return L;
})();
export const layerKey = l => l.kind === 'ref' ? `ref|${l.cast}` : l.kind === 'shot' ? `shot|${l.flavour}|${l.type}|${l.hook || 'lib'}${l.v ? '|v' + l.v : ''}${l.wild ? '|' + l.wild : ''}${l.ink != null ? '|ink' + l.ink : ''}` : l.kind === 'bg' ? `bg|${l.flavour}${l.variant ? '|' + l.variant : ''}${l.light ? '|' + l.light : ''}` : l.kind === 'items' ? `items|${l.type}${l.family ? '|' + l.family : ''}` : l.kind === 'threat' ? `threat|${l.flavour}` : `char|${l.group}|${l.cast}|${l.pose}|${l.face}${l.kit ? '|' + l.kit : ''}`;

export function promptFor(l) {
  if (l.kind === 'ref') return refPrompt(l.cast);
  if (l.kind === 'threat') return [THREATS[l.flavour] || `A menacing creature from a ${l.flavour} world.`,
    'A menacing but all-ages threat for a game thumbnail: a looming pose leaning towards the viewer, upper body, facing slightly left. No gore, no blood.',
    NEUTRAL_LIGHT, THREAT_FRAMING, 'Only the creature, nothing behind it, no text.'].join('\n\n');
  if (l.kind === 'items' && l.family) return [PROPS_FAMILY[l.type]?.[l.family] || PROPS_SUBJECT[l.type], PROPS_LOOK, NEUTRAL_LIGHT].join('\n\n');
  if (l.kind === 'bg' && l.light) return [bgVariant(l)?.subject || BG_SUBJECT[l.flavour] || `A scene ${l.flavour}.`, PLATE_LIGHT[l.light], BG_LOOK].join('\n\n');
  if (l.kind === 'bg') return [bgVariant(l)?.subject || BG_SUBJECT[l.flavour] || `A scene ${l.flavour}.`, castRef(l) ? 'The reference image is a screenshot of the actual level: match its place, buildings, signs, colours and lighting closely, from a wider and more dramatic camera angle.' : '', BRANDS[l.flavour] && !BRANDS[l.flavour].fortnite ? '' : BG_LOOK].filter(Boolean).join('\n\n');
  if (l.kind === 'items') return [PROPS_SUBJECT[l.type] || `Props for a ${l.type} game.`, PROPS_LOOK].join('\n\n');
  const brand = BRANDS[l.group];
  const c = castEntry(l);
  const who = c ? c.desc : brand ? brand.cast : THEMED[l.group];
  if (l.pose === 'silhouette') return [who, POSES.silhouette.prompt, SILHOUETTE_LOOK, FRAMING.replace('Only the bottom edge may cut through the body (at the waist or legs).', 'The feet may be cut by the bottom edge.')].join('\n\n');
  if (l.pose === 'heroic') return [who, c?.ref ? 'The reference image shows exactly what this character looks like: match its shape, colours, outfit and proportions closely, in a new pose. Do not copy the background.' : '', POSES.heroic.prompt, c?.face || '', brand?.look && !brand.fortnite ? brand.look : SERIOUS_LOOK, FRAMING].filter(Boolean).join('\n\n');
  const mood = c?.face
    ? [`Mood: ${FACES[l.face].label.toLowerCase()}.`, c.face, FACES[l.face].body]
    : [FACES[l.face].prompt];
  const ref = c?.refNote && c.ref ? c.refNote : c?.ref ? 'The reference image shows exactly what this character looks like: match its shape, colours, outfit and proportions closely, in a new pose. Do not copy the background.' : '';
  const posePrompt = POSES[l.pose].prompt.replace('{vehicle}', VEHICLE[l.group] || VEHICLE.generic).replace('{kit}', l.kit === 'red' ? 'bright red' : 'bright blue');
  return [who, ref, posePrompt, ...mood, brand?.look || FORTNITE_LOOK, FRAMING].filter(Boolean).join('\n\n');
}

// Framing: a body part running off the edge of the image leaves a hard straight cut once the figure is cut out.
export const FRAMING = 'Framing: the whole figure, including both hands, elbows, any held item, hair and ears, sits fully inside the image with a clear empty margin on the left, right and top. Only the bottom edge may cut through the body (at the waist or legs).';
// Don't name body parts here: listing "wings" made the model give a kraken wings.
export const THREAT_FRAMING = 'Framing: the whole creature, every limb, horn and tail tip, sits inside the image with a clear empty margin of at least a tenth of the width on the left, right and top. Only the bottom edge may cut through the body.';

// Racing vehicles that suit each cast (the driving pose).
export const VEHICLE = {
  generic: 'a chunky go-kart', Vampires: 'a sleek black coffin-shaped hot rod', Dinosaurs: 'a stone-wheeled caveman car',
  Ninjas: 'a shadowy black motorbike', Cyberpunk: 'a glowing neon hover-bike', 'Medieval fantasy': 'a wooden horse-drawn chariot (the horse cropped out of frame)',
  Pirates: 'a small pirate-ship go-kart', 'Fall Guys': 'a bouncy pastel bumper car', LEGO: 'a LEGO race car built from bricks',
};

// ---------- Character lookup with fallbacks. Returns { layer, note } or null.
export function pickChar(pool, flavour, type, hook, { avoid, rnd = Math.random, face: faceOverride, pose: poseOverride } = {}) {
  const pose = poseOverride || TYPE_POSE[type] || 'battle', face = faceOverride || faceForHook(hook), group = castGroupFor(flavour);
  const chars = pool.filter(l => l.kind === 'char' && l.status === 'done' && (!avoid || l.id !== avoid));
  const any = arr => arr.length ? arr[Math.floor(rnd() * arr.length)] : null;
  const g = POSES[pose].group;
  const steps = [
    [l => l.group === group && l.pose === pose && l.face === face, ''],
    [l => l.group === group && POSES[l.pose].group === g && l.face === face, `${group}: nearest pose`],
    [l => l.group === group && l.pose === pose, `${group}: other face`],
    [l => l.group === 'generic' && l.pose === pose && l.face === face, group === 'generic' ? '' : `no ${group} image, generic cast`],
    [l => l.group === 'generic' && l.pose === pose, 'generic cast, other face'],
    [l => l.group === 'generic' && l.face === face, 'generic cast, other pose'],
    [() => true, 'anything'],
  ];
  // Brands never borrow the Fortnite cast unless nothing else exists.
  if (BRANDS[group]) steps.splice(3, 3, [l => l.group === group, `${group}: other pose/face`]);
  for (const [test, note] of steps) { const hit = any(chars.filter(test)); if (hit) return { layer: hit, note, pose, face }; }
  return null;
}

// ---------- Title + pitch text
export const TITLE_WORD = {
  Vampires: 'Vampire', Dinosaurs: 'Dino', 'Sci-fi future': 'Sci-Fi', 'Medieval fantasy': 'Knight', 'Wild West': 'Wild West', Underwater: 'Deep Sea',
  'Space station': 'Orbital', 'After the end': 'Wasteland', 'Ancient Egypt': 'Pharaoh', Pirates: 'Pirate', Cyberpunk: 'Cyber', 'Haunted house': 'Haunted',
  Jungle: 'Jungle', Arctic: 'Frozen', 'Neon city': 'Neon', 'Toy box': 'Toy Box', Kitchen: 'Kitchen', School: 'School', Prison: 'Prison', Circus: 'Circus',
  Superheroes: 'Super', Ninjas: 'Ninja', Zombies: 'Zombie', 'Fairy tale': 'Fairy Tale',
  'Star Wars': 'Galactic', LEGO: 'Brick', TMNT: 'Turtle', 'Fall Guys': 'Bean', 'Squid Game': 'Squid', 'The Walking Dead': 'Walker', 'K-Pop Demon Hunters': 'Demon Hunter',
};
export const TYPE_WORD = {
  'Parkour Obby': 'Obby', Racing: 'Racers', 'Hide and Seek': 'Hide & Seek', 'Murder Mystery': 'Mystery', 'Escape Room': 'Escape', 'Horror Map': 'Horror',
  'Tower Defence': 'Defence', 'Horde Survival': 'Survival', 'Capture the Flag': 'Flag Wars', 'Sports Game': 'Sports', Metroidvania: 'Quest',
  'Open World Adventure': 'Adventure', 'Social Hub': 'Hangout',
};
export const titleFor = (flavour, type) => `${TITLE_WORD[flavour] || flavour} ${TYPE_WORD[type] || type}`;
export function pitchFor(flavour, type, hook, source) {
  const fl = source?.flavours?.find(f => f.name === flavour);
  const phrase = fl ? fl.phrase : `set in the world of ${flavour}`;
  const art = /^[aeiou]/i.test(type) ? 'An' : 'A';
  return `${art} ${type}, ${phrase}. ${hook}.`;
}
