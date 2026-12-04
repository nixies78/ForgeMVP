// Brand-toolkit cast (2026-12-04): official Fortnite outfit renders from Epic's brand toolkit, which the user says are
// approved to use. The files are in data/toolkit/ as delivered; data/cast-refs/tk-*.png are downsized copies sent to the
// model as reference images. Near-duplicates were left out (nine more of the same #14 football kit, two more
// copies of the default soldier, Jelli with a weapon, the grey team-colour versions).
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const tk = (file, desc) => ({ file, desc, toolkit: true });

export const TOOLKIT = {
  'Funk Ops': tk('FN 01 Outfit (Funk Ops)(New Glasses).png', 'Funk Ops from Fortnite: a disco dancer with an afro, gold-rimmed glasses and a sparkly pink-and-purple outfit with gold details.'),
  'Merry Marauder': tk('FN 01 Outfit (Merry Marauder).png', 'Merry Marauder from Fortnite: a gingerbread-man warrior, brown gingerbread body with white icing trim, red gumdrop buttons and a candy-cane strap.'),
  'Skull Trooper': tk('FN 01 Outfit (Skull Trooper).png', 'Skull Trooper from Fortnite: a black bodysuit printed with a white skeleton and a white skull mask.'),
  'Gold Mask': tk('FN 03 Outfit (Highland Warrior).png', 'A Fortnite outfit: a fighter with a golden horned demon mask and dark armour straps.'),
  Dynamo: tk('FN 05 Outfit (Dynamo).png', 'Dynamo from Fortnite: a masked wrestler in a white-and-red patterned bodysuit with red boots.'),
  'Masked Fury': tk('FN 05 Outfit (Masked Fury).png', 'Masked Fury from Fortnite: a muscular luchador with a patterned wrestling mask, bare arms and white patterned trousers.'),
  Maverick: tk('FN 05 Outfit (Maverick)(No Helmet).png', 'Maverick from Fortnite: a dark-haired man in a black-and-white jacket and dark trousers.'),
  'Spider Knight': tk('FN 06 Outfit (Spider Knight).png', 'Spider Knight from Fortnite: a knight in spiky dark-silver armour with a tattered grey tabard.'),
  'Tender Defender': tk('FN 06 Outfit (Tender Defender).png', 'Tender Defender from Fortnite: a chicken mascot head and feathered top with red tights and a belt.'),
  Fishstick: tk('FN 07 Outfit (Fishstick).png', 'Fishstick from Fortnite: an orange fish-headed man with big round eyes, a tan knit cap and a teal sleeveless jumpsuit.'),
  'Frozen Red Knight': tk('FN 07 Outfit (Frozen Red Knight).png', 'Frozen Red Knight from Fortnite: a knight in icy, translucent blue armour.'),
  Lace: tk('FN 07 Outfit (Lace).png', 'Lace from Fortnite: a punk girl with purple pigtails and a bunny-ear headband, a black skirt and striped tights.'),
  'Red-Nosed Ranger': tk('FN 07 Outfit (Red-nosed Ranger).png', 'Red-Nosed Ranger from Fortnite: a soldier with reindeer antlers and a red nose, a green scarf and red trousers.'),
  'Slushy Soldier': tk('FN 07 Outfit (Slushy Soldier).png', 'Slushy Soldier from Fortnite: a snowman head with a little top hat, a red-and-blue knitted jumper and blue trousers.'),
  Bachii: tk('FN 09 Outfit (Bachii).png', 'Bachii from Fortnite: a woman with a black bob and a face mask, in a pink-and-grey bodysuit.'),
  Flare: tk('FN 09 Outfit (Flare)(No Glow).png', 'Flare from Fortnite: a man with teal hair, a black-and-white jacket with yellow trim and black trousers.'),
  'Sgt. Sigil': tk('FN 09 Outfit (Sgt. Sigil)(Yellow).png', 'Sgt. Sigil from Fortnite: a yellow T-shirt, a yellow beanie and camo trousers.'),
  'Signature Sniper': tk('FN 09 Outfit (Signature Sniper)(Cobra).png', 'Signature Sniper from Fortnite: a bright green T-shirt and green cap with black trousers.'),
  Tsuki: tk('FN 09 Outfit (Tsuki).png', 'Tsuki from Fortnite: a woman with a high black bun, a white jacket and a short black skirt.'),
  Fennix: tk('FN 10 Outfit (Fennix).png', 'Fennix from Fortnite: a fox-person with orange fur in green-and-brown adventure gear.'),
  'Dark Tricera Ops': tk('FN 11 Outfit (Dark Tricera Ops)(Purple) .png', 'Dark Tricera Ops from Fortnite: a dark purple suit with a horned dinosaur hood.'),
  Jelli: tk('FN 11 Outfit (Jelli)(No Weapon).png', 'Jelli from Fortnite: a glossy purple-to-blue jelly creature with tentacle hair.'),
  'Smoke Dragon': tk('FN 11 Outfit (Smoke Dragon).png', 'Smoke Dragon from Fortnite: a purple ninja with a pink dragon mask and a sword on the back.'),
  Snuggs: tk('FN 11 Outfit (Snuggs).png', 'Snuggs from Fortnite: a dark bear-head costume with a black jacket and a pink heart on the chest.'),
  Aura: tk('FN 12 Outfit (Aura)(Winter Hunter).png', 'Aura from Fortnite: a blonde woman in a red jumper, brown trousers and yellow boots.'),
  Bonehead: tk('FN 12 Outfit (Bonehead).png', 'Bonehead from Fortnite: a red hood over a blue skull mask, a black jacket and trousers.'),
  'Crimson Elite': tk('FN 12 Outfit (Crimson Elite).png', 'Crimson Elite from Fortnite: a bald man in a black tactical outfit with red details.'),
  'Llion': tk('FN 12 Outfit (LLion).png', 'Llion from Fortnite: a llama-head mask lined with neon green, on a black suit with neon green straps.'),
  Slurpentine: tk('FN 12 Outfit (Slurpentine) .png', 'Slurpentine from Fortnite: a woman with glowing blue hair and a respirator, in a dark blue suit.'),
  Darkheart: tk('FN 13 Outfit (Darkheart) .png', 'Darkheart from Fortnite: a purple-skinned horned demon woman in a long purple dress.'),
  'Rally Raider': tk('FN 13 Outfit (Rally Raider)(Unmasked).png', 'Rally Raider from Fortnite: a woman with pink-streaked hair and a spiky black leather jacket.'),
  Sizzle: tk('FN 13 Outfit (Sizzle) .png', 'Sizzle from Fortnite: a fast-food mascot with a burger-bun helmet and a striped orange top.'),
  'Crossbar Crusher': tk('FN 14 Outfit (Crossbar Crusher) .png', 'Crossbar Crusher from Fortnite: an American-football player in a blue-and-pink number 14 kit and helmet.'),
  Firebrand: tk('FN 14 Outfit (Firebrand).png', 'Firebrand from Fortnite: a woman with red-and-black hair in a white-and-blue bodysuit.'),
  Pitstop: tk('FN 14 Outfit (Pitstop) .png', 'Pitstop from Fortnite: a racing driver in a purple-and-black race suit and a black helmet.'),
  'Rookie Spitfire': tk('FN 14 Outfit (Rookie Spitfire).png', 'Rookie Spitfire from Fortnite: a broad, muscular man in tan camo gear and a scarf.'),
  'Vanguard Banshee': tk('FN 14 Outfit (Vanguard Banshee) .png', 'Vanguard Banshee from Fortnite: a woman in an orange tank top and grey combat trousers.'),
  'Vintage Ramirez': tk('FN 14 Outfit (Vintage Ramirez) .png', 'Ramirez from Fortnite: a woman in a green tank top and camo trousers.'),
  'Wildstreak One': tk('FN 14 Outfit (Wildstreak One) .png', 'Wildstreak One from Fortnite: a red-haired woman in a navy tank top and dark trousers.'),
  'Captain Carlos': tk('FN 20 Outfit (Captain Carlos).png', 'Captain Carlos from Fortnite: a bearded man in a green jacket and brown trousers.'),
  Jonesy: tk('FN 20 Outfit (Jonesy the Secondst).png', 'Jonesy from Fortnite: the default soldier with short blond hair, a green jacket and brown combat trousers.'),
};
const FG_FACE = 'A Fall Guys bean face: two big round black eyes with white highlights and a simple cartoon mouth; no nose, no eyebrows, no teeth unless the mouth is wide open. Show the mood with the eyes, mouth and a lot of wobbly body language.';
const fg = (file, desc) => ({ file, desc, face: FG_FACE, faceMoves: true, toolkit: true });
export const FALL_GUYS = {
  'Blue Bean': fg('Blue_Standard.0009.png', 'A Fall Guys bean in plain sky blue.'),
  'Crown Bean': fg('PinkWithCrown_Standard.0010.png', 'A pink Fall Guys bean wearing a little gold crown.'),
  'Sporty Bean': fg('Sports_Standard.0009.png', 'A pink Fall Guys bean in a teal-and-pink sporty tracksuit with a headband.'),
  'Sprinkles Bean': fg('Sprinkles_MovieStar_Standard.0012.png', 'An orange Fall Guys bean covered in blue sprinkles.'),
};
for (const [n, c] of [...Object.entries(TOOLKIT), ...Object.entries(FALL_GUYS)]) c.ref = `tk-${slug(n)}.png`;
export const TOOLKIT_CAST = { ...TOOLKIT, ...FALL_GUYS };

