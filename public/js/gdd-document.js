/**
 * gdd-document.js - the game design document as data: everything the sign-off page shows and the PDF prints.
 *
 * One function, `buildGddDocument`, turns a design record into the whole document. It draws on three
 * sources and keeps them apart (support/gdd-design-record.md, sections 2 and 4):
 *
 *   derived    from the guide's catalogue (public/data/uefn_device_logic.json): what the game type is, its
 *              core loop, the device plan the answers resolve to, the layout tip, the rules of play;
 *   assembled  from the content library (public/js/gdd-library.js): the hook, pillars, art, palette,
 *              fonts, level pacing, the first minute, audio and risks;
 *   authored   from the creator: the name, who it is for, market, team and time, and any assembled
 *              section they rewrote on the sign-off page.
 *
 * The sign-off page and the PDF renderer both read this model and nothing else, so what was signed and
 * what was downloaded cannot disagree. No DOM, no network, no model calls: the same record, edits and
 * library always build the same document.
 *
 * Blocks are plain objects with a `type`:
 *   para      { text, editId?, edited? }          a paragraph; editId marks it as rewritable on sign-off
 *   facts     { items: [{ label, value }] }        a strip of labelled facts
 *   loop      { entry, steps: [], outcomes: [{ label, detail }] }
 *   cards     { items: [{ title, line }] }
 *   list      { items: [string], ordered? }
 *   titled    { items: [{ title, line }] }        a list whose items lead with a bold title
 *   table     { head: [], rows: [[]] }
 *   swatches  { items: [{ role, name, hex, use }], rule }
 *   fonts     { items: [{ voice, family, licence, why, rule }] }
 *   devices   { phases: [{ label, blurb, devices: [{ name, purpose, settings: [{ name, text, changed }] }] }] }
 *   question  { prompt, text, fieldId }          an authored question; `text` is the creator's answer or ''
 */

import { assembleGdd } from './gdd-library.js';
import { rebuildDevices } from './guide/resolve.js';
import { effectiveCoreLoop, effectiveLayoutTip } from './guide/data.js';
import { guideAnswers, isRealBrand, profileDefaults, valueLabel, winFromAnswers } from './design-record.js';
import { artDirection, lookEntry } from './design-looks.js';
import { briefOf, briefSource, pickedByHand } from './look-brief.js';
import { routeSummary } from './route/apply.js';
import { dropsSection } from './project-scope.js';
import { worldDocLines } from './world-lists.js';
import { businessSummary } from './business/engine.js';
import { ownGame } from './own-game.js';
import { sentences } from './own-words.js';
import { castPrompts, colourUses, ownSections, ruleRows, typeOf, whoRow } from './gdd-own.js';
import { fitSheet } from './gdd-check.js';

/** Device roles in the order a build happens (the same grouping as tools/gdds/model.mjs). */
const BUILD_PHASES = [
  { id: 'foundation', label: 'Foundation', blurb: 'Spawns, rounds, teams and the rules the island starts with.', roles: ['player_setup', 'game_loop', 'zones_boundaries'] },
  { id: 'loop', label: 'The loop', blurb: 'The devices that make the game recommence: objectives, scoring, progression.', roles: ['economy_progression', 'structures_interactables'] },
  { id: 'opposition', label: 'Opposition and hazards', blurb: 'Whatever the player is up against, and whatever can hurt them.', roles: ['monster_setup', 'npc_setup', 'combat_hazards'] },
  { id: 'movement', label: 'Movement and space', blurb: 'Traversal, vehicles and the shape of the playable area.', roles: ['traversal_vehicles'] },
  { id: 'feedback', label: 'Feedback', blurb: 'What the player is told: HUD, prompts, and the atmosphere around them.', roles: ['ui_feedback', 'environment_atmosphere'] }
];

/** The authored questions the document asks, and where each answer lives on the record's `authored` map. */
export const AUTHORED_QUESTIONS = {
  audience: 'Who is it for, and why will they come back?',
  market: 'Where does it sit among the islands people already play, and how will it make money, if at all?'
};

/** The assembled paragraphs a creator may rewrite on the sign-off page, by edit id. */
export const EDITABLE = {
  hook: 'The hook',
  artLead: 'Art direction',
  colourRule: 'Colour rule',
  levelLayout: 'Level layout',
  pacingNote: 'Pacing note',
  audio: 'Audio',
  /* The AI-drafted detailed sections (2026-12-07): every one can be rewritten on the sign-off page like the assembled ones. */
  ai_overview: 'Overview',
  ai_pillars: 'Pillars',
  ai_coreLoop: 'Core loop',
  ai_progression: 'Progression',
  ai_artDirection: 'Art direction notes',
  ai_audience: 'Audience',
  ai_monetisation: 'Monetisation',
  ai_scopeRisks: 'Scope and risks',
  ai_devicesVerse: 'Devices and Verse notes'
};

