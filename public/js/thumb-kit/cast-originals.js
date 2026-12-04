// Original cast (2026-12-04). Fortnite's rules let a thumbnail use Epic-owned assets made available in UEFN, but
// not recreated ones, and partner brands allow only their provided assets, unchanged. An AI-drawn Peely, Jonesy or
// Mandalorian is a recreation. So every character the images draw is an original design made for this tool, in a
// stylised game-art look, with its own reference picture (data/cast-refs/orig-<slug>.png, drawn once by the tool).
// Brand flavours get no AI-drawn image at all: their thumbnails use official artwork (ref-inbox.html, section 2).

const orig = (desc) => ({ desc, original: true });
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// The regulars: mixed in with the brand-toolkit Fortnite outfits on every flavour that has no costume of its own.
// Kofi, Bao, Tusk, Toastie, Gearbox, Ozzie, Rosa and Moose were cut on 2026-12-04 (user review). A wide mix of shapes, ages and species,
// so the same faces stop repeating.
export const ORIGINAL_REGULARS = {
  Sasha: orig('Sasha: a tall young woman with a long red braid, freckles, an orange bomber jacket, a grey tank top, olive cargo trousers and chunky boots.'),
  Mina: orig('Mina: a small, energetic teenage girl with a black bob and one blue streak, a bright yellow raincoat, big over-ear headphones round her neck and red wellies.'),
  Rocco: orig('Rocco: a big bearded man with a round belly, a red check flannel shirt with rolled sleeves, a grey beanie, jeans and work boots.'),
  Priya: orig('Priya: an athletic young woman with a high dark ponytail, a purple and white track jacket, black leggings and neon-green running shoes.'),
  Theo: orig('Theo: a lanky young man with messy sandy hair, round glasses, a green knitted cardigan over a striped shirt, brown chinos and a satchel.'),
  Nova: orig('Nova: a confident woman with short spiky white hair, star-shaped earrings, a silver puffer jacket, a black turtleneck and silver trainers.'),
  Dex: orig('Dex: a skater boy with a backwards red cap, an oversized black T-shirt with a lightning-bolt print, baggy shorts, knee pads and a scuffed skateboard.'),
  Luna: orig('Luna: a calm young woman with long dark purple hair, a silver crescent-moon pendant, a long black coat and purple boots.'),
};

// Costumes for the themed flavours: three each, so they take turns.
export const ORIGINAL_THEMED = {
  Pirates: {
    'Captain Marlow': orig('Captain Marlow: a swaggering woman pirate captain with a black tricorn hat with a red feather, curly auburn hair, a long blue coat with gold buttons and a sash.'),
    'Old Barnacle': orig('Old Barnacle: a stout old pirate with a big white beard, a striped shirt, a red bandana, a wooden peg leg and a small green parrot on his shoulder.'),
    'Skip': orig('Skip: clearly a pirate, a scrappy young cabin hand with a mop of black hair, a loose white shirt, rolled-up brown trousers, bare feet and a too-big captain\'s hat.'),
  },
  Dinosaurs: {
    'Rory': orig('Rory: a kid dinosaur fan in a green explorer vest, a striped T-shirt and shorts, wearing a big homemade cardboard dinosaur-head helmet with painted teeth and googly eyes, and a stuffed-sock tail tied on with string.'),
    'Dr. Fern': orig('Dr. Fern: a palaeontologist with a sun hat, round glasses, a khaki shirt with many pockets, a brush and a magnifying glass on her belt.'),
    'Clawdia': orig('Clawdia: a friendly blue-and-teal raptor-person (raptor head and tail, upright, human-like arms) in a red explorer\'s scarf.'),
  },
  Vampires: {
    'Count Velvet': orig('Count Velvet: a tall, elegant vampire gentleman with silver-streaked black hair, pale grey skin, a deep purple velvet cape with a high collar and a gold brooch.'),
    'Nyx': orig('Nyx: a young vampire girl with a short black bob, pale lilac skin, a black hoodie with small bat wings sewn on the back and red trainers.'),
    'Fangs': orig('Fangs: a round, fluffy bat-person with huge ears, big soft wings, a tiny bow tie and a sweet grin with two small fangs.'),
  },
  Ninjas: {
    'Kaze': orig('Kaze: a masked ninja in a deep red outfit with black wrappings, a white headband and a short sword on the back.'),
    'Hana': orig('Hana: a nimble ninja with a long black ponytail, a teal and black outfit with cherry-blossom details, and a folded fan at her belt.'),
    'Master Ito': orig('Master Ito: a small, wise old ninja master with a long white beard, bushy eyebrows, a grey robe and a wooden walking staff.'),
  },
  Superheroes: {
    'Voltage': orig('Voltage: an original superhero in a green and yellow suit with a zig-zag pattern down one side, a short yellow cape and a green domino mask. No chest emblem.'),
    'Starling': orig('Starling: an original superheroine in a purple and silver suit with a flowing lilac cape, silver boots and a silver visor. No chest emblem.'),
    'Big Mo': orig('Big Mo: a huge, friendly superhero strongman in an orange and navy suit with a wide belt, wrist guards and a mask that covers only the eyes. No chest emblem.'),
  },
  Zombies: {
    'Stitch': orig('Stitch: a goofy cartoon zombie with green skin, messy hair, a torn red T-shirt and one sock missing, more silly than scary.'),
    'Granny Groan': orig('Granny Groan: a cartoon zombie grandmother with pale green skin, a grey bun, a tattered knitted shawl and fluffy slippers, goofy rather than scary.'),
    'Chomp': orig('Chomp: a big, clumsy cartoon zombie in a torn football kit with a lopsided grin, green skin and patched-up trainers, goofy rather than scary.'),
  },
  'Medieval fantasy': {
    'Sir Bramble': orig('Sir Bramble: a knight in polished silver armour with a green plume on the helmet, a green-and-white tabard with a leaf crest and a round shield.'),
    'Wren': orig('Wren: a hooded archer in a forest-green cloak, a brown leather jerkin, a quiver of arrows and a longbow.'),
    'Old Merrin': orig('Old Merrin: a wizard with a long grey beard, a starry midnight-blue robe, a crooked pointed hat and a gnarled wooden staff with a glowing tip.'),
  },
  'Wild West': {
    'Sheriff June': orig('Sheriff June: a sheriff with a wide cream cowboy hat, a brown leather waistcoat with a star badge, a blue shirt and dusty boots.'),
    'Dusty': orig('Dusty: a lanky drifter in a striped poncho, a battered brown hat, a red bandana round the neck and spurs on the boots.'),
    'Pa Nugget': orig('Pa Nugget: an old gold prospector with a huge grey moustache, dungarees, a pickaxe over one shoulder and a tin pan.'),
  },
  'Ancient Egypt': {
    'Queen Neferi': orig('Queen Neferi: a pharaoh queen with a striped blue-and-gold headdress, gold collar and arm cuffs, a white linen dress and a golden staff.'),
    Tess: orig('Tess: a tomb explorer with a pith helmet, a sand-coloured shirt and shorts, a coil of rope, a torch and a satchel of maps.'),
    'Anok': orig('Anok: a tall jackal-headed temple guard (black jackal head, gold eyes) in gold-trimmed armour with a spear.'),
  },
  'Sci-fi future': {
    'Captain Vega': orig('Captain Vega: a space pilot in a white and orange flight suit with mission patches, a helmet under one arm and short curly hair.'),
    Lumi: orig('Lumi: a sleek friendly android with a smooth white face plate, glowing cyan eyes, white panelled body and blue light strips.'),
    'Blip': orig('Blip: a SHORT, round-bodied green alien, half the height of a person, with three eyes on stalks, four arms and a tiny silver jumpsuit.'),
  },
  Cyberpunk: {
    'Glitch': orig('Glitch: a hacker with a split pink-and-black haircut, a glowing magenta visor, a cropped black jacket with neon trim and fingerless gloves.'),
    'Jett': orig('Jett: a street racer in a glossy yellow jacket with glowing blue lines, a racing helmet with a dark visor pushed up, and cargo trousers.'),
    'Ironjaw': orig('Ironjaw: a big cyborg brawler with a chrome jaw, one glowing red robotic arm, a sleeveless denim vest and a mohawk.'),
  },
  Circus: {
    'Madame Maribel': orig('Madame Maribel: a ringmaster with a tall red top hat, a red and gold tailcoat, white gloves and a long black cane.'),
    'Flip': orig('Flip: a young acrobat in a sparkly blue leotard with silver stars, a high bun and tumbling shoes.'),
    'Bruno': orig('Bruno: a circus strongman with a curly black moustache, a striped red-and-white one-piece, and a huge barbell over one shoulder.'),
  },
};

