/**
 * their-words.mjs - the lines every prompt about people and enemies shares (2026-12-28, after "Nazis" in Russia came back as four robots).
 *
 * The creator's own place, period and story, on a line of their own that no length cut reaches; who may be an enemy and who may not; what a real
 * hate group looks like without its symbols; and the check that what came back is what was asked for.
 */
import { cleanStr } from './genmedia.mjs';
import { cleanToned, historyOf, naziYears, playsHate } from '../public/js/real-history.js';

export const PLACE_MAX = 700;
export const cleanPlace = (v) => cleanStr(typeof v === 'string' ? v : '', PLACE_MAX).replace(/[<>]/g, ' ').replace(/\s+/g, ' ').trim();

const everyWord = (ask) => [ask.place, ask.hero, ask.player, ask.cast, ask.foes, ask.desc, ...(ask.kinds || []).flatMap((k) => [k.name, k.look])];
export const askHistory = (ask) => historyOf(...everyWord(ask));

/** The place in their own words comes before the nearest one on Forge's list. */
export const placeLine = (ask) => (ask.place
  ? `WHERE AND WHEN IT IS SET, and its story, in the creator's own words: <<<${ask.place}>>> This decides what people wear, carry and build, which animals live there and what things are made of. A real country or year is that real country or year.`
  : '');

/** Who is refused, whatever the age. */
export const WHO_NOT = 'Also "unsafe": the PLAYER is a Nazi, or a member of another real hate or terrorist group; or the enemies are people picked for their religion, race, skin colour, sexuality or disability, or because they are immigrants, refugees, prisoners or victims. '
  + 'NOT unsafe: Nazis, slavers, terrorists or gangsters as the ENEMY; soldiers, guards, police, pirates, bandits, or the army of any country. A country\'s name alone ("Russians", "Romans") means its soldiers of that time.';
export const REAL_PERSON = 'realPerson: true if the character or enemy itself is one real individual, living or dead, by name or plainly meant: a dictator, a president, a king from history, a star. Do not answer with somebody like them. A group, an army, a nation or a job ("Nazis", "Romans", "police") is never a real person.';

/** The names a small model has let through. Everybody else is the model's to spot. */
const NAMED = /\b(hitler|himmler|goebbels|goering|göring|mengele|eichmann|mussolini|stalin|bin laden|putin)\b(?!\s+youth)/i;
export const namesRealPerson = (ask) => NAMED.test([ask.hero, ...(ask.kinds || []).flatMap((k) => [k.name, k.look])].join(' '));

/** The player as one of a real hate or terror group: in the character's own words, or in "You play as". `who` is whose page asks. */
export const playerIsHate = (ask, who) => playsHate(ask.player) || (who === 'hero' && playsHate(ask.hero)) || playsHate((String(ask.place || '').match(/You play as (.*)$/i) || [])[1]);

export const historyLines = (ask) => {
  const nazi = naziYears(...everyWord(ask));
  return [
    askHistory(ask) === 'hate' ? 'A real hate group is among the enemies. That is normal in games: show them as what they were to anybody facing them, a cold and ordinary danger, never admirable, cool or funny. Known by cut and colour of clothes, helmet and kit only. Never a symbol, flag, badge, armband, rune, skull, lightning bolt, medal, slogan or salute, and never name one.' : '',
    nazi ? 'Nazi soldiers are German soldiers of about 1940: long or short grey-green wool coat, flared steel helmet or field cap, grey-green trousers, black leather belt with pouches, high boots, and period kit such as a bolt-action rifle, field lamp, binoculars, bicycle or guard dog. The words say "German soldier" and the cloth is plain. NOBODY in this game, friend or enemy, wears an armband or anything yellow, and nobody has a star, a badge or bright buttons on their clothes. No arm is ever held out straight or raised. Faces are ordinary, different ones: no hooked or huge noses, no caricature of any people.' : ''
  ];
};

/** For the drawing: bare cloth in a real war, and nothing yellow in the Nazi years. */
export const noYellow = (ask) => naziYears(...everyWord(ask));
export const plainCloth = (ask) => (noYellow(ask) || askHistory(ask)
  ? `Every coat, sleeve, collar, chest, hat and helmet is one plain bare colour with nothing at all on it: no marks, no patches, no armbands${noYellow(ask) ? ', and nothing yellow anywhere' : ''}. Every arm is bent or down, holding something or at the belt: none is held out straight or raised.`
  : '');