/** The AI sections in the order the detailed design reads, each with the title it prints under. */
export const AI_SECTIONS = [
  ['overview', 'Overview'], ['pillars', 'Pillars'], ['coreLoop', 'Core loop'], ['progression', 'Progression'],
  ['artDirection', 'Art direction notes'], ['audience', 'Audience'], ['monetisation', 'Monetisation'],
  ['scopeRisks', 'Scope and risks'], ['devicesVerse', 'Devices and Verse notes']
];

/**
 * Build the document.
 *
 * @param {object} input
 * @param {object} input.dataset   the guide's parsed catalogue (guide/data.js parseData)
 * @param {object} input.lib       the loaded content library (gdd-library.js loadLibrary)
 * @param {object} input.record    the design record (design-record.js)
 * @param {object} [input.edits]    { [editId]: text } - assembled paragraphs the creator rewrote
 * @param {object} [input.authored] { audience, market } - the creator's answers to the authored questions
 * @param {object} [input.signoff]  { signedBy, signedOn, version } once signed
 * @param {string} [input.date]     ISO date for the cover, so a document is reproducible
 * @param {object} [input.ai]       the AI-drafted detailed sections ({ overview, pillars, ... }, server/gdd-write.mjs); none means today's document, unchanged
 */
/** Team or time as the document states it: a value the creator has not chosen is Forge's best guess, and says so. */
function profileValue(record, field) {
  const label = valueLabel(field, record[field]);
  if (!label) return 'Not given';
  return (record.confirmed || {})[field] ? label : `${label} (best guess)`;
}