// Brands with no usable official art: Fortnite characters in a setting that only hints at the theme, with no
// brand elements (no lightsabers, Stormtroopers, pink guards with shape masks, Walkers).
export const SAFE_SETTING = {
  'Star Wars': 'a dusty desert frontier planet in a far-off galaxy: domed sandstone huts, rusty spaceships parked on landing pads, two suns low in an orange sky, all original sci-fi designs',
  'Squid Game': 'a huge, eerie game-show arena of bright childhood playground games: pastel walls, giant toy-like props, a painted maze of stairs, spotlights and a huge countdown light, all original designs (no dolls, no masked guards)',
  'The Walking Dead': 'a spooky abandoned small town at dusk: overgrown streets, crashed cars, boarded-up windows, thick fog and distant shuffling cartoon zombies, all-ages',
};
export const SAFE_THREAT = {
  'Star Wars': 'A giant original battle robot with glowing red eyes and heavy arms, not from any film.',
  'Squid Game': 'A giant swinging wrecking ball painted like a toy, swooping across the arena.',
  'The Walking Dead': 'A shambling horde of goofy cartoon zombies, all-ages, no gore.',
  TMNT: 'A huge slimy sewer mutant made of green ooze, arms raised.',
  'K-Pop Demon Hunters': 'A giant shadowy demon with glowing purple eyes looming over the city.',
};
// Brands whose official character renders may only be laid on top, unchanged: the model draws the scene with no
// characters in it, and the renders are composited over it (thumbs.mjs).
export const OVERLAY_FLAVOURS = ['K-Pop Demon Hunters', 'TMNT'];
export const OVERLAY_SETTING = {
  TMNT: 'a big-city street at night: brick buildings with fire escapes and water towers, a glowing diner sign with a striped awning, street lamps, steam rising from a manhole, a starry purple sky',
  'K-Pop Demon Hunters': 'a glittering city at night: a big concert stage with neon pink and purple lights, glowing shop signs with no readable words, tall towers behind',
};
