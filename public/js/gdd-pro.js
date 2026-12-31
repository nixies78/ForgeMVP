/**
 * gdd-pro.js - the finished game design document, as data (2026-12-08).
 *
 * `buildProDocument` turns a design record into the document Edward asked for: a cover, a one-page executive summary,
 * mechanics and the core loop, art and design, levels and content, the business model, team and timeline and assets, a
 * technical breakdown (the Verse classes, interfaces and devices to make, and the patterns they sit in), and an appendix with
 * the risks and a plain "how complete is this" meter.
 *
 * Like gdd-document.js, which it builds on, it draws on three sources and keeps them apart: what the creator ANSWERED, what
 * Forge's rules and library supply, and what an AI DRAFTED (the optional `ai` sections from server/gdd-write.mjs). Every
 * section counts how much of itself came from each, which is the "how close is it" meter. With no AI the document is
 * still complete; the AI only replaces rule-written prose with fuller prose and is marked wherever it did.
 *
 * Output shape (a superset of gdd-document.js, so the PDF writer's existing blocks all work):
 *   { pro: true, meta, cover: { name, title, tagline, eyebrow, strapline, facts, theme, art }, brief,
 *     sections: [{ id, number, title, lead, blocks, parts: { answers, rules, ai, missing } }],
 *     completeness: { overall, line, sections: [...] }, editable: [{ id, label, text }] }
 *
 * New block types: meter, timeline, classes, callout (see the renderers in guide/screens/document.js and gdd-pdf.js).
 * Pure: no DOM, no network, same input gives the same document.
 */

import { ADULTS_NOTE } from './grown-ups.js';
import { genderLabel, heroOf, isGroup, playerWords } from './who-plays.js';
import { RULES_LINE, RULES_LINK } from './real-history.js';
import { buildGddDocument } from './gdd-document.js';
import { describeGame, rulesFill, moneyLine, businessSummary, refByName } from './business/engine.js';
import { archOf, moneyModel } from './route/v2-route.js';
import { playsLikeLine } from './two-boxes.js';
import { rebuildDevices } from './guide/resolve.js';
import { guideAnswers, isRealBrand, valueLabel } from './design-record.js';
import { lookPicks, lookPicSrc } from './look-match.js';
import { effectiveLayoutTip } from './guide/data.js';
import { coverArt } from './gdd-pro-art.js';
import { technicalBreakdown, scaleOf, SCALE, levelCount } from './gdd-pro-tech.js';
import { buildMockups, widgetRows } from './gdd-mockups.js';
import { purposeOf, timelineOf, depthOf, depthFor, dropsSection } from './project-scope.js';
import { normalizePlan, planIsAnswered, describePlan, HOW, FALLBACK_LINE, BASES, SOURCES } from './assets-plan.js';
import { doesOf, jobFor, jobOf } from './enemy-jobs.js';
import { foePicSrc } from './look/foes.js';
import { coverPiece, chooseCover, toneColours } from './gdd-covers.js';
import { ownGame, pitchOf } from './own-game.js';
import { sentences } from './own-words.js';
import { ideaBlocks } from './idea-how.js';
import { FACES_LINE, answerRows, askedBlock, battleBlock, couchBlocks, openQuestions, buildParts, dot, hudOf, hudPicked, levelBlocks as ownLevels, progressLine, readsFaces, rulesBlocks as ownRules, screenWords, typeOf, withoutLine } from './gdd-own.js';
import { checkSections, fitSheet } from './gdd-check.js';

/** Prose at most `n` long, and never cut in the middle of a word. */
const clip = sentences;

/** The cover's voice, by category: a tagline, the type faces (screen stacks and the PDF's three families) and default colours. */
export const THEMES = {
  combat: { tag: 'Every fight counts', pdf: 'bold', screen: '"Arial Black", "Segoe UI Black", Impact, sans-serif', upper: true, colours: { bg: '#14171c', a: '#ff5a36', b: '#2e86ff', c: '#ffd23f' } },
  survival_horror: { tag: 'Do not turn the lights off', pdf: 'serifBold', screen: 'Georgia, "Times New Roman", serif', upper: false, colours: { bg: '#0d0f12', a: '#c9d4c0', b: '#5b2a35', c: '#8fbf6a' } },
  adventure_rpg: { tag: 'A journey worth telling', pdf: 'serifBold', screen: '"Palatino Linotype", Palatino, Georgia, serif', upper: false, colours: { bg: '#17202e', a: '#f0b94a', b: '#3d6e8f', c: '#e9e2cf' } },
  social_roleplay: { tag: 'Come hang out', pdf: 'bold', screen: '"Trebuchet MS", "Segoe UI", sans-serif', upper: false, colours: { bg: '#1c1b2e', a: '#ff7eb6', b: '#7ad7f0', c: '#ffe66d' } },
  sim_tycoon: { tag: 'Build it. Grow it. Run it.', pdf: 'monoBold', screen: '"Consolas", "Courier New", monospace', upper: true, colours: { bg: '#11231f', a: '#45d19b', b: '#2f8f83', c: '#f6c453' } },
  platforming: { tag: 'Jump. Climb. Repeat.', pdf: 'bold', screen: '"Trebuchet MS", "Segoe UI", sans-serif', upper: false, colours: { bg: '#1b2748', a: '#ff9f1c', b: '#2ec4b6', c: '#fdfcdc' } },
  puzzle_mystery: { tag: 'Every clue counts', pdf: 'serifBold', screen: 'Georgia, "Times New Roman", serif', upper: false, colours: { bg: '#1a1a24', a: '#b69cff', b: '#4c6fa5', c: '#f2d492' } },
  party_minigames: { tag: 'Round after round', pdf: 'bold', screen: '"Arial Black", "Segoe UI Black", sans-serif', upper: true, colours: { bg: '#241337', a: '#ff4fa3', b: '#38d6ff', c: '#ffe14d' } },
  sports_racing: { tag: 'Ready. Set. Go.', pdf: 'bold', screen: '"Arial Black", Impact, sans-serif', upper: true, colours: { bg: '#10141c', a: '#e8332a', b: '#f5f5f5', c: '#27b3ff' } },
  strategy_defense: { tag: 'Hold the line', pdf: 'monoBold', screen: '"Consolas", "Courier New", monospace', upper: true, colours: { bg: '#161b17', a: '#9bd35a', b: '#5d7a4b', c: '#f0a43a' } }
};

const WORTH = { answers: 1, ai: 0.7, rules: 0.5, missing: 0 };

/** The enemies are found, not made (2026-12-31, the owner: "lean into asset packs"). No pack is named: nobody has checked one for this game. */
const PACK_STEPS = (n, fights) => [
  `Look for one asset pack that has ${n > 1 ? `all ${n} of them, or most` : 'this enemy'}, before anybody makes one from nothing. From one pack they already look like one family.`,
  'Match the shape and the way it moves first. Colours are easy to change later.',
  `Check that it comes with a skeleton and the animations you need: standing, ${fights ? '' : 'moving, '}attacking, being hit and falling.`,
  'Read the licence. It must allow a published Fortnite island.',
  `Bring one into UEFN and try it in a ${fights ? 'battle' : 'level'} before you use the rest.`,
  'No good match? Change the enemy to one a pack has. Make your own only if the game depends on it.'
];