export function buildGddDocument({ dataset, lib, record, edits = {}, authored = {}, signoff = null, date = null, ai = null, front = null }) {
  const type = dataset.gameTypes[record.gameTypeKey];
  if (!type) throw new Error(`buildGddDocument: no game type "${record.gameTypeKey}"`);
  const category = dataset.gameCategories.find((c) => c.id === type.category) || null;
  const brand = isRealBrand(record.brandKey) ? dataset.brands.find((b) => b.id === record.brandKey) || null : null;
  const libType = (lib.gameType || {})[record.gameTypeKey] || null;
  const asm = assembleGdd(lib, record);
  /* A game somebody described is told as that game (own-game.js), never as the nearest Fortnite setup. */
  const own = ownGame(record, dataset);
  const sheet = own ? fitSheet(front, own) : null;
  const s = own ? ownSections(asm.sections, record, own, sheet) : asm.sections;
  const answers = guideAnswers(dataset, record);
  const plan = rebuildDevices(dataset, record.gameTypeKey, answers);
  const setupLoop = own ? null : effectiveCoreLoop(dataset, record.gameTypeKey, answers);
  /* The front page in the game's own terms (server/gdd-front.mjs, 2026-12-21): the AI's loop steps and how it is won and lost,
   * over the setup's own; with none, the setup's loop stands. */
  const fr = sheet || (front && typeof front === 'object' ? front : null);
  const frSteps = fr && Array.isArray(fr.loopSteps) && fr.loopSteps.length >= 3 ? fr.loopSteps : null;
  const frOut = fr && fr.win ? [{ label: own && own.noWin ? 'HOW IT ENDS' : 'WIN', detail: fr.win }, ...(fr.lose ? [{ label: 'LOSE', detail: fr.lose }] : [])] : null;
  const loop = setupLoop && fr && (frSteps || frOut)
    ? { ...setupLoop, ...(frSteps ? { entry: frSteps[0], loop: frSteps.slice(1) } : {}), ...(frOut ? { outcomes: frOut } : {}), aiDraft: true }
    : setupLoop || (frSteps ? { entry: frSteps[0], loop: frSteps.slice(1), outcomes: frOut || [], aiDraft: true } : null);
  const layoutTip = own ? null : effectiveLayoutTip(dataset, record.gameTypeKey);

  const edited = (id, text) => (typeof edits[id] === 'string' && edits[id].trim() ? { text: edits[id].trim(), edited: true } : { text, edited: false });
  const para = (text, editId) => (editId ? { type: 'para', editId, ...edited(editId, text) } : { type: 'para', text });
  const question = (fieldId) => ({ type: 'question', fieldId, prompt: AUTHORED_QUESTIONS[fieldId], text: String(authored[fieldId] || '').trim() });

  const typeLabel = own ? typeOf(own, sheet) : (libType && libType.parts.noun) || type.label;
  const verb = libType && libType.parts.defaults ? valueLabel('verb', libType.parts.defaults.verb) : '';
  const facts = own ? [
    { label: 'Game type', value: typeLabel }, { label: 'Players', value: own.players }, { label: 'How long', value: own.session },
    { label: 'View', value: own.view }, { label: 'World', value: own.levels.one ? own.levels.what : own.levels.n ? `${own.levels.n} ${own.levels.what}` : '' }
  ].filter((f) => f.value) : [
    { label: 'Game type', value: typeLabel },
    { label: 'Players', value: valueLabel('players', record.players) },
    { label: 'Player count', value: valueLabel('playerCount', record.playerCount) },
    { label: 'World', value: valueLabel('world', record.world) },
    { label: 'Session', value: valueLabel('session', record.session) }
  ];
  const outcomes = (loop && loop.outcomes) || [];
  /* How a game ends is not always a WIN: "COMPLETE" (finish the story), "ENDLESS" and "ONGOING" (no finish line) are
   * how it ends too, so they fill that row rather than the Lose row; LOSE, RETRY and NEXT ROUND are the other side. */
  const win = outcomes.filter((o) => /win|complete|endless|ongoing/i.test(o.label));
  const lose = outcomes.filter((o) => !/win|complete|endless|ongoing/i.test(o.label));

  /* How it is won (2026-12-06): the creator's pick, in its own wording; a game with no pick keeps what its core loop says. */
  const winId = record.win || winFromAnswers(dataset, record.gameTypeKey, record.answers);
  const winEntry = winId && lib.winConditions ? lib.winConditions.conditions.find((c) => c.id === winId) : null;
  const clock = winEntry && winEntry.timed && record.session ? ` The match lasts as long as the session length chosen (${valueLabel('session', record.session).toLowerCase()}).` : '';
  const winRows = frOut
    ? [['Win (AI draft)', fr.win], ...(fr.lose ? [['Lose (AI draft)', fr.lose]] : [])]
    : winEntry
    ? [[winId === 'no-win' ? 'How it ends' : 'Win', winEntry.win + clock], ...(lose.length && winId !== 'no-win' ? [['Lose', lose.map((o) => o.detail).join(' / ')]] : [])]
    : [
        ...(win.length ? [[win.some((o) => /endless|ongoing/i.test(o.label)) ? 'How it ends' : 'Win', win.map((o) => o.detail).join(' / ')]] : []),
        ...(lose.length ? [['Lose', lose.map((o) => o.detail).join(' / ')]] : [])
      ];

  /* ---------- the device plan, grouped by the order it is built in ---------- */
  const phases = BUILD_PHASES.map((phase) => ({
    label: phase.label,
    blurb: phase.blurb,
    devices: phase.roles.flatMap((role) => ((plan.groups.find((g) => g.role === role) || {}).devices || []).map(deviceRow))
  })).filter((p) => p.devices.length);
  const placed = new Set(phases.flatMap((p) => p.devices.map((d) => d.name)));
  const rest = plan.devices.filter((d) => !placed.has(d.name)).map(deviceRow);
  if (rest.length) phases.push({ label: 'Also needed', blurb: 'Devices the plan includes outside the phases above.', devices: rest });

  const sections = [];
  const add = (id, title, lead, blocks) => sections.push({ id, number: sections.length + 1, title, lead, blocks: blocks.filter(Boolean) });

  add('summary', 'Summary', own ? own.kindLine : type.description || '', [
    s.hook ? para(s.hook, 'hook') : null,
    { type: 'facts', items: facts },
    loop ? { type: 'loop', entry: loop.entry, steps: loop.loop || [], outcomes } : null,
    s.pillars ? { type: 'cards', title: 'Pillars', items: s.pillars } : null,
    question('audience')
  ]);

  /* The detailed design (2026-12-07): prose an AI drafted from every answer and the business case, only when it was asked for
   * and came back. Marked as an AI draft and editable like any assembled paragraph; with no AI the document is as before. */
  if (ai && typeof ai === 'object') {
    const aiPara = (key, title, text) => ({ ...para(text, `ai_${key}`), title: `${title} (AI draft)`, aiDraft: true });
    const blocks = AI_SECTIONS.map(([key, title]) => {
      if (key === 'pillars') {
        const items = Array.isArray(ai.pillars) ? ai.pillars.filter((p) => p && p.title && p.line) : [];
        return items.length ? aiPara('pillars', title, items.map((p) => `${String(p.title).replace(/[.]$/, '')}. ${p.line}`).join(' ')) : null;
      }
      return typeof ai[key] === 'string' && ai[key].trim() ? aiPara(key, title, ai[key].trim()) : null;
    });
    if (blocks.some(Boolean)) {
      add('detail', 'Detailed design', 'Written by an AI from your answers and your business case. It is a draft: check every line, and rewrite any paragraph that is not right.', blocks);
    }
  }

  /* The gameplay question route's answers (2026-12-07), in words: what players do, who it is for, how it is structured and
   * progresses, how players play together, how long it lasts, the rules and how it is won. Every line comes from an answer. A
   * design that did not come through the route (the randomiser, the chat, an older link) has none, and no section is made. */
  const gameplay = routeSummary(record.route, dataset, { business: dropsSection(record, 'business') });
  if (gameplay.sections.length) {
    add('gameplay', 'How it plays', 'Built only from your answers to the gameplay questions.', gameplay.sections.map((sec) => ({ type: 'list', title: sec.title, items: sec.lines })));
  }

  /* Art direction (2026-12-06): the setting, the tone, the art style, the colours and every look choice in one section.
   * A record with no look choices (an older link, a library without looks) keeps the two sections it had before. */
  const settingPlace = (lib.setting || {})[record.setting];
  const direction = s.art && lib.looks && !(record.artStyle === undefined && record.hudAmount === undefined)
    ? artDirection(lib, record, { place: { colours: s.typeAndColour ? s.typeAndColour.palette : [], phrase: own ? (record.worldText ? `described as: ${sentences(record.worldText, 200)}` : '') : !brand && settingPlace ? settingPlace.parts.phrase : '' }, brandLabel: brand ? brand.label : '' })
    : null;
  if (direction) {
    /* The set line for the place and the feeling has a light of its own in it; what they named has another, and leads. */
    const lead = brand ? null : briefOf(record);
    add('art', 'Art direction', null, [
      para(own ? [s.art.lead, lead ? `It looks ${briefSource(lead)}: ${lead.made.charAt(0).toLowerCase()}${lead.made.slice(1)}.` : ''].filter(Boolean).join(' ') : lead && !pickedByHand(record, 'artStyle') ? `It looks ${briefSource(lead)}: ${lead.made.charAt(0).toLowerCase()}${lead.made.slice(1)}.` : s.art.lead, 'artLead'),
      /* The creator's own direction (2026-12-14, the design council): their feeling, references, what makes it theirs,
       * what it must keep and never be. Only what they gave; nothing is made up for an empty field. */
      direction.guide && direction.guide.sections.some((x) => ['feel', 'refs', 'signature', 'keep', 'never'].includes(x.id))
        ? { type: 'titled', title: 'Your direction', items: direction.guide.sections.filter((x) => ['feel', 'refs', 'signature', 'keep', 'never'].includes(x.id)).map((x) => ({ title: x.title, line: x.text })) }
        : null,
      /* The world and the starter pack (2026-12-21, world-lists.js): setting, theme, asset base, gameplay kit, the pack's pieces. */
      !brand && !own && worldDocLines(lib, record).length ? { type: 'titled', title: 'World and starter pack', items: worldDocLines(lib, record) } : null,
      { type: 'titled', title: 'The look, one choice at a time', items: own ? direction.rows.filter((x) => x.title !== 'HUD').map((x) => (x.title === 'Characters' ? { ...x, line: whoRow(record, own, x.line) } : x.title === 'UI style' ? { ...x, line: `${((record.over || {}).look || {}).menus ? x.line.replace(/\.$/, '') : sentences(x.line, 60).split('. ')[0].replace(/\.$/, '')}. What is on the screen is under Screens and mock-ups.` } : x)) : direction.rows },
      { type: 'swatches', items: own ? colourUses(own, sheet, direction.colours) : direction.colours },
      s.typeAndColour && s.typeAndColour.colourRule ? para(s.typeAndColour.colourRule, 'colourRule') : null,
      s.typeAndColour ? { type: 'fonts', items: s.typeAndColour.fonts } : null,
      s.art.inspirations.length ? { type: 'titled', title: 'Inspirations', items: s.art.inspirations } : null,
      s.art.awayFromDefault.length ? { type: 'table', title: 'Moving away from the default look', head: ['Default Fortnite', 'This game'], rows: s.art.awayFromDefault.map((r) => [r.fortnite, r.ours]) } : null,
      { type: 'para', title: 'Image prompt', text: direction.prompt },
      direction.guide && direction.guide.block ? { type: 'para', title: 'Style block (starts every image prompt)', text: `${direction.guide.block}. Avoid: ${direction.guide.negatives}.` } : null,
      direction.guide && (!own || castPrompts(record, own, direction.guide.prompts).length) ? { type: 'titled', title: 'Image prompts for the cast', items: own ? castPrompts(record, own, direction.guide.prompts) : [{ title: 'A character you add', line: direction.guide.prompts.character }] } : null,
      brand ? { type: 'list', title: `${brand.label} usage rules`, items: brandRules(brand) } : null
    ]);
  } else {
    add('art', 'Art style and inspirations', null, s.art ? [
      para(s.art.lead, 'artLead'),
      { type: 'titled', title: 'Inspirations', items: s.art.inspirations },
      { type: 'table', title: 'Moving away from the default look', head: ['Default Fortnite', 'This game'], rows: s.art.awayFromDefault.map((r) => [r.fortnite, r.ours]) },
      brand ? { type: 'list', title: `${brand.label} usage rules`, items: brandRules(brand) } : null
    ] : [para('The setting for this game has no library content yet.')]);

    add('type', 'Type and colour', null, s.typeAndColour ? [
      { type: 'swatches', items: s.typeAndColour.palette },
      para(s.typeAndColour.colourRule, 'colourRule'),
      { type: 'fonts', items: s.typeAndColour.fonts }
    ] : []);

  }

  add('level', 'Level design', null, s.level ? [
    para(s.level.layout, 'levelLayout'),
    { type: 'list', title: 'Layout rules', items: s.level.rules },
    layoutTip ? { type: 'para', title: 'The layout tip', text: layoutTip } : null,
    { type: 'table', title: 'Pacing', head: ['When', 'What happens'], rows: s.level.pacing.map((p) => [p.label, p.text]) },
    para(s.level.pacingNote, 'pacingNote'),
    { type: 'cards', title: 'Key locations', items: s.level.places.map((p) => ({ title: p.name, line: p.line })) },
    { type: 'para', title: 'Greybox first', text: s.level.greybox }
  ] : []);

  add('rules', 'Rules and player experience', null, [
    {
      type: 'table',
      title: 'Rules of play',
      head: ['Rule', 'This game'],
      rows: own ? ruleRows(own, sheet) : [
        ['Players', `${valueLabel('playerCount', record.playerCount)}, ${valueLabel('players', record.players).toLowerCase()}`],
        ['Session', valueLabel('session', record.session)],
        /* Camera and controls (2026-12-06), asked after the game type's questions. */
        ...(record.camera ? [['Camera', valueLabel('camera', record.camera)]] : []),
        ...(record.controls ? [['Controls', valueLabel('controls', record.controls)]] : []),
        ...winRows,
        ...answers.map((a) => [a.qPrompt, a.optionLabel])
      ]
    },
    s.firstMinute ? { type: 'list', title: 'The first 60 seconds', ordered: true, items: s.firstMinute } : null
  ]);

  add('systems', 'Systems and audio', `${plan.counts.devices} devices, grouped in the order you build them.`, [
    { type: 'devices', phases },
    s.audio ? para(s.audio, 'audio') : null,
    /* Moved here from Art direction (2026-12-08): the art direction says what the game looks like, and this part says
     * what that takes in UEFN. */
    direction ? { type: 'titled', title: 'Is the look doable in UEFN?', items: [{ title: direction.doable.text.replace(/[.]$/, ''), line: '' }, ...direction.doable.items] } : null,
    direction && direction.build.length ? { type: 'titled', title: 'Making the look in UEFN', items: direction.build } : null
  ]);

  /* Business case (2026-12-07): only when the creator's picks replace the players' outfits with custom ones, because that
   * costs engagement payouts. No custom outfit, no section (never an empty one). Wording is library data (looks.json,
   * outfits.custom-everyone.businessCase): Edward's summary of Epic's policy, checked 2026-12-07. */
  const outfitPick = record.outfit && lib.looks ? lookEntry(lib, 'outfit', record.outfit) : null;
  const biz = outfitPick && outfitPick.businessCase ? outfitPick.businessCase : null;
  /* The business case cards (2026-12-07), when the creator made one: audience, what is different, pitch, similar games, how it
   * earns and the risks, each marked where a model wrote it. Always the first thing in the section. */
  const cards = record.business && lib.business ? businessSummary(record, record.business, lib) : [];
  if (biz || cards.length) {
    add('business', 'Business case', biz ? biz.lead : 'A rough business case, from the few details the guide holds. Guesses are marked.', [
      cards.length ? { type: 'titled', title: 'The business case cards', items: cards.map((c) => ({ title: `${c.title}${c.source === 'ai' ? ' (AI draft)' : ''}`, line: c.lines.join(' ') })) } : null,
      biz ? { type: 'titled', title: biz.title, items: biz.points } : null,
      biz ? { type: 'para', title: 'When it is worth it', text: biz.worthIt } : null,
      biz ? { type: 'para', title: 'Check before you publish', text: `${biz.note} https://legal.epicgames.com/fortnite/developer-rules` } : null
    ]);
  }

  /* A type the library has not reviewed has a draft size (inferred-defaults.json), so its rough size is a guess too. */
  const draftSize = !asm.scope && profileDefaults(lib, record).timeAvailable;
  const roughSize = asm.scope ? asm.scope.label : draftSize ? `${valueLabel('timeAvailable', draftSize)} (best guess)` : '';
  add('scope', 'Scope and risks', null, [
    {
      type: 'facts',
      items: [
        { label: 'Rough size', value: roughSize },
        { label: 'Experience', value: valueLabel('experienceLevel', record.experienceLevel) },
        { label: 'Team', value: profileValue(record, 'team') },
        { label: 'Time available', value: profileValue(record, 'timeAvailable') },
        { label: 'Game logic', value: profileValue(record, 'logicBy') },
        { label: 'Assets', value: profileValue(record, 'assetsBy') }
      ]
    },
    s.risks ? { type: 'titled', title: 'Risks', items: s.risks } : null,
    question('market')
  ]);

  const editedCount = Object.keys(EDITABLE).filter((id) => typeof edits[id] === 'string' && edits[id].trim()).length;
  const strapline = own ? s.strapline : asm.strapline;

  return {
    meta: {
      name: String(record.name || '').trim() || 'Untitled game',
      version: (signoff && signoff.version) || 'Draft',
      date: date || new Date().toISOString().slice(0, 10),
      status: signoff ? 'signed' : 'draft',
      signedBy: signoff ? signoff.signedBy : '',
      signedOn: signoff ? signoff.signedOn : '',
      source: record.source || 'guided',
      categoryLabel: category ? category.label : '',
      typeLabel,
      brandLabel: brand ? brand.label : 'Original',
      verb,
      editedCount,
      missing: asm.missing,
      provenance: asm.sources
    },
    cover: { name: String(record.name || '').trim() || 'Untitled game', strapline, facts, eyebrow: [category && !own ? category.label : '', typeLabel].filter(Boolean).join(' › ') },
    brief: {
      whatItIs: own ? s.hook : type.description || '',
      hook: (edits.hook && edits.hook.trim()) || s.hook || '',
      loop: loop ? { entry: loop.entry, steps: loop.loop || [], outcomes } : null,
      pillars: s.pillars || [],
      deviceCount: plan.counts.devices,
      firstDevices: phases.flatMap((p) => p.devices.map((d) => d.name)).slice(0, 8),
      scope: roughSize
    },
    sections
  };
}

function deviceRow(device) {
  return {
    name: device.name,
    purpose: device.purpose || '',
    settings: (device.settings || []).map((setting) => {
      const changed = setting.rows.filter((r) => r.isOverride);
      const general = setting.rows.find((r) => !r.isOverride);
      return { name: setting.name, text: (changed.length ? changed.map((r) => r.text).join(' ') : general ? general.text : ''), changed: changed.length > 0 };
    })
  };
}

/** A brand's usage rules as short lines, from the catalogue's restriction screen data. */
function brandRules(brand) {
  const lines = [];
  if (brand.caveat) lines.push(brand.caveat);
  const conf = brand.restriction_confirmation || {};
  for (const section of conf.sections || []) for (const rule of section.rules || []) lines.push(rule);
  if (conf.guidelines_url) lines.push(`Full guidelines: ${conf.guidelines_url}`);
  return lines.slice(0, 12);
}
