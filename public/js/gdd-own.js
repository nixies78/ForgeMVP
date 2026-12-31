/**
 * gdd-own.js - the parts of the design document that are about the creator's own game (own-game.js), 2026-12-29. gdd-document.js and gdd-pro.js
 * ask for them here instead of the Fortnite setup's text. `sheet` is what the AI wrote about this game (server/gdd-sheet.mjs); without it each
 * part says what the answers say and leaves the rest out. Pure: no DOM, no network.
 */
import { heroOf, isGroup } from './who-plays.js';
import { cap, sentences } from './own-words.js';
import { TO_DECIDE, isOpen, isToDecide, pitchOf, stillOpen } from './own-game.js';

const lowFirst = (t) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t);
const dot = (t) => (t ? (/[.!?…]["')\]]?$/.test(t.trim()) ? t.trim() : `${t.trim()}.`) : '');
const flag = (x) => (x.from === 'suggested' ? ' (a suggestion)' : '');

/** "Falling and merging blocks", or how the AI put it. */
export const typeOf = (own, sheet) => (sheet && sheet.typeLabel ? cap(sheet.typeLabel) : own.kind);

/** The rows of "Rules of play": who, how long, how it ends, then every answer that somebody gave or the named game settles. */
export function ruleRows(own, sheet) {
  const rows = [['Players', `${own.players || 'Not decided yet'}${own.players && isOpen(own, 'players') && !isToDecide(own, 'players') ? ' (a guess: this is still open)' : ''}`]];
  if (own.ways) rows.push(['Ways to play', `${own.ways}${own.modesGuess ? ' (a guess)' : ''}`]);
  if (own.sides) rows.push(['Sides', own.sides]);
  rows.push(['How long', own.session || 'Not decided yet']);
  if (own.view) rows.push(['View', own.view]);
  rows.push(['Controls', own.said.oneButton && !(sheet && /one button/i.test(sheet.controls || '')) ? 'One button, and nothing else.' : (sheet && sheet.controls) || own.control || 'Not decided yet']);
  const row = (k, topic) => (isToDecide(own, topic) ? stillOpen(own, topic, own[k]) : (sheet && sheet[k]) || stillOpen(own, topic, own[k]));
  const win = row('win', 'win'), lose = row('lose', 'lose');
  if (win) rows.push([own.noWin ? 'How it ends' : 'Win', dot(win)]);
  if (lose) rows.push(['Lose', dot(lose)]);
  return rows;
}
const TOLD = new Set(['sides', 'view', 'camera', 'session', 'win', 'failure', 'control', 'activity', 'hero', 'story', 'carry', 'save']);
/* The AI's own rule for one of these is better than the bare answer. */
/** The other answers, in short. A no goes in one line at the end, and a guess is not printed as a fact. */
export function answerRows(own, sheet = null) {
  /* With the rules written out, what is only known of the game they named says less than it muddles: a bare "Yes", the questions of its kind
   * (a parcel game came out with "the daily work: planting and harvesting"), and a health bar that is nowhere on the screen. */
  const bars = sheet ? new Set(hudOf(own, sheet).map((x) => x.kind)) : null;
  /* With the rules written, an answer that only comes from the named game is left to them: "attacks have a chance to hit" (Advance Wars) stood under a
   * rule that says there is no luck, and "Walk, run and jump" under one about swimming. What they said or picked stays. */
  const beside = (a) => Boolean(sheet) && a.from === 'game' && ['hits', 'movement', 'turnOrder', 'growth', 'characters', 'days', 'placement', 'matchStructure', 'things', 'powers', 'hazards', 'items', 'scoring', 'enemies', 'arrivals', 'records', 'vehicles', 'worldShape', 'world', 'tasks', 'making', 'money'].includes(a.key);
  /* Nobody walks in a game about swimming, skating, flying or driving, whoever ticked it. */
  const move = (sheet && sheet.controls) || '';
  const wrongFeet = (a) => a.key === 'movement' && /walk/i.test(a.value) && /\b(?:swim|skate|fly|glide|drive|steer|sail|roll|press|tap|click)\w*/i.test(move) && !/\b(?:walk|run|jump)\w*/i.test(move);
  const noOne = (a) => own.noFoes && /\benem(?:y|ies)\b/i.test(a.value);
  const muddles = (a) => beside(a) || wrongFeet(a) || noOne(a) || Boolean(sheet) && a.from === 'game' && (a.key.includes('.') || (!own.described && ['enemies', 'arrivals'].includes(a.key)) || /^yes$/i.test(a.value) || (a.key === 'health' && !bars.has('health') && !bars.has('lives')));
  return own.answers.filter((a) => !TOLD.has(a.key) && !muddles(a) && !(a.key === 'arrivals' && (own.noFoes || !own.described)) && !/\.(length|runLength)$/.test(a.key) && !(a.from !== 'you' && !own.health && !own.described && ['hits', 'damageTypes', 'growMax'].includes(a.key)) && a.from !== 'guess' && !a.ids.every((x) => ['none', 'no', 'nothing', 'never', 'all'].includes(x))).map((a) => [a.label, a.value]);
}

/** What is kept, in one or two sentences. Never "nothing" where the game keeps something. */
export function progressLine(own, sheet) {
  if (sheet && sheet.progression) return sheet.progression;
  const kept = own.save && own.keeps ? `Kept when you stop: ${lowFirst(own.save)}.` : '';
  const carried = own.carry && !/^nothing/i.test(own.carry) ? `Carried into the next go: ${lowFirst(own.carry)}.` : own.keeps ? '' : own.carry ? 'Every go starts fresh.' : '';
  const scores = !kept && /scores/i.test(own.save || '') ? 'High scores are kept.' : '';
  return [carried, kept, scores].filter(Boolean).join(' ') || 'What carries over between goes is not decided yet.';
}

/** Who the players look like. "Their own Fortnite outfit" is only so when the game has no character of its own. */
export function whoRow(record, own, line) {
  const hero = heroOf(record);
  const added = (String(line || '').match(/Characters you add:.*$/) || [''])[0];
  const who = hero === 'none' || own.at('control')[0] === 'pieces' ? 'The player has no character on screen.'
    : hero === 'set' ? 'The player is one set character, made for this game.' : isGroup(hero) ? 'Players choose from characters made for this game.' : hero === 'make' ? 'Players make their own character.' : '';
  /* The library's own line calls every added creature "the opposition": frogs in a choir are not. */
  const fits = own.noFoes ? added.replace(/\bas the opposition and the scenery\b/i, 'as part of the scenery') : added;
  return who ? [who, fits].filter(Boolean).join(' ') : line;
}

/** The place in words: the AI's description of it in their look, or their own words. */
export const placeLead = (record, own, sheet) => (sheet && sheet.place) || dot(sentences(record.worldText || record.settingText || '', 400));

/** The library's sections with the setup's text taken out and this game's put in (gdd-library.js assembleGdd `sections`). */
export function ownSections(s, record, own, sheet) {
  const has = (k) => sheet && Array.isArray(sheet[k]) && sheet[k].length;
  return {
    ...s,
    strapline: (sheet && sheet.pitch) || pitchOf(record, 200),
    hook: (sheet && sheet.overview) || pitchOf(record, 400),
    pillars: has('pillars') ? sheet.pillars : null,
    ...(s.art ? { art: { ...s.art, lead: placeLead(record, own, sheet), inspirations: [], awayFromDefault: [] } } : {}),
    ...(s.typeAndColour ? { typeAndColour: { ...s.typeAndColour, colourRule: '' } } : {}),
    level: null,
    firstMinute: has('firstMinute') ? sheet.firstMinute : null,
    audio: (sheet && sheet.sound) || '',
    risks: has('risks') ? sheet.risks : null
  };
}

/** What they answered on the page of last questions (idea-how.js), in their own words. */
export const askedBlock = (own) => (own.asked && own.asked.length ? { type: 'titled', title: 'What the creator decided', items: own.asked.map((x) => ({ title: x.about || cap(x.question), line: dot(x.answer) })) } : null);
/** The open questions with the ones they were asked and skipped first, each once. */
export function openQuestions(own, list) {
  const words = (t) => new Set((String(t).toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || []));
  const left = ((own && own.leftOpen) || []).map((x) => x.question);
  const same = (a, b) => { const x = words(a), y = words(b), n = [...x].filter((w) => y.has(w)).length; return x.size > 0 && n >= Math.min(x.size, y.size) * 0.7; };
  return [...left, ...list.filter((q) => !left.some((l) => same(l, q)))];
}

/** Fights that go one battle at a time: what somebody has to build, in place of anything that walks around. Only suggestions, unless they said it. */
export function battleBlock(own, sheet = null) {
  if (!own || !own.battles) return null;
  const turn = own.answer('turnOrder'), theirs = own.asked.find((x) => x.topic === 'turn'), firm = Boolean(turn && turn.from !== 'guess');
  const line = (t) => `${t} (a suggestion)`;
  /* The rules written for this game may say it already: then the general way is not set beside them. */
  const ruled = (re) => ((sheet && sheet.rules) || []).some((r) => re.test(`${r.title}. ${r.line}`));
  return { type: 'titled', title: 'How a battle goes', items: [
    { title: 'Who takes turns', line: theirs ? dot(theirs.answer) : isToDecide(own, 'turn') ? `${TO_DECIDE}.` : turn ? `${turn.value.replace(/[.\s]+$/, '')}${firm ? '.' : ' (a suggestion).'}` : line('You take your turn, then each opponent takes one.') },
    ruled(/\b(?:pattern|in (?:this|a fixed|a set) order|cycles?|picks? (?:its|their|a) (?:next )?(?:move|attack))\b/i) ? null : { title: 'How an opponent picks its move', line: line('Give each one two to four moves and an order that repeats. Players learn it, and it is quick to build.') },
    ruled(/\bintents?\b|\bnext (?:move|attack|turn)\b[^.]*\b(?:shown?|see|icon|above)|\b(?:shows?|see|icon|above)\b[^.]*\b(?:next|will do|plans?)\b/i) ? null : { title: 'Do players see it coming', line: line('Yes. Show what each opponent will do next, and how hard, before the player chooses.') },
    { title: 'What they do not need', line: own.roams ? 'In a battle they stay where they are. They only move around between battles.' : 'They stay where they are. There is no roaming, no chasing and no pathfinding to build.' }
  ].filter(Boolean) };
}

/** Two or more on one screen: what somebody has to build for it, and the one thing to know in UEFN. Null when nobody shares a screen. */
export function couchBlocks(own, sheet = null) {
  if (!own || !own.ways || !own.couch) return [];
  const line = (t) => `${t} (a suggestion)`, camera = own.at('camera'), view = own.at('view')[0], versus = own.modes.includes('couch-versus');
  const split = camera.includes('split') || view === 'first-person' || view === 'third-person', board = ['screen', 'arena', 'tiles'].includes(own.at('worldShape')[0]);
  /* What the rules written for this game settle already is not said a second way. */
  const told = [...((sheet && sheet.rules) || []), ...((sheet && sheet.risks) || [])].map((r) => `${r.title || ''}. ${r.line || ''}`), ruled = (re) => told.some((t) => re.test(t));
  return [
    { type: 'titled', title: 'Playing on one screen', items: [
      !camera.includes('split') && ruled(/\b(?:split[- ]?screen|(?:shared|single|one|same) (?:screen|view|camera))\b/i) ? null : { title: 'The view', line: camera.includes('split') ? 'Split screen: each player has their own part.' : line(split && !board ? `Split the screen, so ${versus ? 'players can be far apart' : 'nobody has to wait for the others'}. Test it with the picture at half size.` : 'One view for everyone. It moves out when players move apart, and nobody can leave the edge.') },
      ruled(/\bjoins?\b[^.]*\b(?:button|controller)|\b(?:button|controller)\b[^.]*\bjoins?\b/i) ? null : { title: 'Controllers', line: line('One for each player. The second player joins by pressing a button on theirs, on the title screen or while the game runs.') },
      { title: 'What each player sees', line: line('Give every player a colour and their own part of the HUD, always in the same place. Show what they share only once.') },
      { title: 'When someone stops', line: line(versus ? 'Pause and ask: go on without them, or end the match.' : 'The others play on, and they can come back at any time.') }
    ].filter(Boolean) },
    { type: 'callout', text: 'If you make this in UEFN: Fortnite has split screen for two players on some consoles, and not every island works with it. Test it on a console before you build around it.' }
  ];
}

/** How each system works: the heart of the document. */
export function rulesBlocks(own, sheet) {
  if (!sheet || !sheet.rules.length) return [];
  return [
    { type: 'titled', title: 'How it works, rule by rule', items: sheet.rules.map((r) => ({ title: `${r.title}${flag(r)}`, line: r.line })) },
    sheet.rules.some((r) => r.from === 'suggested') ? { type: 'para', text: 'A rule marked "a suggestion" was added by the AI so that the game can be built. Keep it, change it or drop it.', small: true } : null
  ].filter(Boolean);
}

export const withoutLine = (own, record) => {
  const met = (record.people || []).length || record.castText;
  const w = own.without.filter((x) => !(met && x === 'people to talk to'));
  return w.length ? `It does without: ${w.join(', ')}.` : '';
};

const LEVEL_WORD = /\b(?:levels?|stages?|parks?|courses?|tracks?|maps?|chapters?|islands?|courts?|floors?|locations?|nights?|towns?|districts?|areas?|rooms?)\b/i;
/** How many levels the content list has, in a sentence. '' when it does not count them. */
function countedLevels(sheet) {
  for (const c of (sheet && sheet.content) || []) {
    const n = /\b(\d{1,3})\b/.exec(c.count || '');
    if (!n || !LEVEL_WORD.test(c.what) || /\b(?:per|each|every|tasks?|goals?|props?|pieces|models?|items?|stars?|enem\w+)\b/i.test(c.what)) continue;
    const words = c.count.replace(/[.\s]+$/, '');
    return LEVEL_WORD.test(words) ? `There are ${words}.` : `There are ${n[1]} ${lowFirst(c.what)}.`;
  }
  const n = ((sheet && sheet.parts) || []).length;
  return n > 1 ? `The first ${n} are described below; how many there are in all is still open.` : '';
}

/** "Levels and content". */
export function levelBlocks(own, sheet) {
  const L = own.levels;
  /* A number that is on the list below is the number: "not decided yet" stood beside "40 levels". */
  const counted = !L.one && L.from !== 'you' ? countedLevels(sheet) : '';
  const what = counted ? `${counted} It is a number to start with: build one, play it, then decide.` : L.one ? `It is played in ${L.what}${own.endless ? ', and it does not end' : ''}: there are no levels to make.` : L.from === 'you' ? `There are ${L.n} ${L.what}.` : 'How many levels it has is not decided yet. Build one, play it, then decide.';
  const parts = sheet ? sheet.parts : [];
  return {
    lead: what,
    blocks: [
      sheet && sheet.layout ? { edit: ['pro_levels_layout', 'Layout', sheet.layout], ai: true } : null,
      parts.length ? { type: 'titled', title: L.one ? 'What changes as it goes on' : `The ${L.what === 'levels' || !L.what ? 'levels' : L.what}, one by one`, items: parts.map((p, i) => ({ title: `${L.one ? '' : `${i + 1}. `}${p.name}${flag(p)}`, line: p.line, keep: true })) } : null,
      sheet && sheet.content.length ? { type: 'table', title: 'What to make (numbers to start with)', head: ['What', 'How many'], rows: sheet.content.map((c) => [c.what, c.count || '-']) } : null,
      sheet && sheet.make.length ? { type: 'list', title: 'Things to model or find', items: sheet.make.map(cap) } : null,
      { type: 'list', title: 'How to start', items: [`Build ${L.one ? 'the space' : 'one level'} in plain boxes and get the main rule working before any art goes in.`, 'Play it with somebody who has not seen it, and watch without helping.', 'Change one number at a time, then play again.'] }
    ].filter(Boolean)
  };
}

/** What the screen shows: the AI's list for this game, or what the answers say it has. */
export function hudOf(own, sheet) {
  if (sheet && sheet.hud.length) return sheet.hud;
  const out = [];
  const a = (kind, label, value, note) => out.push({ kind, label, value, note });
  if (own.health) a('health', 'Health', '', 'How much health is left.');
  if (own.at('failure')[0] === 'lives') a('lives', 'Lives', '3', 'Lives left before the game is over.');
  if (own.scored) a(own.at('sides')[0] === 'teams' && !own.solo ? 'team-scores' : 'score', 'Score', own.at('sides')[0] === 'teams' && !own.solo ? '2 : 1' : '120', 'The score so far.');
  if (own.timed) a('timer', 'Time', '2:30', 'Time left.');
  if (own.at('matchStructure').some((x) => ['rounds', 'show', 'cup'].includes(x))) a('round', 'Round', '1 of 3', 'Which round this is.');
  return out;
}

/* What a part of the Menus and HUD page is on the document's screen (look/hud.js PLAY). A part with no line here is only drawn there. */
const PART_KIND = { health: 'health', bars: 'health', life: 'health', me: 'health', wrist: 'health', p1: 'health', hearts: 'lives', ammo: 'ammo', map: 'minimap', quest: 'objective', wave: 'objective', prompt: 'prompt', timer: 'timer', coins: 'money', gold: 'money', res: 'money', score: 'score', prog: 'progress', talk: 'talk', pick: 'choices', hand: 'cards', lap: 'round' };
const PART_ITEM = { health: ['Health', '80%', 'How much health is left.'], lives: ['Lives', '3', 'Lives left before the game is over.'], ammo: ['Ammo', '24', 'What is left to shoot.'], minimap: ['Map', '', 'Where the player is.'], objective: ['Goal', '', 'What to do now.'], prompt: ['Button hint', '', 'Which button does it.'], timer: ['Time', '2:30', 'Time left.'], money: ['Money', '120', 'What the player can spend.'], score: ['Score', '120', 'The score so far.'], progress: ['Progress', '35%', 'How far they are.'],
  talk: ['What they say', '', 'Who is talking, and their line.'], choices: ['Choices', '', 'What the player can answer.'], cards: ['Your cards', '', 'The cards in hand.'], round: ['Round', '1 of 3', 'Which round this is.'] };
/** The parts that make a layout what it is: a story without somebody talking is no story. */
const LAYOUT_NEEDS = { story: ['talk', 'choices'], cards: ['cards'] };
/**
 * The HUD on the document's example screen: what this game has (hudOf), less what they switched off on the Menus and HUD page, and with what they
 * switched on there. `screens` is lookForDocument's, or null in a game from before that page.
 */
export function hudPicked(hud, screens) {
  if (!screens) return hud;
  const kinds = (test) => new Set(screens.parts.filter(test).map((p) => PART_KIND[p.id]).filter(Boolean));
  const off = kinds((p) => p.picked === false), on = kinds((p) => p.picked === true);
  for (const k of LAYOUT_NEEDS[screens.layout] || []) if (kinds((p) => p.on).has(k)) on.add(k);
  const out = hud.filter((x) => !off.has(x.kind));
  for (const kind of on) if (!out.some((x) => x.kind === kind)) { const [label, value, note] = PART_ITEM[kind]; out.push({ kind, label, value, note }); }
  return out;
}
/** "Passenger succumbed to the cold" is no reason for a green tick. */
const BAD_NEWS = /\b(?:los[ts]\w*|lose|di(?:e[sd]?|ying)|dead|death|succumb\w*|kill\w*|fail\w*|broke\w*|break\w*|out of|low|empty|gone|missed|wrong|caught|spotted|seen|danger\w*|warning|careful|attack\w*|flood\w*|collaps\w*|starv\w*|sick|hungry|cold|leak\w*|damage\w*|hurt|refused|rejected|angry|blocked|stolen|escaped|late|over|ended|crack\w*)\b/i;
const GOOD_NEWS = /\b(?:done|complete\w*|found|won|win|unlock\w*|saved|earned|collected|new|solved|finished|safe|rescued|built|ready|joined|learned|open(?:ed)?|perfect|great|well)\b/i;
export const toastTone = (text) => (BAD_NEWS.test(text) ? 'warning' : GOOD_NEWS.test(text) ? 'success' : 'accent');

/** Text on the mock-up screens. No name yet: the title screen says so rather than calling the game something. */
export const screenWords = (own, sheet) => ({
  goal: (sheet && sheet.goalLine) || '', popup: (sheet && sheet.popup) || null, toast: (sheet && sheet.toast) || '', ...(own.said.noText ? { mute: true } : {})
});

/** The systems and devices for the technical chapter. `devicesOnly`: they said no code (or it is the guess and nothing needs any). */
export function buildParts(record, own, sheet, library) {
  const chosen = Boolean((record.confirmed || {}).logicBy);
  const needs = Boolean(sheet && sheet.code && sheet.code.needed);
  const devicesOnly = record.logicBy === 'devices' && (chosen || !needs);
  return {
    chosen, needs, devicesOnly, why: (sheet && sheet.code && sheet.code.why) || '',
    logic: record.logicBy !== 'devices' ? null : devicesOnly ? null : 'Devices and some Verse code (best guess)',
    systems: sheet ? sheet.systems : [], devices: sheet ? sheet.devices.filter((d) => !library || library[d.name]) : []
  };
}
/** What each colour is for in this game: no health bar, hearts or ammo where it has none. */
export function colourUses(own, sheet, items) {
  const kinds = new Set(hudOf(own, sheet).map((x) => x.kind));
  const life = own.health || kinds.has('health') || kinds.has('lives');
  const powers = kinds.has('ability') || own.at('powers').some((x) => x !== 'none' && x !== 'no');
  const shoots = kinds.has('ammo') || own.at('hits').some((x) => /shoot|gun|ranged|bow/.test(x));
  return (items || []).filter((x) => life || !/health|hearts/i.test(`${x.name} ${x.use}`) || x.role !== 'life').map((x) => {
    const parts = String(x.use || '').split(', ').filter((u) => (life || !/health|hearts|damage/i.test(u)) && (shoots || !/ammo|crosshair/i.test(u)) && (powers || !/abilit/i.test(u)));
    if (!shoots && /energy bars/.test(x.use)) parts.unshift('Bars and counters');
    if (!life && x.role === 'main') parts.unshift('Main counter');
    return { ...x, use: upperFirst(parts.join(', ')) };
  });
}
const upperFirst = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');
const FACE_WORDS = /\b(?:(?:from|by|read(?:s|ing)?|watch(?:es|ing)?|tell|see|know)\b[^.]{0,60}\b(?:their|its|his|her|the|a)\s+(?:\w+\s+)?(?:face|faces|expressions?)\b|facial (?:expressions?|shifts?|cues?)|clear expressions?|faces? (?:show|shows|tell|tells|change|changes)\b)/i;
/** Does playing it depend on reading a face? */
export const readsFaces = (record) => FACE_WORDS.test([record.desc, record.castText, record.playText, record.heroText, record.signature, ...(record.ideaHow || []).map((x) => x.answer), ...(record.people || []).flatMap((p) => [p.who, p.look])].filter(Boolean).join(' . '));
export const FACES_LINE = 'This game is about reading a face, and a character you bring into UEFN has no moving face. A way round it: make one finished face for each feeling and swap them, and let the colour, the way the body moves and the sound say the same thing. Try this first, with one character and two feelings, before anything else is built.';
/** One image prompt for each of the ones they have, in the creator's words. The everyday enemies have none: they come from an asset pack (gdd-pro.js). */
export function castPrompts(record, own, prompts) {
  const said = (name, look) => [name, look].filter(Boolean).join(': ').replace(/[.\s]+$/, '').slice(0, 260);
  const swap = (text, who) => text.replace(/^A (?:common enemy from this game|character the creator adds to this game \(not the player's own Fortnite outfit\))/, () => who);
  const people = (record.people || []).filter((x) => x.look || x.who || x.name).slice(0, 4);
  const hero = String(record.heroText || record.playText || '').trim();
  return [
    ...(hero ? [{ title: 'The player\'s character', line: swap(prompts.character, said('', hero)) }] : []),
    ...people.map((x) => ({ title: x.name || 'Somebody you meet', line: swap(prompts.character, said(x.name, x.look || x.who)) }))
  ];
}
export { dot, lowFirst };
