/**
 * describe-world.mjs - "Describe your game" also guesses where it is set, what it is about and how it looks (2026-12-21, the
 * tested lists; the hub's ArtStyles_QuestionFlow page). It runs beside describe-answers.mjs, so the review screen can show
 * setting, theme and (for a named game) art style tiles, ticked when the AI is sure.
 *
 * The lists come from the server's own copy of public/data/library/world-lists.json (50 settings, 65 themes) and looks.json
 * (Forge's 28 art styles), never from the request. Every id is checked against them; anything else is dropped. In testing
 * (round 3/4) the AI was right 97-100% of the time it said it was sure of the setting and the themes, but sure of the art style
 * only from a named game; so the style is never sure without one.
 *
 * Since 2026-12-28 the guide opens with how the game plays, and the place and the subject are asked in the design walk. So everything here
 * is a suggestion for that page, unless the creator's own box says it ("in a haunted hospital"): then `said` is true for it. A game
 * they named is there for how it plays, so its setting, subject and look are never taken as the creator's.
 *
 * POST /api/describe-world  { like, text }  ->  { ok: true, setting, settings: [up to 3], themes: [1-2], styles: [up to 3], game,
 *                                         said: { setting, themes }, sure: { setting, themes, style }, conf: { setting, themes, style: sure|likely|guess } }
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { genmediaConfig, callGenMedia, cleanStr, clientAddress, createLimiter, parseJsonReply, readJsonBody, sendJson } from './genmedia.mjs';
import { readBoxes } from './describe-answers.mjs';
import { plain } from './describe-read.mjs';
import { bothBoxes, boxesForAi, boxesOf } from '../public/js/two-boxes.js';

export const DESCRIBE_WORLD_PATH = '/api/describe-world';

const here = path.dirname(fileURLToPath(import.meta.url));
let LISTS = null;
/** The setting, theme and style lists, read once from the server's own data. */
export function loadWorldLists(dir = path.join(here, '..', 'public', 'data', 'library')) {
  if (LISTS) return LISTS;
  const world = JSON.parse(fs.readFileSync(path.join(dir, 'world-lists.json'), 'utf8'));
  const looks = JSON.parse(fs.readFileSync(path.join(dir, 'looks.json'), 'utf8'));
  LISTS = { world, styles: looks.styles };
  return LISTS;
}

/** `input` is { like, text }, or a plain string: an old single description. */
export function buildWorldPrompt(input, lists) {
  const { world, styles } = lists;
  const lines = [
    'You read a short description of a video game written by its creator, and pick where it is set, what it is about, and how it looks, from the lists below.',
    'setting: the one setting that fits best, and up to two more that could also fit, best first. Read the definitions; pick by the world the game takes place in.',
    'themes: one or two themes: what the game is about (its subject), best first.',
    'styles: up to three art styles from the style list, best first.',
    'NAMED GAMES: if the description names, or plainly refers to, a game you know ("a Doom clone", "like Stardew Valley"), set "game" to its name and answer from what you know of that game, applying any change the creator describes. Where the game has looked different in different versions, list each version\'s style.',
    'For each of setting, themes and style also say how sure you are: "sure" (you would tick it for the creator without asking), "likely" or "guess". Say "sure" for style only when a named game settles it.',
    'BOX 1, when there is one, names games for how they PLAY: use them only for ideas. BOX 2 is the creator\'s own game: a place or a subject it states always comes first.',
    'In "said", copy the words of BOX 2 that NAME a place ("setting"), such as "an underwater base" or "a haunted hotel", and a subject ("themes"), such as "pirates" or "cooking". Give null when BOX 2 names none. A room, a level, an arena, a map, a track, a dungeon or "a big world" is not a place, and what players do is not one either. The name of a game never counts, and nothing from BOX 1 does.',
    'Reply with one JSON object only, like {"setting":["hellscape","spaceship-and-station"],"themes":["demons-and-occult"],"styles":["nineties-3d","grounded"],"game":"Doom","said":{"setting":"a burning hospital","themes":null},"conf":{"setting":"sure","themes":"sure","style":"likely"}}. No prose.',
    '',
    boxesForAi(input),
    '',
    'Settings (id = name: what it is):'
  ];
  for (const g of world.settingGroups) {
    lines.push(`${g.label}:`);
    for (const id of g.settings) lines.push(`  ${id} = ${world.settings[id].label}: ${world.settings[id].line}`);
  }
  lines.push('', 'Themes (id = name: what it is):');
  for (const g of world.themeGroups) {
    lines.push(`${g.label}:`);
    for (const id of g.themes) lines.push(`  ${id} = ${world.themes[id].label}: ${world.themes[id].line}`);
  }
  lines.push('', 'Art styles (id = name: what it looks like):');
  for (const s of Object.values(styles)) lines.push(`  ${s.id} = ${s.label}: ${s.line}`);
  return lines.join('\n');
}

/** Parts of a game, not places. */
const NOWHERE = /\b(big|small|large|open|whole|each|every|different|new|worlds?|rooms?|levels?|arenas?|maps?|tracks?|race|dungeons?|path|floors?|stages?|places?|areas?|matches|match|rounds?|blocks?|around|through|enemies|monsters|bosses|the|in|on|a|an|of|one|by|to)\b/gi;