// Every original, with its reference picture file.
export const ORIGINAL_CAST = Object.fromEntries([
  ...Object.entries(ORIGINAL_REGULARS),
  ...Object.values(ORIGINAL_THEMED).flatMap(o => Object.entries(o)),
].map(([name, c]) => [name, { ...c, ref: `orig-${slug(name)}.png` }]));
export const originalRefFile = name => ORIGINAL_CAST[name]?.ref;

// The prompt for an original's reference picture.
export const refPrompt = name => [
  // 2026-12-04: the first sheets read as Pixar (big heads, soft round faces, film lighting). This aims at the look
  // of a battle-royale outfit render: the art style only, never an existing outfit.
  'A character reference picture for an ORIGINAL video game character, drawn in the Fortnite art style: like an outfit render in a battle-royale item shop.',
  'Style: stylised game-hero proportions with slightly oversized hands and feet and a smallish head, NOT a big-headed animated-film look. Keep exactly the body shape the description gives: a big, round, chubby, stocky, short or lanky character stays that shape (battle-royale outfits come in every build); only an ordinary build becomes tall and athletic. A confident, slightly cocky expression with a smirk, sharp angular features, defined jaw and cheekbones, smaller eyes than a cartoon. Clean hand-painted matte materials with simple bold colour blocks, crisp edges, and small outfit details (stitching, buckles, worn edges) that suit the character. The description always wins: keep every part of the costume, the species, the number of arms and the size it gives, and add no armour, pads or military gear it does not mention. Bright saturated colours, strong rim light and crisp shadows, not soft film lighting.',
  ORIGINAL_CAST[name].desc,
  'One character only, full body from head to feet, in a confident game-hero stance (weight on one leg, one hand on the hip or relaxed at the side), front three-quarter view, centred, on a plain pure white background.',
  'This is a brand-new design. It must not look like any existing Fortnite outfit, or any character from a film, comic, TV show, book or other game. No logos, no emblems from existing brands, no text, no weapons pointed anywhere.',
].join('\n\n');

// Flavours whose thumbnails never use AI-drawn characters or brand-styled scenes: the partner brands, plus Fall Guys,
// whose characters are Epic-owned but only usable as UEFN provides them. They use official artwork instead.
// 2026-12-04 (second pass): every flavour gets pictures again. Brands either use the toolkit cast in a safe setting
// or have their official renders laid on top unchanged (cast-toolkit.js).
export const NO_AI_FLAVOURS = [];