export function buildProDocument({ dataset, lib, record, edits = {}, authored = {}, signoff = null, date = null, ai = null, front = null, worldPic = null, worldPicOld = false, heroPic = null, foePic = null, mobs = null, people = null, crowd = null, logo = null, logoInk = false, look = [], screens = null }) {
  const base = buildGddDocument({ dataset, lib, record, edits, authored, signoff, date, ai: null, front });
  /* The front page in the game's own terms fills "what the game is" and the core loop in words when the detailed draft has not. */
  if (front && (front.overview || front.coreLoop)) ai = { ...(front.overview ? { overview: front.overview } : {}), ...(front.coreLoop ? { coreLoop: front.coreLoop } : {}), ...(ai || {}) };
  const type = dataset.gameTypes[record.gameTypeKey];
  const category = type.category;
  const facts = describeGame(record, dataset, lib);
  const answers = guideAnswers(dataset, record);
  /* The game they described (own-game.js) and what the AI wrote about it: with these, nothing of the setup's own text is printed. */
  const own = ownGame(record, dataset);
  const sheet = own ? fitSheet(front, own) : null;
  const parts = own ? buildParts(record, own, sheet, dataset.deviceLibrary || {}) : null;
  const plan = rebuildDevices(dataset, record.gameTypeKey, answers);
  const tech = technicalBreakdown({ dataset, record, plan, category, facts, own, parts });
  const biz = own ? rulesFill(record, dataset, lib, record.business || null) : record.business || rulesFill(record, dataset, lib, null);
  const bizSrc = record.business ? record.business.src || {} : {};
  /* Games like it: theirs, not the setup's (a falling-block game was compared with Among Us). */
  if (own && !['you', 'ai'].includes(bizSrc.similar)) biz.similar = sheet && (sheet.similar || []).length ? sheet.similar : [record.namedGame].filter(Boolean);
  const time = record.timeAvailable || 'a-weekend';
  const sc = scaleOf(time);
  /* The project scope (project-scope.js, 2026-12-10): why it is made, how long there is, and how deep the document goes. */
  const why = purposeOf(record.purpose);
  const span = timelineOf(record.timeline);
  const depth = depthOf(depthFor(record));
  const aiOn = (k) => Boolean(ai && typeof ai[k] === 'string' && ai[k].trim());
  const sectionOf = (id) => base.sections.find((s) => s.id === id);
  const blocksOf = (id) => (sectionOf(id) ? sectionOf(id).blocks : []);

  /* ---------- where each thing came from ---------- */
  const sure = record.sure || {};
  const conf = record.confirmed || {};
  const origin = (field) => (conf[field] || sure[field] ? 'answers' : record[field] !== undefined && record[field] !== null && record[field] !== '' && !(Array.isArray(record[field]) && !record[field].length) ? 'rules' : 'missing');
  const aiOr = (key, otherwise = 'rules') => (aiOn(key) ? 'ai' : otherwise);
  const bizOrigin = (card) => (bizSrc[card] === 'you' ? 'answers' : bizSrc[card] === 'ai' ? 'ai' : 'rules');
  const typeAnswers = (record.answers || []).length ? 'answers' : 'rules';

  /* ---------- editable text ---------- */
  const editable = [];
  const para = (id, label, text, { ai: fromAi = false, small = false } = {}) => {
    const typed = typeof edits[id] === 'string' && edits[id].trim() ? edits[id].trim() : '';
    const out = { type: 'para', editId: id, title: label, text: typed || text, edited: Boolean(typed), aiDraft: fromAi && !typed, ...(small ? { small: true } : {}) };
    editable.push({ id, label, text: out.text });
    return out;
  };
  const aiText = (key) => (aiOn(key) ? ai[key].trim() : '');
  const pillars = (Array.isArray(ai && ai.pillars) && ai.pillars.length ? ai.pillars.filter((p) => p && p.title && p.line) : null) || (blocksOf('summary').find((b) => b.type === 'cards') || { items: [] }).items;

  const strapline = base.cover.strapline;
  const hook = (blocksOf('summary').find((b) => b.type === 'para') || {}).text || type.description || '';
  const overview = aiText('overview') || hook;
  const audLabels = (biz.audience || []).map((a) => ((lib.business.audiences.find((x) => x.id === a) || {}).label || a));
  const money = moneyLine(biz.money || [], lib);
  const sections = [];
  /* A chapter the depth leaves out is not written at all; the numbers close up. */
  const section = (id, title, lead, blocks, parts) => dropsSection(record, id) || sections.push({ id, number: sections.length + 1, title, lead, blocks: blocks.filter(Boolean), parts });
  const tally = (list) => list.reduce((p, o) => ({ ...p, [o]: (p[o] || 0) + 1 }), { answers: 0, rules: 0, ai: 0, missing: 0 });

  /* ================= 1. Executive summary ================= */
  section('exec', 'Executive summary', 'The whole game on one page.', [
    { type: 'facts', items: [
      { label: 'Game type', value: base.meta.typeLabel }, { label: 'Players', value: own ? own.players || 'Not decided yet' : [facts.playerCount, facts.players].filter(Boolean).join(', ') || 'Not chosen' },
      ...(own && own.ways ? [{ label: 'Ways to play', value: own.ways }] : []),
      { label: own ? 'How long' : 'Session', value: (own ? own.session : facts.session) || 'Not chosen' }, { label: 'Age range', value: facts.ageLabel || 'Not chosen' },
      { label: 'Made for', value: `${sc.label[0].toUpperCase()}${sc.label.slice(1)}` },
      ...(why ? [{ label: 'Why it is made', value: why.label }] : []),
      ...(depth ? [{ label: 'Document depth', value: `${depth.label}: ${depth.short.toLowerCase()}` }] : [])
    ] },
    para('pro_exec_overview', 'What the game is', clip(overview, 620), { ai: aiOn('overview') }),
    record.nameWhy ? para('pro_exec_name', `Why it is called ${base.meta.name}`, clip(record.nameWhy, 300)) : null,
    playsLikeLine(record) ? para('pro_exec_like', 'Plays most like (for how it plays, not how it looks)', clip(playsLikeLine(record), 600)) : null,
    String(record.desc || '').trim() ? para('pro_exec_words', 'In the creator\'s own words', clip(String(record.desc).trim(), 1200)) : null,
    { type: 'titled', title: 'At a glance', items: [
      { title: 'The pitch', line: clip(own && !['you', 'ai'].includes(bizSrc.pitch) ? (sheet && sheet.pitch) || pitchOf(record, 230) : biz.pitch || biz.description || strapline, 300) },
      { title: 'Who it is for', line: clip(sheet && sheet.audience && bizSrc.audience !== 'you' ? sheet.audience : dot([audLabels.length ? audLabels.join(', ') : facts.ageLabel, biz.audienceWhy || ''].filter(Boolean).join('. ')), 260) },
      ...(dropsSection(record, 'business') ? [] : [{ title: 'The business case', line: clip(`${money.text} Similar games: ${dot((biz.similar || []).slice(0, 3).join(', ') || 'none named yet')}`, 260) }]),
      { title: 'What is fun', line: sheet && sheet.fun ? sheet.fun : pillars.length ? clip(pillars.slice(0, 3).map((p) => `${p.title}: ${p.line}`).join(' '), 330) : '' }
    ].filter((i) => i.line) },
    pillars.length ? { type: 'cards', title: 'The three pillars', items: pillars.slice(0, 3) } : null,
    { type: 'meter', title: 'How complete is it', summary: true }
  ], tally([origin('name'), origin('gameTypeKey'), origin('ageBand'), origin('tone'), origin('setting'), aiOr('overview')]));

  /* ================= 2. Mechanics ================= */
  const rulesBlocks = blocksOf('rules');
  const loopBlock = blocksOf('summary').find((b) => b.type === 'loop');
  const loopText = aiText('coreLoop') || (own ? pitchOf(record, 800) : '') || `${type.description || ''} ${loopBlock ? `Each round: ${[loopBlock.entry, ...(loopBlock.steps || [])].filter(Boolean).join(', then ').toLowerCase()}.` : ''}`;
  const progressText = aiText('progression') || (own ? progressLine(own, sheet) : '') || (record.progress ? `Progress: ${valueLabel('progress', record.progress)}.` : 'Nothing carries over between sessions unless the creator decides it should.');
  section('mechanics', 'Mechanics and the core loop', 'What a player does, over and over, and how a session ends.', [
    loopBlock ? { ...loopBlock, title: front && front.loopSteps ? 'The core game loop (AI draft)' : 'The core game loop', diagram: true } : null,
    para('pro_mech_loop', 'The core loop in words', clip(loopText, 800), { ai: aiOn('coreLoop') }),
    playerWords(record.route).hero ? { type: 'facts', title: 'Who you play, and the story', items: [{ label: 'Who the player plays', value: playerWords(record.route).hero }, { label: 'How much story', value: playerWords(record.route).story || 'Not chosen' }] } : null,
    own ? askedBlock(own) : null,
    ...(own ? ideaBlocks(record.ideaHow || [], sheet) : []),
    ...(own ? ownRules(own, sheet) : []),
    battleBlock(own, sheet),
    ...couchBlocks(own, sheet),
    own && own.typedRules.length ? { type: 'titled', title: 'What the creator wrote about the rules', items: own.typedRules.map((t, i) => ({ title: i ? 'And' : 'In their own words', line: dot(t) })) } : null,
    ...rulesBlocks.filter((b) => b.type === 'table').map((b) => (own ? { ...b, rows: [...b.rows, ...answerRows(own, sheet)] } : b)),
    own && withoutLine(own, record) ? { type: 'para', text: withoutLine(own, record) } : null,
    para('pro_mech_progress', 'Progression', clip(progressText, 600), { ai: aiOn('progression') || Boolean(sheet && sheet.progression) }),
    ...rulesBlocks.filter((b) => b.type === 'list')
  ], tally([origin('players'), origin('session'), origin('camera'), origin('controls'), origin('win'), typeAnswers, aiOr('coreLoop'), aiOr('progression')]));

  /* ================= 3. Art ================= */
  const art = blocksOf('art');
  const swatchBlock = art.find((b) => b.type === 'swatches');
  const artBlocks = art.filter((b) => !(b.type === 'para' && b.title === 'Image prompt') && b.type !== 'table');
  /* First person, unless they said the character is seen all the same. */
  const unseen = record.camera === 'first-person' && !record.heroSeen;
  const artLead = artBlocks.find((b) => b.type === 'para');
  const looks = isRealBrand(record.brandKey) ? [] : lookPicks(lib, record.lookPicks);
  section('art', 'Art style and design', 'The look, the colours and the type: one coherent picture of the game.', [
    artLead ? (aiOn('artDirection') ? para('pro_art_ai', 'Art direction (AI draft)', clip(ai.artDirection, 700), { ai: true }) : artLead) : null,
    worldPic && !isRealBrand(record.brandKey) ? { type: 'pictures', title: 'How the creator imagines it', plain: true, wide: true, items: [{ key: 'World', src: worldPic, label: 'The place, in the look they described' }], note: `A quick AI picture to show the idea, not final art.${worldPicOld ? ' It was drawn before the latest changes, so a detail may differ.' : ''}` } : null,
    looks.length ? { type: 'pictures', title: 'The look the creator picked', items: looks.map((x) => ({ key: `Look${x.id}`, src: lookPicSrc(x.id), label: x.label, line: x.traits })), note: 'It is the style that counts, not the place in the picture.' } : null,
    record.worldText && !isRealBrand(record.brandKey) ? para('pro_art_world', (record.clicked || []).some((t) => record.worldText.includes(t)) ? 'The world' : 'The world, in the creator\'s words', clip(record.worldText, 600)) : null,
    record.castText && !isRealBrand(record.brandKey) ? para('pro_art_cast', 'Who else is in it', clip(record.castText, 300)) : null,
    isGroup(heroOf(record)) && record.playText && !isRealBrand(record.brandKey) ? para('pro_art_group', 'The characters', clip(record.playText, 300)) : null,
    heroOf(record) === 'none' ? null : record.heroText ? para('pro_art_hero', isGroup(heroOf(record)) ? 'One of the characters' : heroOf(record) === 'make' ? 'The sort of character players start as' : unseen ? 'Who the player is (never seen, but it is who they are)' : 'The main character', `${clip(record.heroText, 400)}${record.heroGender ? `${/[.!?]$/.test(clip(record.heroText, 400)) ? '' : '.'} ${genderLabel(record.heroGender)}.` : ''}`) : record.heroGender ? para('pro_art_hero', 'The main character', `${genderLabel(record.heroGender)}.`) : null,
    record.romance ? { type: 'callout', text: ADULTS_NOTE } : null,
    record.heroText && heroPic && heroOf(record) !== 'none' && !unseen ? { type: 'pictures', title: 'A sketch of the character', plain: true, items: [{ key: 'Hero', src: heroPic, label: 'The one the creator picked' }], note: 'A quick AI sketch to show the idea, not final art.' } : null,
    record.foeText && !isRealBrand(record.brandKey) ? para('pro_art_foe', record.foeRole === 'boss' ? 'The boss' : record.foeRole === 'rival' ? 'The main rival' : record.camera === 'first-person' ? 'Who the player sees the most' : 'The main enemy or rival', clip(record.foeText, 400)) : null,
    record.foeText && foePic && !isRealBrand(record.brandKey) ? { type: 'pictures', title: 'A sketch of them', plain: true, items: [{ key: 'Foe', src: foePic, label: 'The one the creator picked' }], note: 'A quick AI sketch to show the idea, not final art.' } : null,
    ...artBlocks.filter((b) => b !== artLead),
    { type: 'facts', title: 'Setting, mood and finish', items: [
      { label: 'Setting', value: facts.brand ? `The world of ${facts.brand}` : facts.setting || 'Not chosen' }, { label: 'Tone', value: facts.tone || 'Not chosen' },
      { label: 'Art style', value: facts.art || 'Not chosen' }, { label: 'Camera', value: facts.camera || 'Not chosen' }
    ] }
  ], tally([origin('artFamily'), origin('artStyle'), origin('palette'), origin('light'), origin('tone'), origin('finish'), aiOr('artDirection')]));

  /* ================= Who players see the most ================= */
  const seen = isRealBrand(record.brandKey) ? null : crowd || record.crowd || null;
  if (seen && seen.who) {
    const Who = seen.who.charAt(0).toUpperCase() + seen.who.slice(1);
    const stop = (t) => (t ? t.replace(/[.\s]*$/, '.') : '');
    section('crowd', 'Who players see the most', `${Who}, all in one matching design, so they are made once and used many times.`, [
      para('pro_crowd_who', 'Who they are', `${stop(Who)}${record.romance ? ' All of them are adults.' : ''}`),
      seen.dress ? para('pro_crowd_dress', 'What they all wear', clip(stop(seen.dress), 700)) : null,
      seen.varies ? para('pro_crowd_varies', 'What differs from one to the next', clip(stop(seen.varies), 300)) : null,
      (seen.pics || []).length ? { type: 'pictures', title: 'How they look together', plain: true, items: seen.pics.map((src, i) => ({ key: `Crowd${i + 1}`, src, label: '', line: '' })), note: 'Quick AI pictures to show the idea, not final art.' } : null,
      { type: 'list', title: 'To make many from a few', items: ['Build one outfit and fit it to two or three body shapes.', 'Change only the colour of one part, the hair and one small thing for each person.', 'Keep faces and hair in the same simple style, so nobody looks out of place.', 'Check from far away that you can still tell who belongs together.'] }
    ], tally([record.crowd && record.crowd.dress ? 'answers' : 'rules', 'rules']));
  }

  /* ================= The people you romance or meet ================= */
  const met = isRealBrand(record.brandKey) ? [] : people && people.length ? people : Array.isArray(record.people) ? record.people : [];
  if (met.length) {
    const called = (x, i) => x.name || (met.length > 1 ? `Person ${i + 1}` : 'The main one');
    const pics = met.flatMap((x, i) => (x.pics || []).map((src, n) => ({ key: `Person${i + 1}_${n + 1}`, src, label: called(x, i), line: x.nature || '' })));
    const stop = (t) => (t ? t.replace(/[.\s]*$/, '.') : '');
    section('people', record.romance ? 'The people you can romance' : 'The people you meet', record.romance ? `${met.length === 1 ? 'One person' : `${met.length} people`} the player can get to know. All of them are adults.` : `${met.length === 1 ? 'The one' : `The ${met.length}`} the player meets the most.`, [
      ...met.map((x, i) => para(`pro_person_${i + 1}`, called(x, i), clip([x.nature && `${x.nature}.`, stop(x.who), x.look && `Look: ${x.look.charAt(0).toLowerCase()}${stop(x.look.slice(1))}`].filter(Boolean).join(' '), 560))),
      pics.length ? { type: 'pictures', title: 'Sketches', plain: true, items: pics, note: 'Quick AI sketches to show the idea, not final art.' } : null,
      { type: 'list', title: 'To make them worth meeting', items: ['Players should know who is talking from the words alone.', 'Give each one something they want, and let the player help or refuse.', 'Let them remember what the player did last time.', 'Build one of them to the end first: the talking, the moods and the ending. Then make the others the same way.'] }
    ], tally([(record.people || []).length ? 'answers' : 'rules', 'rules']));
  }

  /* ================= The everyday enemies ================= */
  const foes = isRealBrand(record.brandKey) ? [] : mobs && mobs.length ? mobs : Array.isArray(record.enemies) ? record.enemies : [];
  if (foes.length) {
    /* One battle at a time: nothing in it walks, chases or waits behind a door. */
    const fights = Boolean(own && own.battles);
    const called = (x, i) => x.name || (foes.length > 1 ? `Enemy ${i + 1}` : 'The enemy');
    /* The ready-made picture of each kind: a pointer for finding a pack, not a design to copy. */
    const pics = foes.map((x, i) => ({ key: `Mob${i + 1}`, src: foePicSrc(x.kind), label: called(x, i), line: doesOf(x, fights) })).filter((x) => x.src);
    section('enemies', 'Everyday enemies', `The ordinary enemies players meet ${fights ? 'in the battles' : 'on the levels'}: ${foes.length} ${foes.length === 1 ? 'type' : 'types'}, each brought in once and used many times.`, [
      ...foes.map((x, i) => para(`pro_enemy_${i + 1}`, called(x, i), clip([x.look && x.look.replace(/[.\s]*$/, '.'), doesOf(x, fights) && `What it does: ${doesOf(x, fights).charAt(0).toLowerCase()}${doesOf(x, fights).slice(1).replace(/[.\s]*$/, '.')}`].filter(Boolean).join(' '), 560))),
      pics.length ? { type: 'pictures', title: 'The kind of enemy', plain: true, items: pics, note: 'Ready-made AI pictures of the kind, to help you find a match. Not final art.' } : null,
      { type: 'list', title: 'Finding them in an asset pack', items: PACK_STEPS(foes.length, fights) },
      foes.some((x) => jobOf(x.job)) ? { type: 'table', title: 'Setting them up (numbers to start from, then play and change)', head: ['Enemy', 'Job', 'Takes', fights ? 'When it acts' : 'Speed', 'How many', fights ? 'How it picks its move' : 'How it behaves'], rows: foes.filter((x) => jobOf(x.job)).map((x) => { const j = jobFor(x.job, fights); return [called(x, foes.indexOf(x)), fights ? j.does : j.label, j.health, fights ? j.acts : j.speed, j.many, j.build]; }), weights: [1.3, 1.1, 0.8, 1.2, 1.1, 3.2] } : null,
      { type: 'list', title: 'To keep them one family', items: ['Give them the same few colours, so they belong to this game and not to the pack.', `Get the first one working in a ${fights ? 'battle' : 'level'}, then change the numbers for the next.`, 'Players should know which one is coming from its outline alone.', 'Meet each one alone the first time, then mix them.'] }
    ], tally([(record.enemies || []).length ? 'answers' : 'rules', 'rules']));
  }

  /* ================= 3b. Screens and mock-ups ================= */
  /* Drawn from the creator's own picks (UI kit, palette, HUD, minimap, camera). With no kit loaded the pictures are left out and the element lists stay. */
  const mock = buildMockups({ lib, record, name: base.meta.name, own: own ? { hud: hudPicked(hudOf(own, sheet), screens), ...(logo ? { logo, logoInk } : {}), ...(((record.people || [])[0] || {}).name ? { speaker: record.people[0].name } : {}), words: screenWords(own, sheet), picture: worldPic && !isRealBrand(record.brandKey) ? worldPic : null } : null });
  section('screens', 'Screens and mock-ups', 'What the player will see: the HUD, the title screen and the pop-ups, drawn from the choices made in the guide.', [
    logo ? { type: 'pictures', title: 'The logo', wide: true, items: [{ key: 'Logo', src: logo, label: base.meta.name, line: logoInk ? 'White, for a dark ground.' : 'For the title screen and the store page.', ground: '#16161a' }, ...(logoInk ? [{ key: 'LogoPale', src: logo, turn: true, label: base.meta.name, line: 'Black, for a pale ground.', ground: '#F2EFE8' }] : [])] } : null,
    look.length ? { type: 'titled', title: 'The look of the screens', items: look } : null,
    own && own.said.noText ? { type: 'callout', text: 'Nothing has to be read in this game. Show each thing below as a picture and say the rest aloud. The names in the list are for whoever builds it, not for the screen; use pictures on the buttons of the title screen too.' } : null,
    mock.ok ? { type: 'mockups', screens: mock.screens, hasKit: mock.hasKit, kit: mock.kitLabel, own: mock.own || null } : { type: 'callout', text: 'The screen mock-ups need the look choices (UI kit, palette, HUD) made first.' },
    mock.ok ? { type: 'table', title: 'Widget list for the build', head: ['Screen', 'No.', 'Element', 'Widget', 'What it does'], rows: widgetRows(mock), weights: [1.3, 0.4, 1.4, 1.5, 3.4] } : null,
    own && sheet && sheet.screens.length ? { type: 'titled', title: 'Other screens this game needs', items: sheet.screens.map((x) => ({ title: x.name, line: x.shows })) } : null
  ], tally([origin('menus'), origin('hudContents'), origin('minimap'), origin('palette'), origin('camera')]));

  /* ================= 4. Levels and content ================= */
  /* A game type the content library has not reviewed has no level pages: the catalogue's layout tip and a general pacing list stand in, so the chapter is never thin. */
  const ours = own ? ownLevels(own, sheet) : null;
  const levelBlocks = ours ? ours.blocks.map((b) => (b.edit ? para(b.edit[0], b.edit[1], b.edit[2], { ai: b.ai }) : b)) : blocksOf('level').length ? blocksOf('level') : [
    para('pro_levels_layout', 'Layout', effectiveLayoutTip(dataset, record.gameTypeKey) || 'Block out the space in plain boxes first, walk it, and only then add detail.'),
    { type: 'list', title: 'Pacing the levels', items: ['Start with the simplest space and teach one idea at a time.', 'Raise the difficulty a little with each level; never spike it.', 'Give every level a clear goal the player can see.', 'End each level on a small reward before the next begins.', 'Greybox every level first and play it before any art goes in.'] }
  ];
  section('levels', 'Levels and content', ours ? ours.lead : `How the space is laid out and how much of it there is: about ${tech.levels} level${tech.levels === 1 ? '' : 's'} (a target, for ${sc.label}).`, [
    ...levelBlocks.filter((b) => b.type !== 'cards' || b.title !== 'Key locations'),
    own ? null : { type: 'table', title: 'How much content (targets, not promises)', head: ['What', 'Target'], rows: tech.counts.map(([a, b]) => [a, b]) },
    levelBlocks.find((b) => b.type === 'cards' && b.title === 'Key locations')
  ], tally([origin('world'), origin('setting'), origin('worldBuild'), origin('timeAvailable'), 'rules']));

  /* ================= 5. Business model ================= */
  const similar = (biz.similar || []).map((n) => { const g = refByName(lib, n); return [n, g ? g.who : own ? 'Players of games like this' : 'Named by the creator', g ? `About ${g.ageFrom} to ${g.ageTo} (a guess)` : '-']; });
  const summaryCards = businessSummary(record, biz, lib);
  const model = moneyModel(archOf(dataset), record.route);
  const risksCard = summaryCards.find((c) => c.card === 'risks');
  section('business', 'Business model', 'Who it is for, what makes it different, and how it could earn. A rough case, not a forecast.', [
    para('pro_biz_audience', 'Audience', clip(`${audLabels.length && !(sheet && sheet.audience && bizSrc.audience !== 'you') ? `Main audience: ${audLabels.join(', ').toLowerCase()}.` : ''} ${biz.audienceWhy || ''} ${aiText('audience') || (sheet && sheet.audience) || ''}`.trim() || facts.ageLabel || 'Not decided yet.', 700), { ai: aiOn('audience') }),
    { type: 'titled', title: 'What makes it different', items: [{ title: 'Its own twist', line: clip(own && !['you', 'ai'].includes(bizSrc.usp) ? (sheet && sheet.twist) || pitchOf(record, 400) : biz.usp || facts.toneLine || 'Not decided yet.', 400) }, { title: 'The pitch', line: clip(own && !['you', 'ai'].includes(bizSrc.pitch) ? (sheet && sheet.pitch) || '' : biz.pitch || biz.description || '', 400) }].filter((i) => i.line) },
    similar.length ? { type: 'table', title: 'Similar games', head: ['Game', 'Who plays it', 'Usual age'], rows: similar } : null,
    model && !(own && model.guess) ? { type: 'titled', title: 'How it makes money', items: [{ title: model.label, line: model.guess ? 'Our best guess. Change it in the business case.' : 'The creator\'s choice.' }] } : null,
    para('pro_biz_money', 'How it could earn', clip(`${money.text} ${aiText('monetisation')}`, 700), { ai: aiOn('monetisation') }),
    ...blocksOf('business').filter((b) => b.type === 'titled' && !/business case cards/i.test(b.title || '')).concat(blocksOf('business').filter((b) => b.type === 'para'))
  ], tally([bizOrigin('audience'), bizOrigin('usp'), bizOrigin('pitch'), bizOrigin('similar'), bizOrigin('money'), aiOr('monetisation')]));

  /* ================= 6. Team, timeline, assets ================= */
  const teamLabel = valueLabel('team', record.team) || 'Not given';
  const logicLabel = (parts && parts.logic) || valueLabel('logicBy', record.logicBy) || 'Not given';
  const noCode = parts ? parts.devicesOnly : record.logicBy === 'devices';
  const assetPlan = normalizePlan({ base: record.assetBase, sources: record.assetSources });
  const assetsLabel = (planIsAnswered(assetPlan) && describePlan(assetPlan)) || valueLabel('assetsBy', record.assetsBy) || 'Not given';
  const soloish = record.team === 'solo' || !record.team;
  const verseWho = noCode ? 'Not needed: the game runs on devices alone' : parts && parts.logic ? 'An AI assistant can write it; the creator checks and tests it' : record.logicBy === 'verse' ? 'The creator, writing Verse' : record.logicBy === 'ai' || record.logicBy === 'mix' || record.logicBy === 'mcp' ? 'An AI assistant writes it; the creator checks and tests it' : 'To be decided';
  const artWho = { fortnite: 'Fortnite and Epic library assets (no custom art)', bought: 'Bought or imported assets', 'fortnite-plus': 'Fortnite library plus a few bought assets', ai: 'AI-created assets, checked by the creator', 'mix-ai': 'AI-created assets and the Fortnite library' }[record.assetsBy] || 'To be decided';
  const phases = [
    ['Plan and design', 0.1, 'Settle the rules, the loop and the look; this document is the result.'],
    ['Blockout (greybox)', 0.15, 'Plain boxes for the space; walk it and fix the layout before any art.'],
    ['Core loop playable', 0.25, `${noCode ? 'Place the devices and wire them together' : 'Place the devices and write the Verse systems'} until a full ${own ? 'go' : 'round'} can be played start to finish.`],
    ['Content and levels', 0.25, own ? (own.levels.one ? 'Make the rest of what is on the content list.' : own.levels.n ? `Make the ${own.levels.n} ${own.levels.what}.` : 'Make the levels, one at a time.') : `Make the levels and the "many of" things (target ${tech.levels} level${tech.levels === 1 ? '' : 's'}).`],
    ['Look and sound', 0.1, 'Palette, props, lighting, HUD and audio.'],
    ['Playtest and fix', 0.1, 'Watch real players, fix what confuses them.'],
    ['Publish', 0.05, 'Final checks against Epic\'s current publishing rules, then publish.']
  ];
  let at = 0;
  /* The scope's timeline sizes the chart when there is one (a few hours to several years); otherwise the older three-way time. */
  const unitName = span ? span.unit : time === 'a-weekend' ? 'hours' : 'weeks';
  const total = span ? span.total : time === 'a-weekend' ? 16 : sc.days / 7;
  const timeline = phases.map(([label, share, detail]) => {
    const from = at; at += share;
    const f = (x) => (Math.round(x * total * 2) / 2).toString().replace(/\.0$/, '');
    return { label, from, to: at, when: `${{ hours: 'Hour', days: 'Day', months: 'Month' }[unitName] || 'Week'} ${f(from)} to ${f(at)}`, detail };
  });
  const props = sc.props, ui = Math.max(4, ((record.hudContents && record.hudContents.length) || 0) + 3);
  const source = { fortnite: 'Fortnite library', bought: 'Bought or imported', 'fortnite-plus': 'Fortnite library, some bought', ai: 'AI-created', 'mix-ai': 'AI-created and Fortnite library' }[record.assetsBy] || 'To be decided';
  const assetRows = [
    ['Environment props and set pieces', `${props} (target)`, source, 'Furniture, scenery, set dressing for the levels'],
    ['Characters, NPCs and outfits', `${Math.max(1, tech.many.filter((m) => /enem|threat|activity|quest/i.test(m.thing)).length + 1)} to ${tech.many.length + 3} (estimate)`, record.outfit && record.outfit !== 'none' ? 'Custom outfits (check Epic\'s rules)' : source, own && own.noFoes ? 'Whoever is seen in the game' : foes.length ? 'Players and helpers' : 'Players, opponents and helpers'],
    ...(foes.length ? [['Everyday enemies', `${foes.length} ${foes.length === 1 ? 'type' : 'types'}`, 'An asset pack that fits', foes.map((x, i) => x.name || `Enemy ${i + 1}`).join(', ')]] : []),
    ['Visual effects', `${sc.vfx} (target)`, 'Fortnite library', own && own.noFoes ? 'Things that are put down, picked up or finished' : 'Hits, pickups, round start and end'],
    ['Sound effects', `${sc.sfx} (target)`, 'Fortnite audio library', own && own.noFoes ? 'What the player does, buttons and the place itself' : 'Footsteps, hits, UI, ambience'],
    ['Music', `${sc.music} (target)`, 'Fortnite audio library', 'Menu and play'],
    ['HUD and menu pieces', `${ui} (estimate)`, 'Built with devices and Forge UI kits', 'Timer, score, prompts, round messages'],
    ['Thumbnail and screenshots', '3 (target)', 'Captured in the editor', 'Check Epic\'s current publishing requirements for sizes']
  ];
  section('production', 'Team, timeline and assets', `Who builds it, how long it could take, and what has to be made. Sized for ${sc.label}; every number is an estimate.`, [
    { type: 'facts', items: [{ label: 'Team', value: teamLabel }, { label: 'Time available', value: (span && span.label) || valueLabel('timeAvailable', record.timeAvailable) || 'Not given' }, { label: 'Game logic', value: logicLabel }, { label: 'Assets', value: assetsLabel }, { label: 'Experience', value: valueLabel('experienceLevel', record.experienceLevel) || 'Not given' }] },
    { type: 'table', title: 'Who does what', head: ['Role', 'Who', 'Covers'], rows: [
      ['Design lead', 'The creator', 'The rules, the loop and the final say'],
      ['Level builder', soloish ? 'The creator' : 'The creator and the team', 'Placing devices and building the space'],
      ...(noCode ? [] : [['Verse programming', verseWho, 'The classes and interfaces in the technical breakdown']]),
      ['Art and assets', artWho, 'Props, characters, effects and UI'],
      ['Audio', 'Fortnite audio library', 'Sound effects and music'],
      ['Playtesting', 'Friends and family', 'At least a few full sessions with people who have not seen the game (target)']
    ] },
    { type: 'timeline', title: `Estimated timeline (${sc.label})`, unit: unitName, total, items: timeline },
    { type: 'table', title: 'Asset production plan (counts are targets)', head: ['Asset', 'How many', 'Where it comes from', 'Notes'], rows: assetRows },
    para('pro_prod_notes', 'Production notes', clip(aiText('scopeRisks') || `The plan assumes ${teamLabel.toLowerCase()} and ${sc.label}. If either changes, cut ${own && own.levels.one ? 'content' : 'levels'} first and keep the core loop whole.`, 700), { ai: aiOn('scopeRisks') })
  ], tally([origin('team'), origin('timeAvailable'), origin('logicBy'), origin('assetsBy'), origin('experienceLevel'), aiOr('scopeRisks')]));

  /* ================= 6b. Assets for the initial build (the creator's answer; the build kit carries the same plan) ================= */
  if (planIsAnswered(assetPlan)) {
    const chosen = assetPlan.base ? [BASES.find((b) => b.id === assetPlan.base)] : SOURCES.filter((x) => assetPlan.sources.includes(x.id));
    section('assets', 'Assets for the initial build', 'What the first build uses for art and audio, and how it gets hold of each kind. The build kit given to the AI carries the same plan.', [
      { type: 'facts', items: [{ label: 'Chosen for the initial build', value: describePlan(assetPlan) }, { label: 'If nothing fits', value: 'A placeholder, and an asset request is logged' }] },
      { type: 'table', title: 'How each choice works', head: ['Choice', 'How the build gets its assets'], rows: chosen.map((x) => [x.label, HOW[x.id]]) },
      { type: 'callout', text: `${FALLBACK_LINE}${assetPlan.sources.includes('library') ? ' The Forge asset library is a shared, growing catalogue: it may be nearly empty at first, so expect placeholders for now.' : ''}${assetPlan.sources.includes('blender') ? ' Blender must be installed on the computer doing the build.' : ''}` }
    ], tally([origin('assetsBy')]));
  }

  /* ================= 7. Technical breakdown ================= */
  const deviceRows = tech.devices.map((d) => [d.name, d.role.replace(/_/g, ' '), d.count, d.verified ? 'In Forge\'s UEFN device data' : 'Unverified: check in the editor']);
  section('tech', 'Technical breakdown', 'What has to be made: the classes, the interfaces, the devices and the patterns they sit in. Names are proposals; counts are targets.', [
    para('pro_tech_notes', 'How it is put together', clip(aiText('devicesVerse') || (own ? tech.notes : '') || `The game runs on ${plan.counts.devices} devices placed in the level, steered by ${tech.classes.length} small Verse classes and interfaces. One manager owns the game state, systems talk through events, and anything made in numbers (${tech.many.map((m) => m.thing.toLowerCase()).join(', ') || 'content'}) comes from a factory driven by a table.`, 800), { ai: aiOn('devicesVerse') }),
    own && parts.systems.length ? { type: 'titled', title: noCode ? 'Jobs the devices have to do' : 'The systems to build', items: parts.systems.map((x) => ({ title: x.name, line: x.does })) } : null,
    noCode && own ? null : { type: 'classes', title: 'System diagram', gname: tech.gname, classes: tech.classes },
    noCode && own ? null : { type: 'table', monoFirst: true, weights: [0.27, 0.17, 0.15, 0.09, 0.32], title: 'Classes and interfaces to create', head: ['Name', 'Kind', 'Pattern', 'How many', 'What it does'], rows: tech.classes.map((c) => [c.name, c.kind, c.pattern, c.count, c.note]) },
    own ? (parts.devices.length ? { type: 'table', weights: [0.28, 0.17, 0.55], title: 'Devices to start with (all in the UEFN device data)', head: ['Device', 'How many', 'What it does here'], rows: parts.devices.map((d) => [d.name, d.count || '1', d.why]) } : null)
      : { type: 'table', weights: [0.28, 0.2, 0.27, 0.25], title: 'Devices to place (from the UEFN device data)', head: ['Device', 'Role', 'How many', 'Status'], rows: deviceRows },
    noCode && own ? null : { type: 'table', title: 'Patterns used and why', head: ['Pattern', 'Where', 'Why'], rows: tech.patterns },
    { type: 'callout', text: noCode && own ? 'Device names come from Forge\'s UEFN device data. Counts are numbers to start with; try them and change them.' : 'Class and interface names are proposals using Forge\'s fg_ prefix. Device names come from Forge\'s UEFN device data; anything marked unverified must be checked in the editor before it is relied on. Counts are targets or estimates.' }
  ], tally(['rules', 'rules', typeAnswers, origin('logicBy'), aiOr('devicesVerse')]));

  /* ================= Production plan (production depth only) ================= */
  if (depth && depth.plan) {
    section('plan', 'Production plan', 'What a production of this size has to plan beyond the design: the people, the platforms, and keeping it running. Each line is a starting point to fill in.', [
      { type: 'table', title: 'Milestones', head: ['Milestone', 'When (estimate)', 'Done when'], rows: [
        ['Concept and pitch', `${{ days: 'Day', months: 'Month' }[unitName] || 'Week'} 1`, 'This document is signed off and the core loop is agreed'],
        ['Vertical slice', `About ${Math.max(1, Math.round(total * 0.25))} ${unitName}`, 'One level plays start to finish at the final quality'],
        ['Alpha', `About ${Math.max(1, Math.round(total * 0.6))} ${unitName}`, 'Every feature is in; content is still rough'],
        ['Beta', `About ${Math.max(1, Math.round(total * 0.85))} ${unitName}`, 'Content complete; only fixing and tuning from here'],
        ['Launch', `About ${total} ${unitName}`, 'Published, with the first update planned']
      ] },
      { type: 'table', title: 'Team roles to fill', head: ['Role', 'Covers'], rows: [
        ['Producer', 'Schedule, budget, risks and the milestones above'],
        ['Game director and designers', 'The rules, the systems, the levels and the balance'],
        ['Programmers (Verse)', 'The classes and interfaces in the technical breakdown'],
        ['Artists', 'Characters, environments, effects and UI'],
        ['Audio', 'Sound effects, music and voice'],
        ['QA and playtest', 'Test plans, bug tracking and player sessions'],
        ['Community and live operations', 'Updates, events, player feedback and moderation']
      ] },
      { type: 'titled', title: 'Still to plan', items: [
        { title: 'Platforms', line: 'Which devices it must run well on (PC, console, mobile), and the memory and performance budget for each.' },
        { title: 'Accessibility', line: 'Readable text, colour-blind safe colours, subtitles, remappable controls and difficulty options.' },
        { title: 'Localisation', line: 'Which languages at launch, and keeping on-screen text out of pictures so it can be translated.' },
        { title: 'Live operations', line: 'The update rhythm after launch: new content, events, seasons and how players hear about them.' },
        { title: 'Testing', line: 'Internal playtests each milestone, outside playtests from the vertical slice, and a bug-tracking routine.' },
        { title: 'Analytics', line: 'What to measure from day one: retention, session length, where players quit, and what they play most.' },
        { title: 'Rating and compliance', line: 'Confirm the age rating, and check Epic\'s current rules for publishing and earning before launch.' }
      ] }
    ], tally(['rules', 'rules', 'rules']));
  }

  /* ================= 8. Appendix ================= */
  const risks = (blocksOf('scope').find((b) => b.type === 'titled' && b.title === 'Risks') || { items: [] }).items.slice();
  /* A game about reading a face, and characters whose faces do not move: said at once, with a way round it. */
  if (own && readsFaces(record) && !risks.some((r) => /\bfac(?:e|es|ial)\b/i.test(`${r.title} ${r.line}`))) risks.unshift({ title: 'Faces have to change', line: FACES_LINE });
  const open = [];
  ['team', 'timeAvailable', 'logicBy', 'assetsBy', 'ageBand', 'tone', 'setting'].forEach((f) => { if (!conf[f] && !sure[f] && !(f === 'setting' && record.worldText)) open.push(`${f === 'timeAvailable' ? 'Time available' : f === 'logicBy' ? 'How the game logic is made' : f === 'assetsBy' ? 'Where the assets come from' : f === 'ageBand' ? 'The age range' : f.charAt(0).toUpperCase() + f.slice(1)} is Forge's best guess; confirm it.`); });
  if (!dropsSection(record, 'business') && (!record.business || !record.business.done)) open.push('The business case is a rules-only draft; read it and accept or change it.');
  if (own) open.unshift(...openQuestions(own, (sheet && sheet.open) || []));
  if (own ? !sheet : !ai) open.push('The prose is rule-written. Generate the AI draft for fuller wording.');
  section('appendix', 'Risks, open questions and sources', 'What could go wrong, what is still open, and how much of this document is the creator\'s own words.', [
    { type: 'titled', title: 'Risks', items: risks.concat(parts && parts.needs && noCode ? [{ title: 'It may need code', line: dot(parts.why || 'The devices alone may not do its main rule') }] : [], risksCard && !dropsSection(record, 'business') ? risksCard.lines.map((l) => ({ title: 'Business check', line: l })) : []).slice(0, 8) },
    { type: 'list', title: 'Open questions', items: open.length ? open : ['Nothing is open: every choice was made by the creator.'] },
    { type: 'meter', title: 'How complete is each section', summary: false },
    sheet ? { type: 'callout', text: 'The rules, levels, screens and parts lists were written by an AI from the creator\'s words and answers. Anything it added is marked as a suggestion. Read them before building.' } : null,
    record.realHistory ? { type: 'callout', text: `Publishing note: ${RULES_LINE} Epic's rules: ${RULES_LINK}${record.realHistory === 'hate' ? ' Sketches in this document show plain uniforms; a real production would decide on period insignia.' : ''}` } : null,
    { type: 'callout', text: `Text marked "AI draft" was written by an AI from the creator's answers and has not been checked. Everything else comes from the creator's answers or from Forge's rules and library. Device data: ${dataset.title || 'Forge UEFN device data'}${dataset.version ? ` (version ${dataset.version})` : ''}. This is a design document, not Epic's rules; check Epic's current rules before publishing.` }
  ], tally(['rules', 'rules', 'rules']));

  /* ---------- the last check: the document against what they said (gdd-check.js) ---------- */
  let taken = 0;
  if (own) {
    const checked = checkSections(sections, own, record, front && Array.isArray(front.fixes) ? front.fixes : []);
    taken = checked.taken;
    sections.splice(0, sections.length, ...checked.sections);
    for (const e of editable) { const b = sections.flatMap((x) => x.blocks).find((x) => x.editId === e.id); if (b) e.text = b.text; }
  }

  /* ---------- the "how close is it" meter ---------- */
  const pct = (p) => { const n = p.answers + p.rules + p.ai + p.missing || 1; return Math.round(((p.answers * WORTH.answers + p.ai * WORTH.ai + p.rules * WORTH.rules) / n) * 100); };
  const completeness = {
    sections: sections.map((s) => ({ id: s.id, title: s.title, ...s.parts, pct: pct(s.parts) })),
    overall: 0,
    line: ''
  };
  const sum = completeness.sections.reduce((p, s) => ({ answers: p.answers + s.answers, rules: p.rules + s.rules, ai: p.ai + s.ai, missing: p.missing + s.missing }), { answers: 0, rules: 0, ai: 0, missing: 0 });
  const n = sum.answers + sum.rules + sum.ai + sum.missing || 1;
  const share = (v) => Math.round((v / n) * 100);
  completeness.overall = pct(sum);
  completeness.line = `${completeness.overall}% complete: ${share(sum.answers)}% from your answers, ${share(sum.rules)}% from Forge's rules, ${share(sum.ai)}% AI-drafted${sum.missing ? `, ${share(sum.missing)}% still missing` : ''}.`;
  sections.forEach((s) => s.blocks.forEach((b) => { if (b.type === 'meter') b.data = b.summary ? { line: completeness.line, overall: completeness.overall, sum: { answers: share(sum.answers), rules: share(sum.rules), ai: share(sum.ai), missing: share(sum.missing) } } : { items: completeness.sections }; }));

  /* ---------- cover ---------- */
  const theme = THEMES[category] || THEMES.adventure_rpg;
  const six = swatchBlock ? swatchBlock.items : [];
  const hex = (role) => (six.find((s) => s.role === role) || {}).hex;
  const colours = { bg: hex('background') && /^#[0-9a-f]{6}$/i.test(hex('background')) ? hex('background') : theme.colours.bg, a: hex('main') || theme.colours.a, b: hex('secondary') || theme.colours.b, c: hex('accent') || theme.colours.c };
  const name = base.meta.name;
  const cover = {
    name, title: 'Game Design Document', tagline: own ? (sheet && sheet.tagline) || '' : theme.tag, eyebrow: base.cover.eyebrow, strapline,
    facts: base.cover.facts, theme: { pdf: theme.pdf, screen: theme.screen, upper: theme.upper, colours }, art: coverArt(category, name, colours)
  };
  /* The picture: chosen from the game's own answers (gdd-covers.js chooseCover), never picked by hand. 'shapes' is the drawn fallback. */
  const chosen = chooseCover({ artFamily: record.artFamily, category, gameTypeKey: record.gameTypeKey, tone: record.tone });
  cover.chosen = chosen.id;
  cover.why = chosen.why;
  cover.pic = own || chosen.id === 'shapes' ? null : coverPiece(chosen.id);
  /* A game of their own has its own picture on the cover, or plain colours: never a stock drawing of another game. */
  if (own) { cover.photo = worldPic && !isRealBrand(record.brandKey) ? worldPic : null; cover.art = [{ k: 'rect', x: 0, y: 0, w: 1, h: 1, c: colours.bg }, { k: 'rect', x: 0, y: 0.58, w: 1, h: 0.03, c: colours.a }, { k: 'rect', x: 0, y: 0.61, w: 1, h: 0.012, c: colours.c }]; }
  /* The logo was chosen on a dark screen: a pale cover keeps the lettered name, but one in one ink turns black there. */
  const dark = (hex) => { const n = parseInt(String(hex || '').slice(1), 16) || 0; return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) < 140; };
  if (logo && (logoInk || dark(colours.bg))) Object.assign(cover, { logo, logoGround: colours.bg, logoTurn: Boolean(logoInk && !dark(colours.bg)) });
  cover.tones = toneColours(colours);
  const meta = { ...base.meta, pro: true, category, completeness: completeness.overall, depth: depth ? depth.id : null, purpose: why ? why.id : null };

  return { pro: true, meta, cover, brief: base.brief, sections, completeness, editable, timeline, tech, mock, own: Boolean(own), sheet: Boolean(sheet), taken };
}

export { SCALE, levelCount };