const list = (v) => (Array.isArray(v) ? v : v ? [v] : []).filter((x) => typeof x === 'string');

/** Keep only real ids, in order, without repeats. */
export function acceptWorld(reply, lists, input = '') {
  const text = bothBoxes(input);
  const own = plain(boxesOf(input).text);
  const out = { said: { setting: false, themes: false }, setting: null, settings: [], themes: [], styles: [], game: null, sure: { setting: false, themes: false, style: false }, conf: {} };
  if (!reply || typeof reply !== 'object' || Array.isArray(reply)) return out;
  const { world, styles } = lists;
  out.settings = [...new Set(list(reply.setting).concat(list(reply.settings)).filter((id) => world.settings[id]))].slice(0, 3);
  out.setting = out.settings[0] || null;
  out.themes = [...new Set(list(reply.themes).filter((id) => world.themes[id]))].slice(0, 2);
  out.styles = [...new Set(list(reply.styles).concat(list(reply.style)).filter((id) => styles[id]))].slice(0, 3);
  const name = typeof reply.game === 'string' ? cleanStr(reply.game, 60) : reply.game && typeof reply.game.name === 'string' ? cleanStr(reply.game.name, 60) : '';
  /* A named game counts only when the description itself names it (its words are in the text). */
  const first = plain(name).trim().split(' ').sort((a, b) => b.length - a.length)[0] || '';
  if (name && first.length >= 3 && plain(text).includes(` ${first}`)) out.game = name;
  const conf = reply.conf && typeof reply.conf === 'object' ? reply.conf : {};
  /* How sure the AI said it was, for the review screen and for whether the setting is worth asking (public/js/route/decide.js). */
  for (const f of ['setting', 'themes', 'style']) if (['sure', 'likely', 'guess'].includes(conf[f])) out.conf[f] = conf[f];
  out.sure.setting = Boolean(out.setting && conf.setting === 'sure');
  out.sure.themes = Boolean(out.themes.length && conf.themes === 'sure');
  /* The creator's own words, in their own box, and not just the name of a game. */
  const said = reply.said && typeof reply.said === 'object' ? reply.said : {};
  const game = plain(name).trim();
  const states = (v) => {
    const q = typeof v === 'string' ? plain(v) : '';
    const rest = q.trim() && game ? q.replace(` ${game} `, ' ').replace(new RegExp(`\\b${first || '\\B'}\\b`), ' ') : q;
    return q.trim().length >= 3 && own.includes(q) && /[a-z]{3}/.test(rest.replace(/\b(like|game|games|clone|the|and|but|with|style|a|an|of)\b/g, ' '));
  };
  /* Words any game could use say nothing about where this one is. */
  out.said.setting = Boolean(out.setting && states(said.setting) && states(String(said.setting).replace(NOWHERE, ' ').trim().split(/\s+/).sort((x, y) => y.length - x.length)[0]));
  out.said.themes = Boolean(out.themes.length && states(said.themes));
  /* Style is sure only from a named game, and only when that game had one look (a second style means versions differ). */
  out.sure.style = Boolean(out.game && out.styles.length && conf.style === 'sure');
  return out;
}

export function createDescribeWorld({ env = process.env, fetchImpl = fetch, pollMs = 700, lists = null } = {}) {
  return async (body) => {
    const boxes = readBoxes(body);
    if (!boxes) return { ok: false, error: 'Write a few words first.' };
    const cfg = genmediaConfig(env, 'read');
    const empty = (reason) => ({ ok: true, ...acceptWorld(null, { world: { settings: {}, themes: {} }, styles: {} }), guessed: false, reason });
    if (!cfg.ready) return empty('off');
    const l = lists || loadWorldLists();
    try {
      const reply = await callGenMedia({ model: cfg.model, prompt: buildWorldPrompt(boxes, l), env, fetchImpl, pollMs, maxTokens: 600, temperature: 0.1, timeoutMs: 25000, reasoning: 'off', application: 'ForgeMVP describe your game world' });
      const got = acceptWorld(parseJsonReply(reply), l, boxes);
      return { ok: true, ...got, guessed: Boolean(got.setting || got.themes.length || got.styles.length), model: cfg.model };
    } catch (e) {
      console.error('[describe-world] AI call failed:', e && e.message ? e.message : e);
      return empty('failed');
    }
  };
}

export function createDescribeWorldHandler(options = {}) {
  const answer = options.answer || createDescribeWorld(options);
  const limiter = options.limiter || createLimiter({ perMinute: 20 });
  return async (req, res) => {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Use POST.' });
    const address = clientAddress(req);
    if (!limiter(address)) return sendJson(res, 429, { ok: false, error: 'A lot of requests at once. Wait a moment.' });
    const { body, error, status } = await readJsonBody(req, 8 * 1024);
    if (error) return sendJson(res, status, { ok: false, error });
    try {
      return sendJson(res, 200, await answer(body || {}));
    } catch (e) {
      console.error('[describe-world]', e && e.message ? e.message : e);
      return sendJson(res, 200, { ok: true, setting: null, settings: [], themes: [], styles: [], said: {}, guessed: false, reason: 'failed' });
    }
  };
}
