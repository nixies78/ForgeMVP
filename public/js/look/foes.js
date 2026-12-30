/**
 * foes.js - the enemies with a picture, for "Who you fight". The words for the first twelve are in monster-kinds.js; the rest are here.
 *   pic   concepts/_media/enemies/<pic>.webp: Forge's own quick AI drawings, not final art
 *   from  the lowest age rating it is offered at
 */
import { MONSTERS } from '../monster-kinds.js';

export const FOE_DIR = 'concepts/_media/enemies';
const PIC = { zombies: 'zombies', skeletons: 'skeletons', vampires: 'vampires', werewolves: 'werewolves', demons: 'demons', 'orcs-goblins': 'goblins', dragons: 'dragons', dinosaurs: 'dinosaurs', aliens: 'aliens', 'giant-monsters': 'giants', robots: 'robots', wolves: 'wildlife' };
const foe = (id, label, text, does, job, from = 3, people = false) => ({ id, pic: id, label, text, does, job, from, people });

export const FOES = [
  ...MONSTERS.map((m) => ({ ...m, pic: PIC[m.id] })).filter((m) => m.pic),
  foe('knights', 'Knights', 'Armoured foot soldiers with shields and helmets that hide their faces, all in the same colours.', 'Block with a shield, then swing', 'tough', 3, true),
  foe('bandits', 'Bandits', 'Hooded thieves in patched leather and scarves, each carrying something they stole.', 'Rush you from two sides', 'fast', 3, true),
  foe('wizards', 'Wizards', 'Robed magic users with glowing hands and faces half in shadow.', 'Stay back and throw spells', 'shooter', 3, true),
  foe('ghosts', 'Ghosts', 'Pale floating spirits with trailing edges, a little see-through, and dark hollow eyes.', 'Drift through walls towards you', 'sneak', 3),
  foe('minotaurs', 'Minotaurs', 'Huge bull-headed fighters with broad shoulders, thick horns and a heavy axe.', 'Lower their heads and charge', 'tough', 7),
  foe('mutants', 'Mutants', 'Lumpy, uneven creatures with too many arms and patchy skin, from an experiment gone wrong.', 'Grab at you from every side', 'grunt', 12),
  foe('spiders', 'Giant spiders', 'Spiders the size of a dog with thick legs, a patterned back and a cluster of small shiny eyes.', 'Drop down and scuttle at you', 'fast', 7),
  foe('slimes', 'Slimes', 'Wobbling blobs of see-through jelly with a simple face and things floating inside.', 'Hop at you, then split in two', 'grunt', 3),
  foe('elementals', 'Rock golems', 'Walking piles of stone held together by a light in the chest, slow and very heavy.', 'Slam the ground around them', 'tough', 3),
  foe('fire', 'Fire spirits', 'Living flames shaped like small people, brighter at the head and hands.', 'Leave a burning trail', 'shooter', 3),
  foe('ice', 'Ice spirits', 'Sharp, pale figures made of ice, with cold mist falling from their arms.', 'Slow you down when they touch you', 'shooter', 3),
  foe('soldiers', 'Soldiers', 'Modern troops in matching kit and helmets, moving in small groups.', 'Take cover and shoot in bursts', 'shooter', 12, true),
  foe('future', 'Future soldiers', 'Armoured troopers with smooth helmets, glowing seams and strange weapons.', 'Advance together behind shields', 'shooter', 7, true),
  foe('heavies', 'Heavy gunners', 'Very large fighters in thick armour with a weapon nobody else could lift.', 'Walk forward and never stop firing', 'tough', 12, true),
  foe('thugs', 'Street thugs', 'Rough gang members in jackets with the same badge, ready for trouble.', 'Come at you two at a time', 'grunt', 12, true),
  foe('mechs', 'Mechs', 'Two-legged war machines with a cockpit, thick arms and scuffed paint.', 'Stomp in and fire rockets', 'tough', 7),
  foe('vehicles', 'Tanks and turrets', 'Armoured vehicles and fixed guns that turn slowly to follow you.', 'Aim for a moment, then fire', 'tough', 7),
  foe('helis', 'Attack helicopters', 'Low-flying helicopters with a searchlight and a gun under the nose.', 'Circle above and sweep the ground', 'flyer', 7),
  foe('bear', 'Bears', 'Big, shaggy bears with heavy paws and small, angry eyes.', 'Rear up, then charge', 'tough', 3),
  foe('rats', 'Giant rats', 'Scruffy rats as big as a cat, with long tails and yellow teeth.', 'Swarm you in large packs', 'grunt', 3),
  foe('bats', 'Bats', 'Ragged bats with wide wings and big ears, in a dark flapping cloud.', 'Dive at your head and fly off', 'flyer', 3)
];
