// Taglines (2026-12-04, after image feedback): the words on a thumbnail should sell the feeling, not just name the
// game. "Vampire Boss" is matter of fact; "Cower Before the Lord of Vampires" says what it will feel like. A murder
// mystery says "I Know You're Lying!", not its island name.
// Hand-written lines with slots, picked per island and tone by a stable hash: nothing is generated at spin time.
//   {World}   the flavour's short word (Vampire, Pirate, Brick...)
//   {Villain} the flavour's villain, with "the" (the Lord of Vampires)
// Calm tones keep the island's name (soft style); "Slow and creeping" keeps no text at all.
import { TITLE_WORD } from './thumb-rules.js';

export const VILLAIN = {
  Vampires: 'the Lord of Vampires', Dinosaurs: 'the T-Rex', 'Sci-fi future': 'the Robot Overlord', 'Medieval fantasy': 'the Dragon',
  'Wild West': 'the Outlaw Gang', Underwater: 'the Kraken', 'Space station': 'the Alien', 'After the end': 'the Wasteland Warlord',
  'Ancient Egypt': 'the Mummy King', Pirates: 'the Ghost Captain', Cyberpunk: 'the Mega-Mech', 'Haunted house': 'the Ghost',
  Jungle: 'the Giant Snake', Arctic: 'the Yeti', 'Neon city': 'the Rogue Robot', 'Toy box': 'the Jack-in-the-Box',
  Kitchen: 'the Spaghetti Monster', School: 'the Head Teacher', Prison: 'the Warden', Circus: 'the Ringmaster',
  Superheroes: 'the Supervillain', Ninjas: 'the Shadow Master', Zombies: 'the Zombie King', 'Fairy tale': 'the Big Bad Wolf',
  'Star Wars': 'the Droid Army', LEGO: 'the Skeleton King', TMNT: 'the Mutant Rhino', 'Fall Guys': 'the Big Bean',
  'Squid Game': 'the Guards', 'The Walking Dead': 'the Walkers', 'K-Pop Demon Hunters': 'the Demon King',
};