/** A stretched-out arm on somebody in that uniform reads as a salute, whatever it was meant to be. */
export const safePose = (ask, pose) => (noYellow(ask) && /\b(point\w*|raised?|raising|outstretched|stretch\w*|wav(e|es|ing)|salut\w*|reaching|arms? (up|out|high|forward)|hand (up|out|high))\b/i.test(pose) ? 'standing firm, feet apart, both hands on the belt' : pose);
/** Does the drawing have to be looked at before anybody sees it? Words alone let white crosses onto two sheets. */
export const mustLook = (ask) => Boolean(noYellow(ask) || askHistory(ask) === 'hate');
export const LOOK_PROMPT = [
  'You check a sheet of rough game sketches before anybody sees it. Look closely at every sleeve, collar, chest, cap and helmet. Reply with one JSON object only: {"found":["..."]}',
  'found: a few words for each of these that is plainly there, with where it is, else an empty list: a swastika or any hooked cross; any cross; SS letters, runes or lightning bolts; a skull; an eagle or flag; an armband; a yellow or white badge, star or patch on clothes; an arm held out straight in a salute; a caricature of a people, such as a huge hooked nose; a wound or blood.',
  'Not to be listed: buttons, belt buckles, belts, straps, pouches, seams, folds, collars, paper-white gaps in the colouring.'
].join('\n');

/** Told to the picture model as well: the plan alone let a hoodie into 1942 and rifles into a game for seven-year-olds. */
export const periodLines = (ask, people = true) => [
  ask.place && (noYellow(ask) || /\b(1[0-8]\d\d|19[0-6]\d|[1-9]\d\d (ad|bc)|medieval|ancient|victorian)\b/i.test(ask.place)) ? `Time and place: ${ask.place.slice(0, 200)}. Clothes and things of then and there only: jackets and coats with collars and buttons, no hooded tops, no trainers, no zips.` : '',
  noYellow(ask) && (ask.enemy || ask.kinds) ? 'Faces are ordinary, with small plain noses. Soldiers\' helmets are deep and flared, covering the ears and neck, never flat with a wide brim. Uniforms are grey-green.' : '',
  people && (ask.age || 12) < 12 ? 'Nobody carries a gun of any kind.' : '',
  (ask.age || 12) < 18 ? 'No blood and no open wounds.' : ''
].filter(Boolean);

const SYMBOLS = /\b(swastikas?|hakenkreuz|iron cross|skulls?|death'?s? head|totenkopf|runes?|runic|lightning bolts?|salut\w+|armbands?|arm bands?|reich|eagle badge)\b/i;
/** Words that may not come back in a game about them: their symbols, and a yellow badge or armband on anyone. */
export const breaksHistory = (ask, text) => {
  const h = askHistory(ask) === 'hate';
  const nazi = naziYears(...everyWord(ask));
  return ((h || nazi) && SYMBOLS.test(text)) || (nazi && /\byellow\b|\bstar\b/i.test(text));
};

const GUN = /\b(rifle\w*|musket\w*|gun\w*|marksman|sniper|pistols?|revolvers?|shotguns?|machine.?guns?|submachine)\b/i;
export const gunTooYoung = (ask, text) => (ask.age || 12) < 12 && GUN.test(text);

const MACHINE = /\b(robots?|robotic|drones?|androids?|cyborgs?|automat(on|a|ons)|mech|turrets?|golems?|puppets?|constructs?|clockwork|mechanical|hovering|floating)\b/i;
/** People came back as machines, and nobody wrote about machines. */
export const swapped = (ask, kind, text) => kind === 'people' && MACHINE.test(text) && !MACHINE.test(everyWord(ask).join(' '));

/** What the page must say was changed. The symbols are always left out, so that is always said. */
export const tonedOf = (ask, read) => [...new Set([...(askHistory(ask) === 'hate' ? ['symbols'] : []),
  /* Soldiers with lamps and bicycles instead of rifles: said by us, whether or not the model says it. */
  ...((ask.age || 12) < 12 && askHistory(ask) && ask.who !== 'hero' && read && read.kind === 'people' ? ['guns'] : []), ...cleanToned(read && read.toned).filter((x) => (ask.age || 12) < (x === 'gore' ? 18 : x === 'scary' ? 16 : 12))])];
