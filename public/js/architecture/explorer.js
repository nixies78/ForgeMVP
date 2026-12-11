/**
 * architecture/explorer.js - the game plans explorer (public/architecture-explorer.html).
 *
 * A visual way to sanity-check each game's plan on the architecture model:
 *   - the list of games with their scores;
 *   - one game's systems as a diagram, in columns (what the player sees, the core every game has, then the modules by
 *     group, then what the game added), with a line wherever two systems talk. Hovering a line shows what goes each
 *     way: events one announces that the other hears, commands one sends the other, and the game's own rules
 *     ("when this happens, do that") that join them;
 *   - the things the game has many of (enemies, items, cards, waves...), each with the settings every one of them has
 *     and the example rows the game's scenarios use;
 *   - its score, fit and review.
 * graphFor() and contentFor() are pure (no DOM) so the tests can check them; the rest draws the page.
 */
import { applyInstance, activeSystems, expand, sendsOf, reactionsOf, ruleLinks, linkSends, checkInstance, fieldsOf } from './check.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ------------------------------------------------------------------ pictures */

/** Line icons (24 x 24, drawn with the text colour). */
const ICONS = {
  gamepad: 'M6 9h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5.4 1.8L15 14H9l-1.6 1.8A3 3 0 0 1 2 14v-1a4 4 0 0 1 4-4zM7.5 11v4M5.5 13h4M16 12h.01M18 14h.01',
  gauge: 'M4 16a8 8 0 1 1 16 0M12 16l4-5M8 20h8',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  camera: 'M3 8h4l2-3h6l2 3h4v11H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  speaker: 'M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11',
  sparkle: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20a7 7 0 0 1 14 0M16 4a3.5 3.5 0 0 1 0 7M18 13.5a7 7 0 0 1 4 6.5',
  cube: 'M12 2l9 5v10l-9 5-9-5V7zM12 12l9-5M12 12v10M12 12L3 7',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  clapper: 'M4 9h16v11H4zM4 9l2-5 14 0-2 5M9 4l-1.5 5M14 4l-1.5 5',
  disk: 'M5 3h11l3 3v15H5zM8 3v6h8V3M8 21v-7h8v7',
  table: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14',
  scale: 'M12 3v18M7 21h10M3 7h18M6 7l-3 7h6zM18 7l-3 7h6z',
  tag: 'M3 3h8l10 10-8 8L3 11zM7.5 7.5h.01',
  dice: 'M4 4h16v16H4zM8.5 8.5h.01M15.5 15.5h.01M15.5 8.5h.01M8.5 15.5h.01M12 12h.01',
  grid: 'M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18',
  run: 'M14 5.5a1.5 1.5 0 1 0 0-.01M9 21l3-6 3 3v3M5 12l4-4 4 1 3 3h3M9 8l-2 5',
  heart: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z',
  pulse: 'M3 12h4l2-5 4 10 2-5h6',
  bag: 'M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2',
  coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15 9h-4a1.5 1.5 0 0 0 0 3h2a1.5 1.5 0 0 1 0 3H9M12 7v2M12 15v2',
  waves: 'M2 8c3-3 5 3 8 0s5 3 8 0 3 0 4 0M2 14c3-3 5 3 8 0s5 3 8 0 3 0 4 0M2 20c3-3 5 3 8 0s5 3 8 0 3 0 4 0',
  castle: 'M4 21V8h3V5h2v3h2V5h2v3h2V5h2v3h3v13zM10 21v-5h4v5',
  cards: 'M8 3h11v15H8zM5 6v15h11',
  ballot: 'M4 10h16v10H4zM8 10V4h8v6M10 7l1.5 1.5L14 6',
  mask: 'M3 6c6-2 12-2 18 0 0 7-3 12-9 12S3 13 3 6zM7.5 10h2.5M14 10h2.5M9 14c2 1 4 1 6 0',
  gift: 'M3 9h18v4H3zM5 13h14v8H5zM12 9v12M12 9C10 5 6 5 6 8s6 1 6 1zM12 9c2-4 6-4 6-1s-6 1-6 1z',
  swords: 'M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M9.5 17.5L21 6V3h-3L6.5 14.5M11 19l-6-6M8 16l-4 4',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  robot: 'M5 8h14v11H5zM12 4v4M9 13h.01M15 13h.01M9 16h6M3 12v3M21 12v3',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 21h8M10 17h4v4h-4z',
  crown: 'M3 8l4 4 5-7 5 7 4-4-2 11H5zM5 19h14',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  chat: 'M4 5h16v11H9l-5 4z',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  door: 'M5 21V4h11v17M3 21h18M13 12h.01',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v6M16 3v6',
  leaf: 'M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  belt: 'M3 9h18v6H3zM7 9v6M11 9v6M15 9v6M19 9v6',
  flask: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7 15h10',
  cloud: 'M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z',
  mic: 'M9 4a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3',
  hand: 'M8 13V5a1.5 1.5 0 0 1 3 0v6M11 10V3.5a1.5 1.5 0 0 1 3 0V10M14 10V5a1.5 1.5 0 0 1 3 0v7M8 13l-2-2a1.5 1.5 0 0 0-2 2l4 5c1.5 2 3 3 6 3a5 5 0 0 0 5-5v-4',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  cart: 'M3 4h3l3 11h10l2-8H7M10 20h.01M17 20h.01',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  path: 'M5 21c0-6 14-4 14-10S9 7 9 3M5 21h.01M9 3h.01',
  car: 'M3 14l2-5h14l2 5v4H3zM7 18v2M17 18v2M7 14h.01M17 14h.01',
  ghost: 'M5 21V10a7 7 0 0 1 14 0v11l-2.3-2-2.4 2-2.3-2-2.3 2-2.4-2zM9.5 10h.01M14.5 10h.01',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  plus: 'M12 5v14M5 12h14'
};
/** Which picture each system gets. */
const SYSTEM_ICON = {
  controller: 'gamepad', hud: 'gauge', menus: 'list', camera: 'camera', audio: 'speaker', feedback: 'sparkle',
  director: 'clapper', flow: 'flag', clock: 'clock', rules: 'scale', random: 'dice', players: 'person', entities: 'cube',
  tags: 'tag', blackboard: 'table', save: 'disk', content: 'table', sync: 'globe', teams: 'people', spawning: 'plus',
  roles: 'mask', voting: 'ballot', communication: 'chat', dialogue: 'chat', space: 'globe', grid: 'grid', interaction: 'hand',
  levels: 'map', procgen: 'dice', building: 'castle', vehicles: 'car', calendar: 'calendar', attributes: 'heart',
  abilities: 'bolt', vitals: 'pulse', combat: 'swords', hazards: 'bolt', ai: 'robot', perception: 'eye', inventory: 'bag',
  pickups: 'gift', economy: 'coin', shop: 'cart', production: 'gear', cards: 'cards', objectives: 'target', scoring: 'trophy',
  win: 'crown', waves: 'waves', turns: 'clock', racing: 'flag', progression: 'star', motion: 'run', vision: 'eye', speech: 'mic',
  offers: 'gift', pathfinding: 'path', lanes: 'path', bulk: 'belt', zones: 'door', tilemap: 'leaf', mystery: 'eye',
  triggers: 'target', relationships: 'heart', tallies: 'list', encounters: 'swords', runmap: 'map', reveals: 'eye',
  pacing: 'pulse', difficulty: 'gauge', squads: 'people', weather: 'cloud', research: 'flask', haunt: 'ghost'
};
const GROUP_ICON = { People: 'people', World: 'globe', Characters: 'person', Things: 'bag', Rules: 'scale' };
/** Which picture each kind of content gets, and its plain name. */
const TABLES = {
  EntityDefs: ['Characters and enemies', 'person'], ItemDefs: ['Items', 'bag'], StructureDefs: ['Buildings and towers', 'castle'],
  WaveDefs: ['Waves', 'waves'], CardDefs: ['Cards', 'cards'], AbilityDefs: ['Abilities and attacks', 'bolt'], WeaponDefs: ['Weapons', 'swords'],
  EffectDefs: ['Effects (damage, buffs, status)', 'sparkle'], AttributeDefs: ['Stats (health, speed...)', 'heart'], LevelDefs: ['Levels and rooms', 'map'],
  RewardPools: ['Reward pools', 'gift'], RecipeDefs: ['Recipes', 'gear'], ShopDefs: ['Shop offers', 'cart'], CurrencyDefs: ['Currencies', 'coin'],
  TileDefs: ['Tiles and crops', 'leaf'], GameRules: ['Game settings', 'scale'], GridDefs: ['The board', 'grid'], PieceDefs: ['Pieces', 'grid'],
  FlowDef: ['Game flow', 'flag'], PhaseDefs: ['Phases', 'flag'], MovementDefs: ['Movement profiles', 'run'], ZoneDefs: ['Zones', 'door'],
  HazardDefs: ['Hazards', 'bolt'], DialogueDefs: ['Dialogue', 'chat'], UnlockDefs: ['Unlocks', 'star'], TagDefs: ['Tags', 'tag'],
  DifficultyDefs: ['Difficulty settings', 'gauge'], EncounterDefs: ['Encounters (fights)', 'swords'], EncounterPools: ['Encounter pools', 'dice'],
  AiDefs: ['AI behaviours', 'robot'], ObjectiveDefs: ['Objectives and tasks', 'target'], RelationshipDefs: ['Relationships', 'heart'],
  RunMapDefs: ['Run map', 'map'], LootTables: ['Loot tables', 'gift'], GenDefs: ['World generation', 'dice'], WeatherDefs: ['Weather', 'cloud'],
  NetworkDefs: ['Networks (belts, pipes, power)', 'belt'], TechDefs: ['Research', 'flask'], SquadDefs: ['Squads', 'people'], RoleDefs: ['Roles', 'mask'],
  InteractionDefs: ['Interactions', 'hand'], TeleportLinks: ['Teleport links', 'link'], VehicleDefs: ['Vehicles', 'car'], CueDefs: ['Cues (sound, effects)', 'speaker'],
  PathDefs: ['Paths and lanes', 'path'], MysteryDefs: ['Mysteries', 'eye'], PhraseDefs: ['Spoken phrases', 'mic'], DirectorDefs: ['Director (pacing)', 'clapper']
};
const CATEGORY_ART = { card_board: 'puzzle_mystery' };
const icon = (name, cls = 'ex-ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name] || ICONS.cube}"/></svg>`;
const spaced = (id) => String(id).replace(/Defs$/, '').replace(/([a-z])([A-Z])/g, '$1 $2');

/* ------------------------------------------------------------------ the plan, as data */

/** Systems that are plumbing rather than parts of the game: the message bus, and the links system (drawn as lines). */
const PLUMBING = new Set(['bus', 'links']);
const COLUMNS = [
  { id: 'screens', title: 'What the player sees and does', line: 'Screens, controls, camera and sound. They show the game and send what the player asks for.' },
  { id: 'core', title: 'Core: in every game', line: 'Time, players, things in the world, saving and the game\'s own rules.' },
  { id: 'People', title: 'People', line: 'Teams, roles, chat, votes, dialogue.' },
  { id: 'World', title: 'World', line: 'The space, the board or map, levels and places.' },
  { id: 'Characters', title: 'Characters', line: 'Stats, abilities, movement, health and AI.' },
  { id: 'Things', title: 'Things', line: 'Items, money, shops, cards, crafting.' },
  { id: 'Rules', title: 'Rules', line: 'Scores, objectives, waves, winning.' },
  { id: 'added', title: 'Added for this game', line: 'Parts the model did not have, which this game\'s plan adds.' }
];

/**
 * One game's plan as a graph: { nodes: [{ id, name, column, icon, purpose, module, owns, handles, emits, extension }],
 * pairs: [{ a, b, items: [{ from, to, kind: event | command | rule, label, detail }] }] }. A pair is drawn as one line;
 * its items say what goes each way.
 */
export function graphFor(arch, inst) {
  const { arch: a, links } = applyInstance(arch, inst);
  const ex = expand(a);
  const on = new Set(activeSystems(ex, inst.modules || []).map((s) => s.id));
  const modules = new Map(a.modules.map((m) => [m.id, m]));
  const systems = ex.systems.filter((s) => on.has(s.id) && !PLUMBING.has(s.id));
  const columnOf = (s) => {
    if (s.extension) return 'added';
    if (s.layer === 'presentation') return 'screens';
    if (!s.when || !s.when.length) return 'core';
    const m = modules.get(s.when[0]);
    return m ? m.group : 'core';
  };
  const nodes = systems.map((s) => {
    const m = s.when && s.when[0] ? modules.get(s.when[0]) : null;
    const column = columnOf(s);
    return {
      id: s.id, name: s.name || s.id, column, extension: Boolean(s.extension),
      icon: SYSTEM_ICON[s.id] || (s.layer === 'presentation' ? 'gauge' : GROUP_ICON[m && m.group] || 'cube'),
      purpose: s.purpose || s.line || s.why || '', module: m ? m.name : '',
      owns: (s.owns || []).filter((d) => a.data.some((x) => x.id === d)), handles: s.handles || [], emits: s.emits || []
    };
  });
  const ids = new Set(nodes.map((n) => n.id));
  const pairs = new Map();
  const add = (from, to, kind, label, detail = '') => {
    if (!ids.has(from) || !ids.has(to) || from === to) return;
    const [x, y] = [from, to].sort();
    const k = `${x}|${y}`;
    if (!pairs.has(k)) pairs.set(k, { a: x, b: y, items: [] });
    const p = pairs.get(k);
    if (!p.items.some((i) => i.from === from && i.kind === kind && i.label === label)) p.items.push({ from, to, kind, label, detail });
  };
  const handlerOf = (c) => systems.find((s) => (s.handles || []).includes(c));
  systems.forEach((s) => (s.emits || []).forEach((e) => systems.forEach((t) => { if ((t.listens || []).includes(e)) add(s.id, t.id, 'event', e); })));
  systems.forEach((s) => sendsOf(s).filter((c) => !c.open).forEach((c) => { const h = handlerOf(c.id); if (h) add(s.id, h.id, 'command', c.id); }));
  // The game's own rules, the systems' built-in reactions and the picked rules: "when this event, send that command".
  const glue = [
    ...links.map((l) => ({ l, by: 'the game\'s rule' })),
    ...reactionsOf(a, inst).map((l) => ({ l, by: 'built in' })),
    ...ruleLinks(a, inst).map((l) => ({ l, by: `the ${l.rule} rule` }))
  ];
  glue.forEach(({ l, by }) => linkSends(l).forEach((x) => {
    const h = handlerOf(x.send);
    if (!h) return;
    systems.filter((s) => (s.emits || []).includes(l.on)).forEach((s) => add(s.id, h.id, 'rule', `when ${l.on}, send ${x.send}`, `${by}${l.id ? `: ${l.id}` : ''}${l.if && l.if.test ? ` (if ${l.if.test})` : ''}`));
  }));
  return { nodes, pairs: [...pairs.values()] };
}

/**
 * Stats a row does not hold itself but points to in another table: an enemy's health is a start value of an attribute,
 * its speed is its movement profile's, its damage is the amount of the effects its abilities apply.
 */
const VIA = {
  startAttributes: { table: 'AttributeDefs', what: 'Start value of each attribute', pick: ['attribute', 'max', 'default'], names: true },
  movementProfile: { table: 'MovementDefs', what: 'Speed and movement come from its movement profile', pick: ['speed', 'accel', 'jump', 'dash'] },
  startAbilities: { table: 'AbilityDefs', what: 'Attacks and powers; damage is the amount of the effects they apply', pick: ['cost', 'cooldown', 'effects', 'targets'] },
  abilities: { table: 'AbilityDefs', what: 'Attacks and powers; damage is the amount of the effects they apply', pick: ['cost', 'cooldown', 'effects', 'targets'] },
  ability: { table: 'AbilityDefs', what: 'The attack it uses', pick: ['cost', 'cooldown', 'effects'] },
  effects: { table: 'EffectDefs', what: 'What each hit does: the attribute it changes (health) and by how much', pick: ['attribute', 'amount', 'duration', 'damageType'] },
  damageEffect: { table: 'EffectDefs', what: 'Damage: the attribute it changes (health) and by how much', pick: ['attribute', 'amount', 'damageType'] },
  useEffect: { table: 'EffectDefs', what: 'What using it does', pick: ['attribute', 'amount', 'duration'] },
  entityDef: { table: 'EntityDefs', what: 'The body it spawns, with that body\'s health, speed and attacks', pick: ['startAttributes', 'movementProfile', 'startAbilities'] },
  member: { table: 'EntityDefs', what: 'The unit each member is, with its health, speed and attacks', pick: ['startAttributes', 'movementProfile', 'startAbilities'] }
};

/** Rows a game's scenarios give for one table, merged and without repeats (first field decides). */
function sampleRows(inst, table) {
  const out = [];
  const seen = new Set();
  (inst.scenarios || []).forEach((sc) => [].concat((sc.state || {})[table] || []).forEach((r) => {
    if (!r || typeof r !== 'object') return;
    const key = JSON.stringify(Object.values(r)[0] ?? r);
    if (seen.has(key)) return;
    seen.add(key);
    out.push(r);
  }));
  return out;
}

/**
 * The things a game has many of: one entry per content table its plan names, with { id, title, icon, about, settings:
 * [{ name, hint }], rows: [sample rows], extension }. Tables named together ("EntityDefs / MovementDefs") come apart.
 */
export function contentFor(arch, inst) {
  const { arch: a } = applyInstance(arch, inst);
  const out = [];
  (inst.content || []).forEach((c) => {
    const names = String(c.table || '').split('/').map((x) => x.replace(/\(.*$/, '').trim().split(/[.\s]/)[0]).filter(Boolean);
    names.forEach((id) => {
      const d = a.data.find((x) => x.id === id);
      if (!d || out.some((o) => o.id === id)) return;
      const [title, pic] = TABLES[id] || [spaced(id), 'table'];
      const settings = (d.fields || []).map((f) => { const m = /^([^\s(]+)\s*(?:\((.*)\))?(.*)$/.exec(f) || []; return { name: m[1] || f, hint: [m[2], (m[3] || '').replace(/^[\s:,-]+/, '')].filter(Boolean).join(' ') }; });
      const via = settings.map((st) => ({ st, v: VIA[st.name] })).filter(({ v }) => v && a.data.some((x) => x.id === v.table) && v.table !== id).map(({ st, v }) => {
        const other = a.data.find((x) => x.id === v.table);
        const fields = (other.fields || []).map((x) => x.split(/[\s(]/)[0]);
        const names = v.names ? [...new Set(sampleRows(inst, v.table).map((r) => r.attribute).filter(Boolean))] : [];
        return { field: st.name, table: v.table, title: (TABLES[v.table] || [spaced(v.table)])[0], what: v.what, settings: v.pick.filter((p) => fields.includes(p)), names };
      });
      out.push({ id, title, icon: pic, about: typeof c.rows === 'string' ? c.rows : '', settings, via, rows: tunedOr(inst, id), tuned: Boolean(((inst.tuning || {})[id] || []).length), extension: Boolean(d.extension) });
    });
  });
  return out;
}

/** A table's rows: the game's own tuning when it gives some, else what its scenarios use. */
function tunedOr(inst, table) {
  const t = (inst.tuning || {})[table];
  return Array.isArray(t) && t.length ? t : sampleRows(inst, table);
}

const nameOf = (field) => String(field).split(/[\s(]/)[0];
const keyFieldOf = (d) => (d.key ? String(d.key).split(',')[0] : nameOf((d.fields || [])[0] || 'id'));
const list = (v) => (v == null || v === '' ? [] : Array.isArray(v) ? v : [v]);

/**
 * What is wrong with a game's tuning (its real numbers): { tuning: { TableId: [rows] } }. Each table must be one the model
 * has; each row must use only that table's settings and give its key, once; and a row that points to another table
 * (movementProfile, startAbilities, effects, entityDef...) must point to a row that table's tuning gives.
 * Returns [{ table, row, text }].
 */
export function tuningProblems(arch, inst) {
  const { arch: a } = applyInstance(arch, inst);
  const tuning = inst.tuning || {};
  const out = [];
  const say = (table, row, text) => out.push({ table, row, text });
  const keysOf = (table) => {
    const d = a.data.find((x) => x.id === table);
    return d ? new Set((tuning[table] || []).map((r) => r && r[keyFieldOf(d)])) : new Set();
  };
  Object.entries(tuning).forEach(([table, rows]) => {
    const d = a.data.find((x) => x.id === table);
    if (!d) { say(table, null, `${table} is not a table the model or this game has`); return; }
    if (!Array.isArray(rows)) { say(table, null, `${table} tuning must be a list of rows`); return; }
    const fields = new Set((d.fields || []).map(nameOf));
    const key = keyFieldOf(d);
    const seen = new Set();
    rows.forEach((r, i) => {
      const label = (r && r[key]) ?? `row ${i + 1}`;
      if (!r || typeof r !== 'object' || Array.isArray(r)) { say(table, label, 'a row must be an object'); return; }
      if (r[key] == null || r[key] === '') say(table, label, `gives no ${key}`);
      else if (seen.has(r[key])) say(table, label, `${key} ${r[key]} is given twice`);
      seen.add(r[key]);
      Object.keys(r).filter((k) => !fields.has(k)).forEach((k) => say(table, label, `${k} is not a setting of ${table} (it has: ${[...fields].join(', ')})`));
      Object.entries(r).forEach(([k, v]) => {
        const via = VIA[k];
        if (!via || via.table === table || !a.data.some((x) => x.id === via.table)) return;
        const have = keysOf(via.table);
        const wanted = k === 'startAttributes' ? Object.keys(v && typeof v === 'object' ? v : {}) : list(v).map((x) => (x && typeof x === 'object' ? x.id ?? x[keyFieldOf(a.data.find((y) => y.id === via.table))] : x));
        wanted.filter((x) => x != null && !have.has(x)).forEach((x) => say(table, label, `${k} names ${x}, which the ${via.table} tuning does not give`));
      });
    });
  });
  return out;
}

/** The effect rows a list of abilities applies, from the tuning. */
function effectsOf(inst, abilityIds) {
  const t = inst.tuning || {};
  const fx = new Map((t.EffectDefs || []).map((e) => [e.effectId, e]));
  return list(abilityIds).flatMap((id) => {
    const ab = (t.AbilityDefs || []).find((x) => x.abilityId === id);
    return ab ? list(ab.effects).map((e) => ({ ab, e: fx.get(typeof e === 'object' ? e.id : e) })).filter((x) => x.e) : [];
  });
}

/**
 * A tuned row's stats at a glance, followed through the tables it points to: health and other start attributes,
 * speed from its movement profile, and per attack the damage (an effect that takes from health) and how often.
 * Returns [[label, value]].
 */
export function statsFor(arch, inst, table, row) {
  const t = inst.tuning || {};
  let r = row;
  const out = [];
  if (table !== 'EntityDefs') {
    const via = ['entityDef', 'member'].find((k) => row[k] != null);
    if (!via) return out;
    r = (t.EntityDefs || []).find((x) => x.defId === row[via]);
    if (!r) return out;
  }
  // v1.1: a type's own maximum shows when it differs from where it starts (start / max).
  Object.entries(r.startAttributes || {}).forEach(([k, v]) => { const top = (r.maxAttributes || {})[k]; out.push([k, top != null && top !== v ? `${v} / ${top}` : v]); });
  const mv = (t.MovementDefs || []).find((x) => x.profileId === r.movementProfile);
  if (mv && mv.speed != null) out.push(['speed', mv.speed]);
  effectsOf(inst, r.startAbilities).forEach(({ ab, e }) => {
    const hurts = e.attribute === 'health' && (e.attributeChange === 'subtract' || (Number(e.amount) < 0));
    const heals = e.attribute === 'health' && !hurts;
    const amount = Math.abs(Number(e.amount));
    if (!Number.isFinite(amount)) return;
    // v1.1: a range (amount to amountMax), a crit, a chance and how long a timed effect lasts.
    const range = e.amountMax != null && Number(e.amountMax) !== amount ? `${amount}-${Math.abs(Number(e.amountMax))}` : `${amount}`;
    const extra = [e.critChance ? `${Math.round(Number(e.critChance) * 100)}% crit x${e.critMultiplier ?? 2}` : '', e.chance != null && Number(e.chance) < 1 ? `${Math.round(Number(e.chance) * 100)}% chance` : '', e.seconds ? `for ${e.seconds}s` : '', e.radius ? `radius ${e.radius}` : ''].filter(Boolean).join(', ');
    out.push([hurts ? 'damage' : heals ? 'heals' : e.attribute || e.effectId, `${range}${e.duration === 'seconds' ? ' a second' : ''}${ab.cooldown != null ? ` every ${ab.cooldown}s` : ''}${extra ? `, ${extra}` : ''} (${ab.abilityId})`]);
  });
  return out;
}

/** The settings of the rules a game picks (win rules, scoring), as { rule, name, settings: [[key, value]] }. */
export function ruleSettingsFor(arch, inst) {
  return Object.entries(inst.ruleSettings || {}).map(([id, set]) => {
    const st = (arch.strategies || []).find((s) => s.id === id);
    return { rule: id, name: st ? st.name : id, line: st ? st.line || '' : '', settings: Object.entries(set || {}) };
  });
}

/* ------------------------------------------------------------------ the page */

const state = { arch: null, games: [], open: null, filter: { event: true, command: true, rule: true, screens: false }, focus: null };
const scoreClass = (n) => (n >= 9 ? 'is-good' : n >= 8 ? 'is-ok' : n >= 6 ? 'is-warn' : 'is-bad');
const engineName = (id) => ((state.arch.engines || []).find((e) => e.id === id) || {}).name || id;
const artFor = (g) => `concepts/_media/choice-icons/categories/c-${CATEGORY_ART[g.preset] || g.preset}.webp`;
const show = (v) => {
  if (v == null || v === '') return '—';
  if (Array.isArray(v)) return v.length ? v.map(show).join(', ') : '—';
  if (typeof v === 'object') return Object.entries(v).map(([k, x]) => `${k} ${show(x)}`).join(', ') || '—';
  return String(v);
};

async function boot() {
  const [arch, index] = await Promise.all([fetch('data/architecture/core.json').then((r) => r.json()), fetch('data/architecture/tests/index.json').then((r) => r.json())]);
  state.arch = arch;
  const ids = (index.games || index).map((x) => (typeof x === 'string' ? x : x.id));
  state.games = (await Promise.all(ids.map((id) => fetch(`data/architecture/tests/${id}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null)))).filter(Boolean);
  state.games.sort((x, y) => (y.review?.score || 0) - (x.review?.score || 0) || x.name.localeCompare(y.name));
  drawGames();
  const want = new URLSearchParams(location.hash.slice(1)).get('game');
  if (want && state.games.some((g) => g.id === want)) openGame(want);
  window.addEventListener('hashchange', () => { const id = new URLSearchParams(location.hash.slice(1)).get('game'); if (id && id !== state.open) openGame(id); });
}

function drawGames() {
  const el = document.getElementById('exGames');
  el.innerHTML = `<ul class="ex-cards">${state.games.map((g) => {
    const rv = g.review || {};
    return `<li><button type="button" class="ex-card${state.open === g.id ? ' is-open' : ''}" data-game="${esc(g.id)}" aria-pressed="${state.open === g.id}">
      <img src="${esc(artFor(g))}" alt="" loading="lazy" width="96" height="96">
      <span class="ex-card-text"><strong>${esc(g.name)}</strong><span>${esc(g.type || '')}</span><em>${esc(engineName(g.engine))} · ${esc((g.modules || []).length)} modules · fit ${esc(rv.fitPercent ?? '?')}%</em></span>
      <span class="ex-score ${scoreClass(rv.score || 0)}" title="Score out of 10">${esc(rv.score ?? '?')}</span>
    </button></li>`;
  }).join('')}</ul>`;
  el.querySelectorAll('[data-game]').forEach((b) => b.addEventListener('click', () => openGame(b.dataset.game)));
}

function openGame(id) {
  state.open = id;
  state.focus = null;
  if (new URLSearchParams(location.hash.slice(1)).get('game') !== id) history.replaceState(null, '', `#game=${encodeURIComponent(id)}`);
  drawGames();
  const g = state.games.find((x) => x.id === id);
  const el = document.getElementById('exGame');
  const rv = g.review || {};
  let checked = null;
  try { checked = checkInstance(state.arch, g); } catch (e) { checked = null; }
  const passed = checked ? checked.scenarios.filter((s) => s.passed).length : null;
  const list = (xs) => (xs && xs.length ? `<ul>${[].concat(xs).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="ex-none">None listed.</p>');
  const past = [...(g.history || []), g.previous].filter(Boolean).map((h) => `<li title="${esc(h.verdict || '')}"><span>${esc(String(h.modelVersion || '').replace('-draft', '').replace(/\.0$/, ''))}</span><b class="${scoreClass(h.score)}">${esc(h.score)}</b></li>`).join('');
  el.innerHTML = `
    <header class="ex-head">
      <img src="${esc(artFor(g))}" alt="" width="120" height="120">
      <div>
        <p class="eyebrow">${esc(g.type || '')}</p>
        <h2>${esc(g.name)}</h2>
        <p class="ex-meta">${esc(engineName(g.engine))} · ${esc(g.players || '')} player(s) · ${esc((g.modules || []).length)} modules · ${esc((g.extensions || []).length)} additions · ${esc((g.links || []).length)} game rules</p>
        <p class="ex-summary">${esc(g.summary || '')}</p>
      </div>
      <div class="ex-headscore"><span class="ex-score ex-score--big ${scoreClass(rv.score || 0)}">${esc(rv.score ?? '?')}</span><span>out of 10</span></div>
    </header>

    <section class="ex-block" aria-labelledby="exScoreH">
      <h3 id="exScoreH">Score and review</h3>
      <div class="ex-tiles">
        <div class="ex-tile"><strong>${esc(rv.score ?? '?')}/10</strong><span>Score</span><em>the agent's judgement</em></div>
        <div class="ex-tile"><strong>${esc(rv.fitPercent ?? '?')}%</strong><span>Fit without additions</span><em>${esc(rv.verdict || '')}</em></div>
        <div class="ex-tile"><strong>${passed == null ? '?' : `${passed} of ${checked.scenarios.length}`}</strong><span>Scenarios that pass</span><em>played live on this page</em></div>
        <div class="ex-tile"><strong>${checked ? checked.errors.length : '?'}</strong><span>Rules broken</span><em>checked live against the model</em></div>
        ${(() => { const tb = contentFor(state.arch, g); const n = tb.filter((t) => t.tuned).length; const bad = tuningProblems(state.arch, g).length; return `<div class="ex-tile"><strong>${n} of ${tb.length}</strong><span>Tables with real numbers</span><em>${bad ? `${bad} problem${bad === 1 ? '' : 's'} in the numbers` : n ? 'numbers check out' : 'no numbers set yet'}</em></div>`; })()}
      </div>
      ${past ? `<div class="ex-history"><span>Score by model version</span><ol>${past}<li class="is-now"><span>now</span><b class="${scoreClass(rv.score || 0)}">${esc(rv.score)}</b></li></ol></div>` : ''}
      <p class="ex-review">${esc(rv.summary || '')}</p>
      <div class="ex-cols">
        <div><h4>What works</h4>${list(rv.strengths)}</div>
        <div><h4>What is missing</h4>${list(rv.gaps)}</div>
        <div><h4>What to change next</h4>${list(rv.recommendations)}</div>
      </div>
    </section>

    <section class="ex-block" aria-labelledby="exMapH">
      <h3 id="exMapH">The systems and how they talk</h3>
      <p class="ex-lead">Each box is a system: one part of the game that keeps its own data. A line means two systems talk. <strong>Hover a line</strong> to see what goes each way; <strong>hover or click a box</strong> to pick out its lines and read what it does.</p>
      <div class="ex-key" role="group" aria-label="Show">
        <label><input type="checkbox" data-filter="event" ${state.filter.event ? 'checked' : ''}> <i class="ex-sw ex-sw--event"></i> Events: "this happened"</label>
        <label><input type="checkbox" data-filter="command" ${state.filter.command ? 'checked' : ''}> <i class="ex-sw ex-sw--command"></i> Commands: "please do this"</label>
        <label><input type="checkbox" data-filter="rule" ${state.filter.rule ? 'checked' : ''}> <i class="ex-sw ex-sw--rule"></i> Game rules: "when this happens, do that"</label>
        <label><input type="checkbox" data-filter="screens" ${state.filter.screens ? 'checked' : ''}> Lines to the screens</label>
      </div>
      <div class="ex-diagram" id="exDiagram"></div>
      <div class="ex-panel" id="exPanel"><p class="ex-none">Click a box to read what that system does, what it keeps and who it talks to.</p></div>
    </section>

    <section class="ex-block" aria-labelledby="exManyH">
      <h3 id="exManyH">Things there are many of, and their settings</h3>
      <p class="ex-lead">The content a designer fills in: one row per enemy, item, card or wave. <strong>Settings</strong> are what every row can set; <strong>examples</strong> are the rows the game's scenarios use.</p>
      <div class="ex-many" id="exMany"></div>
    </section>

    <section class="ex-block" aria-labelledby="exRulesH">
      <h3 id="exRulesH">Rules it picks, and their settings</h3>
      <div id="exRules"></div>
    </section>`;
  el.querySelectorAll('[data-filter]').forEach((c) => c.addEventListener('change', () => { state.filter[c.dataset.filter] = c.checked; drawDiagram(g); }));
  drawDiagram(g);
  drawMany(g);
  drawRules(g);
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---- the diagram ---- */

const BOX_W = 176;
const BOX_H = 52;
const GAP_X = 74;
const GAP_Y = 14;
const HEAD_H = 58;

function drawDiagram(g) {
  const { nodes, pairs } = graphFor(state.arch, g);
  const cols = COLUMNS.filter((c) => nodes.some((n) => n.column === c.id));
  const pos = new Map();
  cols.forEach((c, ci) => nodes.filter((n) => n.column === c.id).sort((x, y) => x.name.localeCompare(y.name)).forEach((n, ri) => {
    pos.set(n.id, { x: ci * (BOX_W + GAP_X) + 8, y: HEAD_H + ri * (BOX_H + GAP_Y) });
  }));
  const width = cols.length * (BOX_W + GAP_X) - GAP_X + 16;
  const height = HEAD_H + Math.max(...cols.map((c) => nodes.filter((n) => n.column === c.id).length)) * (BOX_H + GAP_Y) + 8;
  const screens = new Set(nodes.filter((n) => n.column === 'screens').map((n) => n.id));
  const shown = pairs.map((p) => ({ ...p, items: p.items.filter((i) => state.filter[i.kind]) })).filter((p) => p.items.length && (state.filter.screens || (!screens.has(p.a) && !screens.has(p.b))));
  const kindOf = (p) => (p.items.some((i) => i.kind === 'rule') ? 'rule' : p.items.some((i) => i.kind === 'command') ? 'command' : 'event');
  const pathFor = (p) => {
    const A = pos.get(p.a); const B = pos.get(p.b);
    const [L, R] = A.x <= B.x ? [A, B] : [B, A];
    const y1 = L.y + BOX_H / 2; const y2 = R.y + BOX_H / 2;
    if (L.x === R.x) { const x = L.x + BOX_W; const bend = 40 + Math.min(60, Math.abs(y2 - y1) / 4); return `M${x} ${y1} C${x + bend} ${y1} ${x + bend} ${y2} ${x} ${y2}`; }
    const x1 = L.x + BOX_W; const x2 = R.x; const mid = (x1 + x2) / 2;
    return `M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`;
  };
  const el = document.getElementById('exDiagram');
  el.innerHTML = `<div class="ex-canvas" style="width:${width}px;height:${height}px">
    ${cols.map((c, ci) => `<div class="ex-colhead" style="left:${ci * (BOX_W + GAP_X) + 8}px;width:${BOX_W}px" title="${esc(c.line)}">${esc(c.title)}</div>`).join('')}
    <svg class="ex-lines" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      ${shown.map((p, i) => `<g class="ex-edge ex-edge--${kindOf(p)}" data-edge="${i}" data-a="${esc(p.a)}" data-b="${esc(p.b)}"><path class="ex-edge-line" d="${pathFor(p)}"/><path class="ex-edge-hit" d="${pathFor(p)}"/></g>`).join('')}
    </svg>
    ${nodes.filter((n) => pos.has(n.id)).map((n) => { const p = pos.get(n.id); return `<button type="button" class="ex-node${n.extension ? ' is-added' : ''}" data-node="${esc(n.id)}" style="left:${p.x}px;top:${p.y}px;width:${BOX_W}px;height:${BOX_H}px">${icon(n.icon)}<span><strong>${esc(n.name)}</strong><em>${esc(n.extension ? 'added by this game' : n.column === 'screens' ? 'screen' : n.column === 'core' ? 'core' : String(n.column).toLowerCase())}</em></span></button>`; }).join('')}
  </div>`;
  const tip = document.getElementById('exTip');
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const focus = (id) => {
    el.querySelectorAll('.ex-edge').forEach((e) => e.classList.toggle('is-on', Boolean(id) && (e.dataset.a === id || e.dataset.b === id)));
    const near = new Set(id ? shown.filter((p) => p.a === id || p.b === id).flatMap((p) => [p.a, p.b]) : []);
    el.querySelectorAll('.ex-node').forEach((b) => { b.classList.toggle('is-near', near.has(b.dataset.node) && b.dataset.node !== id); b.classList.toggle('is-focus', b.dataset.node === id); });
    el.querySelector('.ex-canvas').classList.toggle('has-focus', Boolean(id));
  };
  el.querySelectorAll('.ex-node').forEach((b) => {
    b.addEventListener('mouseenter', () => focus(b.dataset.node));
    b.addEventListener('mouseleave', () => focus(state.focus));
    b.addEventListener('focus', () => focus(b.dataset.node));
    b.addEventListener('blur', () => focus(state.focus));
    b.addEventListener('click', () => { state.focus = b.dataset.node; focus(state.focus); drawPanel(byId.get(b.dataset.node), pairs, byId); });
  });
  el.querySelectorAll('.ex-edge').forEach((e) => {
    const p = shown[Number(e.dataset.edge)];
    e.addEventListener('mousemove', (ev) => {
      tip.innerHTML = edgeTip(p, byId);
      tip.hidden = false;
      const pad = 16;
      const w = tip.offsetWidth; const h = tip.offsetHeight;
      tip.style.left = `${Math.min(window.innerWidth - w - 8, ev.clientX + pad)}px`;
      tip.style.top = `${Math.min(window.innerHeight - h - 8, ev.clientY + pad)}px`;
      e.classList.add('is-hover');
    });
    e.addEventListener('mouseleave', () => { tip.hidden = true; e.classList.remove('is-hover'); });
  });
  focus(state.focus);
}

const KIND_WORD = { event: 'tells it', command: 'asks it to', rule: 'game rule' };
function edgeTip(p, byId) {
  const side = (from, to) => {
    const items = p.items.filter((i) => i.from === from);
    const head = `<p class="ex-tip-dir">${esc(byId.get(from).name)} <span aria-hidden="true">→</span> ${esc(byId.get(to).name)}</p>`;
    if (!items.length) return `<div class="ex-tip-side">${head}<p class="ex-none">Nothing goes this way.</p></div>`;
    const by = (k) => items.filter((i) => i.kind === k);
    const part = (k, title) => (by(k).length ? `<p class="ex-tip-kind ex-tip-kind--${k}">${title}</p><ul>${by(k).map((i) => `<li><code>${esc(i.label)}</code>${i.detail ? ` <em>${esc(i.detail)}</em>` : ''}</li>`).join('')}</ul>` : '');
    return `<div class="ex-tip-side">${head}
      ${part('event', 'Events it announces that the other hears')}${part('command', 'Commands it sends the other')}${part('rule', 'Game rules that join them')}</div>`;
  };
  return `${side(p.a, p.b)}${side(p.b, p.a)}`;
}

function drawPanel(n, pairs, byId) {
  const el = document.getElementById('exPanel');
  if (!n) { el.innerHTML = ''; return; }
  const data = n.owns.map((d) => state.arch.data.find((x) => x.id === d) || { id: d, fields: [] });
  const mine = pairs.filter((p) => p.a === n.id || p.b === n.id);
  const talk = (dir) => mine.flatMap((p) => p.items.filter((i) => (dir === 'out' ? i.from === n.id : i.to === n.id)).map((i) => ({ ...i, other: dir === 'out' ? i.to : i.from })));
  const row = (items) => (items.length ? `<ul class="ex-talk">${items.map((i) => `<li><i class="ex-sw ex-sw--${i.kind}"></i><b>${esc(byId.get(i.other)?.name || i.other)}</b> <code>${esc(i.label)}</code>${i.detail ? ` <em>${esc(i.detail)}</em>` : ''}</li>`).join('')}</ul>` : '<p class="ex-none">Nothing.</p>');
  el.innerHTML = `<div class="ex-panel-head">${icon(n.icon, 'ex-ico ex-ico--big')}<div><p class="eyebrow">${esc(n.module ? `${n.module} module` : n.extension ? 'Added for this game' : n.column === 'screens' ? 'Screen' : 'Core')}</p><h4>${esc(n.name)}</h4><p>${esc(n.purpose)}</p></div></div>
    <div class="ex-cols">
      <div><h5>What it keeps</h5>${data.length ? data.map((d) => `<p class="ex-data"><b>${esc(d.id)}</b> ${(d.fields || []).map((f) => `<code>${esc(String(f).split(' ')[0])}</code>`).join(' ')}</p>`).join('') : '<p class="ex-none">No data of its own.</p>'}
        ${n.handles.length ? `<h5>What it can be asked to do</h5><p>${n.handles.map((c) => `<code>${esc(c)}</code>`).join(' ')}</p>` : ''}</div>
      <div><h5>What it tells or asks others</h5>${row(talk('out'))}</div>
      <div><h5>What others tell or ask it</h5>${row(talk('in'))}</div>
    </div>`;
}

/* ---- many of ---- */

function drawMany(g) {
  const items = contentFor(state.arch, g);
  const el = document.getElementById('exMany');
  if (!items.length) { el.innerHTML = '<p class="ex-none">This game\'s plan names no content tables.</p>'; return; }
  const problems = tuningProblems(state.arch, g);
  const warn = problems.length ? `<div class="ex-problems" role="note"><h4>${problems.length} problem${problems.length === 1 ? '' : 's'} in this game's numbers</h4><ul>${problems.slice(0, 20).map((p) => `<li><b>${esc(p.table)}${p.row != null ? ` · ${esc(p.row)}` : ''}</b>: ${esc(p.text)}</li>`).join('')}</ul></div>` : '';
  const note = g.tuningNote ? `<p class="ex-tuning-note"><b>Where the numbers come from:</b> ${esc(g.tuningNote)}</p>` : '';
  const gaps = (g.tuningGaps || []).length ? `<div class="ex-gaps"><h4>Settings this game needs that no table has yet</h4><ul>${g.tuningGaps.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
  el.innerHTML = note + gaps + warn + items.map((t) => {
    const cols = [...new Set(t.rows.flatMap((r) => Object.keys(r)))].slice(0, 9);
    const stats = t.tuned ? t.rows.map((r) => statsFor(state.arch, g, t.id, r)) : [];
    const glance = stats.some((x) => x.length);
    return `<article class="ex-table">
      <header>${icon(t.icon, 'ex-ico ex-ico--big')}<div><h4>${esc(t.title)}</h4><p class="ex-meta">${esc(t.id)}${t.extension ? ' · added for this game' : ''} · ${t.tuned ? `<b class="ex-tuned">${t.rows.length} tuned, with real numbers</b>` : t.rows.length ? `${t.rows.length} example${t.rows.length === 1 ? '' : 's'} from the scenarios, no numbers set` : 'no numbers set'}</p></div></header>
      ${t.about ? `<p class="ex-about">${esc(t.about)}</p>` : ''}
      <details${t.rows.length ? '' : ' open'}><summary>Settings each one has (${t.settings.length})</summary><ul class="ex-settings">${t.settings.map((s) => `<li><code>${esc(s.name)}</code>${s.hint ? ` <span>${esc(s.hint)}</span>` : ''}</li>`).join('')}</ul></details>
      ${t.via.length ? `<div class="ex-via"><h5>Stats it gets from other tables</h5><ul>${t.via.map((v) => `<li><code>${esc(v.field)}</code> <span aria-hidden="true">→</span> <b>${esc(v.title)}</b>: ${esc(v.what)}${v.names.length ? ` (this game has: ${v.names.map((n) => `<code>${esc(n)}</code>`).join(' ')})` : ''}${v.settings.length ? `<br><span>tune: ${v.settings.map((n) => `<code>${esc(n)}</code>`).join(' ')}</span>` : ''}</li>`).join('')}</ul></div>` : ''}
      ${t.rows.length ? `<div class="ex-rows"><table><thead><tr>${cols.slice(0, 1).map((c) => `<th scope="col">${esc(c)}</th>`).join('')}${glance ? '<th scope="col" class="ex-glance">At a glance</th>' : ''}${cols.slice(1).map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.slice(0, 40).map((r, i) => `<tr>${cols.slice(0, 1).map((c) => `<th scope="row">${esc(show(r[c]))}</th>`).join('')}${glance ? `<td class="ex-glance">${stats[i].map(([k, v]) => `<span><em>${esc(k)}</em> ${esc(show(v))}</span>`).join('') || '—'}</td>` : ''}${cols.slice(1).map((c) => `<td>${esc(show(r[c]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
    </article>`;
  }).join('');
}

function drawRules(g) {
  const el = document.getElementById('exRules');
  const rules = ruleSettingsFor(state.arch, g);
  const picked = (g.strategies || []).filter((id) => !rules.some((r) => r.rule === id)).map((id) => (state.arch.strategies || []).find((s) => s.id === id)).filter(Boolean);
  el.innerHTML = `<div class="ex-rules">${rules.map((r) => `<article class="ex-rule"><h4>${esc(r.name)}</h4>${r.line ? `<p>${esc(r.line)}</p>` : ''}<dl>${r.settings.map(([k, v]) => `<dt>${esc(k)}</dt><dd><code>${esc(typeof v === 'string' ? v : JSON.stringify(v))}</code></dd>`).join('')}</dl></article>`).join('')}
    ${picked.map((s) => `<article class="ex-rule"><h4>${esc(s.name)}</h4><p>${esc(s.line || '')}</p><p class="ex-none">Default settings.</p></article>`).join('')}</div>`;
}

if (typeof document !== 'undefined' && document.getElementById('exGames')) boot().catch((e) => { document.getElementById('exGames').innerHTML = `<p>Could not load the games: ${esc(e.message)}</p>`; });