// Per picture mood: lines per game type, then a fallback per family of game types.
const FAM = {
  'Box Fight': 'fight', 'Zone Wars': 'fight', 'Red vs Blue': 'fight', 'Gun Game': 'fight', 'Capture the Flag': 'fight',
  Deathrun: 'speed', 'Parkour Obby': 'speed', Racing: 'speed', 'Sports Game': 'speed',
  'Prop Hunt': 'sneak', 'Hide and Seek': 'sneak', Infection: 'sneak', 'Murder Mystery': 'sneak', 'Horror Map': 'sneak', 'Escape Room': 'sneak', Heist: 'sneak',
  Tycoon: 'build', Simulator: 'build', 'Tower Defence': 'build',
  'Boss Fight': 'battle', 'Horde Survival': 'battle',
  Metroidvania: 'explore', 'Open World Adventure': 'explore', 'Social Hub': 'explore',
};
export const TAGLINES = {
  wild: {
    'Boss Fight': ['Bonk {Villain}!', 'Epic {World} Boss Fight!'],
    'Murder Mystery': ['Who Did It?!', 'It Was HIM!'],
    'Prop Hunt': ["I'm a Bin Now", 'Spot the Fake!'],
    'Red vs Blue': ['Blue vs Red!', 'Pick a Side!'],
    'Social Hub': ['Party Time!', 'Everyone In!'],
    Heist: ['Grab It and Run!'],
    'Capture the Flag': ['Steal Their Flag!'],
    fight: ['Total Chaos!', 'Last One Standing!'], speed: ['Full Send!', 'Faster!!'], sneak: ['Run!!', 'Found You!'],
    build: ['Bigger! Better!'], battle: ['Way Too Many!'], explore: ['Go Anywhere!', 'Explore Everything!'],
  },
  serious: {
    'Boss Fight': ['Cower Before {Villain}', 'Epic {World} Boss Fight', 'Only Legends Beat {Villain}'],
    'Horde Survival': ['Hold the Line', 'They Never Stop Coming', 'Last Stand Against {Villain}'],
    'Tower Defence': ['Nothing Gets Through', 'Defend to the Last'],
    'Murder Mystery': ["I Know You're Lying!", "It's Him or Me!", 'Trust No One'],
    'Escape Room': ['No Way Out?', 'The Clock Is Ticking'],
    Heist: ['One Shot. No Mistakes.', 'The Perfect Heist'],
    'Horror Map': ['Survive the Night', 'Do Not Look Back'],
    Infection: ["Don't Get Infected", 'Trust No One'],
    'Prop Hunt': ['Hide or Be Found'], 'Hide and Seek': ['Find Me If You Can'],
    'Red vs Blue': ['Pick a Side'], 'Capture the Flag': ['Take Their Flag'], 'Zone Wars': ['The Zone Shows No Mercy'], 'Gun Game': ['Every Gun. One Winner.'],
    Deathrun: ['Only 1% Finish'], 'Parkour Obby': ['Can You Reach the Top?'], Racing: ['Win or Wreck'], 'Sports Game': ['Win It All'],
    Tycoon: ['Build an Empire'], Simulator: ['Become Unstoppable'],
    Metroidvania: ['Go Deeper'], 'Social Hub': ['Join the Crew'],
    fight: ["Let's End This!", 'Winner Takes All', 'Only One Walks Away'], speed: ["Prove You're the Fastest"], sneak: ['Trust No One'],
    build: ['Rise to the Top'], battle: ['Face {Villain}'], explore: ['Your Legend Starts Here', 'A World Awaits'],
  },
  dread: {
    'Horror Map': ['Survive the Night', "Don't Turn Around", 'It Knows You\'re Here'],
    'Boss Fight': ['{Villain} Awakens'], 'Horde Survival': ['They Come at Night'],
    Infection: ["Don't Let Them Touch You"], 'Hide and Seek': ["Don't Make a Sound"], 'Prop Hunt': ["Don't Move"],
    'Murder Mystery': ['One of Us Is Lying'], 'Escape Room': ['The Door Just Locked'], Heist: ['Someone Is Coming'],
    fight: ['Something Is Hunting You'], speed: ["Don't Look Back"], sneak: ['Something Is Watching'],
    build: ['Something Is Wrong Here'], battle: ['{Villain} Is Coming'], explore: ['Something Is Out There'],
  },
  // Deadpan: the words are as flat as the face, against a madcap picture.
  straight: {
    'Boss Fight': ['Just Another Tuesday', 'Oh. {Villain} Again.'], 'Horde Survival': ['This Again.', 'Busy Day.'],
    Tycoon: ['Business Is Fine.'], Racing: ['Mildly Fast.'], 'Murder Mystery': ['It Was Probably Him.'], 'Escape Room': ['Door Seems Locked.'],
    'Horror Map': ['Bit Spooky, I Guess.'], 'Social Hub': ['A Normal Party.'], Deathrun: ['Only Slightly Deadly.'],
    fight: ["Fine. Let's Fight."], speed: ['Quite Fast, Apparently.'], sneak: ['Nothing to See Here.'],
    build: ['It\'s Going Fine.'], battle: ['Could Be Worse.'], explore: ['Some Places. You Can Go.'],
  },
};
const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// The tagline for a spin, or null when the mood keeps the island name (calm).
// promise = the old number line ("WAVE 99", "ONLY 1% FINISH"), kept for loud and fast tones where it exists.
export function taglineFor(flavour, type, tone, mood, promise) {
  if (mood === 'calm') return null;
  if (mood === 'wild' && promise) return promise;
  const T = TAGLINES[mood] || TAGLINES.serious;
  const list = T[type] || T[FAM[type] || 'fight'];
  const line = list[hash(`${flavour}|${type}|${tone}`) % list.length];
  return line.replaceAll('{World}', TITLE_WORD[flavour] || flavour).replaceAll('{Villain}', VILLAIN[flavour] || 'the Boss')
    .replace(/^the /, 'The ');
}
