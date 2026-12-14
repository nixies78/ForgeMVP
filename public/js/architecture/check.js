/**
 * architecture/check.js - reads Forge's engine-neutral game architecture (public/data/architecture/core.json, v0.2)
 * and checks it, either for a set of modules or for one game's instance.
 *
 * v0.2 is a small core every game has plus modules a game switches on (modules bring in what they require). Every
 * check runs against the systems that game would actually have, so a puzzle game with three modules must be as
 * complete on its own as a shooter with twenty.
 *
 * A game instance (public/data/architecture/tests/<id>.json) is: the modules it switches on, the swappable rules it
 * picks, per-game lifetime changes (inventory kept between sessions, say), extra capabilities it needs (2D, huge
 * entity counts), and extensions: systems, data, commands and events the model does not have, added for this game.
 * applyInstance() merges those into a copy of the model; checkInstance() then runs the same rules on the result.
 *
 * Errors break a rule. Warnings are worth a look. Notes are expected gaps or work Forge would have to supply.
 * Pure: no DOM, no network. Used by view.js, tests.js, tools/arch-check.mjs and tests/architecture.test.mjs.
 * v0.7: link expressions are parsed by expr.js, and a game's scenarios are played through its links (dryRun).
 * v1.2: links and reactions marked "settle" wait until everything else in the frame has run; a game's "settings"
 * (view, platform, session, save...) are checked against the model's gameSettings and bring their capabilities;
 * forget can keep saved rows; scenarios may raise their event limit (maxEvents).
 */
import { parse, refsOf, run, runLets } from './expr.js';

const listOf = (xs) => (xs || []).map((u) => (typeof u === 'string' ? { id: u, optional: false } : { id: u.id, optional: Boolean(u.optional) }));
/** `uses` and `sends` entries are an id or { id, optional }. */
export const usesOf = (s) => listOf(s.uses);
export const sendsOf = (s) => listOf(s.sends);

/**
 * v0.3 open categories: a system that `hears` a tag listens to every event with that tag, and one with `sendsAny`
 * may send every command with that tag (optionally). expand() writes those out into plain `listens` and `sends`, so
 * the rest of the checker (and the map) sees one list. Idempotent; returns a copy.
 */
export function expand(arch) {
  const a = { ...arch, systems: arch.systems.map((s) => ({ ...s })) };
  const evTags = (e) => e.tags || [];
  a.systems.forEach((s) => {
    if (s.readsIf && s.readsIf.length) {
      s.optionalReads = [...new Set([...(s.optionalReads || []), ...s.readsIf])];
      s.reads = [...new Set([...(s.reads || []), ...s.readsIf])];
    }
    if (s.readsAny && s.readsAny.length) {
      const extra = arch.data.filter((d) => (d.tags || []).some((t) => s.readsAny.includes(t))).map((d) => d.id);
      s.optionalReads = [...new Set([...(s.optionalReads || []), ...extra])];
      s.reads = [...new Set([...(s.reads || []), ...extra])];
    }
    if (s.hears && s.hears.length) {
      const extra = arch.events.filter((e) => evTags(e).some((t) => s.hears.includes(t))).map((e) => e.id);
      s.listens = [...new Set([...(s.listens || []), ...extra])];
    }
    if (s.sendsAny && s.sendsAny.length) {
      const have = new Set(sendsOf(s).map((c) => c.id));
      const extra = arch.commands.filter((c) => (c.tags || []).some((t) => s.sendsAny.includes(t)) && !have.has(c.id)).map((c) => ({ id: c.id, optional: true, open: true }));
      s.sends = [...(s.sends || []), ...extra];
    }
  });
  return a;
}

/** Lifetimes that are scopes (reset when the scope ends): run, day, round, encounter... */
export const scopesOf = (arch) => new Set((arch.lifetimes || []).filter((l) => l.scope || l.id === 'round').map((l) => l.id));

/** The modules a preset lists, or every module for 'all'. */
export function presetModules(arch, presetId) {
  if (!presetId || presetId === 'all') return arch.modules.map((m) => m.id);
  const p = arch.presets.find((x) => x.id === presetId);
  return p ? p.modules.slice() : [];
}

/** The modules plus everything they require, in a stable order, with who brought each one in. */
export function closeModules(arch, modules) {
  const byId = new Map(arch.modules.map((m) => [m.id, m]));
  const broughtBy = new Map();
  const on = new Set();
  const visit = (id, by) => {
    if (on.has(id) || !byId.has(id)) return;
    on.add(id);
    if (by) broughtBy.set(id, by);
    byId.get(id).requires.forEach((r) => visit(r, id));
  };
  modules.forEach((m) => visit(m, null));
  return { modules: arch.modules.map((m) => m.id).filter((id) => on.has(id)), broughtBy };
}

/** Systems a game with these modules has: the core (no `when`), and module systems whose module is on. */
export function activeSystems(arch, modules) {
  const on = new Set(closeModules(arch, modules).modules);
  return arch.systems.filter((s) => !s.when || !s.when.length || s.when.some((m) => on.has(m)));
}

/** Swappable rules available to a game with these modules. */
export function activeStrategies(arch, modules) {
  const on = new Set(closeModules(arch, modules).modules);
  return (arch.strategies || []).filter((s) => !s.when || !s.when.length || s.when.some((m) => on.has(m)));
}

/** Who owns (writes) each piece of data. */
export function ownersOf(arch) {
  const out = new Map(arch.data.map((d) => [d.id, []]));
  arch.systems.forEach((s) => (s.owns || []).forEach((d) => { if (out.has(d)) out.get(d).push(s.id); }));
  return out;
}

/** Who handles each command. */
export function handlersOf(arch) {
  const out = new Map(arch.commands.map((c) => [c.id, []]));
  arch.systems.forEach((s) => (s.handles || []).forEach((c) => { if (out.has(c)) out.get(c).push(s.id); }));
  return out;
}

/** Where a piece of data lives in an engine: the first `homes` row whose match fits. */
export function homeOf(arch, d, engine) {
  const h = (arch.homes || []).find((row) => Object.entries(row.match).every(([k, v]) => d[k] === v));
  return h ? h[engine] || '' : '';
}

/** What a system is in an engine, from its role. */
export function roleOf(arch, s, engine) {
  const r = (arch.roles || []).find((x) => x.id === s.role);
  return r ? r[engine] || '' : '';
}

/** Edges for drawing, among the given systems. */
export function edgesFor(arch, rawSystems) {
  const systems = expand({ ...arch, systems: rawSystems }).systems;
  const ids = new Set(systems.map((s) => s.id));
  const pairs = new Map();
  systems.forEach((from) => (from.emits || []).forEach((ev) => systems.forEach((to) => {
    if (to.id !== from.id && (to.listens || []).includes(ev)) {
      const k = `${from.id}>${to.id}`;
      if (!pairs.has(k)) pairs.set(k, { from: from.id, to: to.id, events: [] });
      pairs.get(k).events.push(ev);
    }
  })));
  const cmd = new Map();
  systems.forEach((from) => sendsOf(from).forEach((c) => systems.forEach((to) => {
    if (to.id !== from.id && (to.handles || []).includes(c.id)) {
      const k = `${from.id}>${to.id}`;
      if (!cmd.has(k)) cmd.set(k, { from: from.id, to: to.id, commands: [] });
      cmd.get(k).commands.push(c.id);
    }
  })));
  const calls = [];
  systems.forEach((s) => usesOf(s).forEach((u) => {
    if (arch.systems.some((x) => x.id === u.id) && !ids.has(u.id)) return;
    calls.push({ from: s.id, to: u.id, optional: u.optional });
  }));
  const data = [];
  systems.forEach((s) => {
    (s.owns || []).forEach((d) => data.push({ from: s.id, to: d, kind: 'writes' }));
    (s.reads || []).forEach((d) => data.push({ from: s.id, to: d, kind: 'reads' }));
  });
  return { events: [...pairs.values()], commands: [...cmd.values()], calls, data };
}

const index = (arch) => ({
  systems: new Map(arch.systems.map((s) => [s.id, s])),
  ports: new Map(arch.ports.map((p) => [p.id, p])),
  interfaces: new Map(arch.interfaces.map((i) => [i.id, i])),
  data: new Map(arch.data.map((d) => [d.id, d])),
  events: new Map(arch.events.map((e) => [e.id, e])),
  commands: new Map(arch.commands.map((c) => [c.id, c])),
  layers: new Map(arch.layers.map((l) => [l.id, l])),
  modules: new Map(arch.modules.map((m) => [m.id, m])),
  caps: new Map((arch.capabilities || []).map((c) => [c.id, c]))
});

/** Core services a module system may use directly: they answer questions; they do not change other systems' data. */
const SERVICES = new Set(['clock', 'random', 'rules', 'content', 'bus']);

const rankOf = (ix, id) => {
  if (ix.systems.has(id)) return ix.layers.get(ix.systems.get(id).layer).rank;
  if (ix.interfaces.has(id)) return ix.layers.get('core').rank;
  if (ix.ports.has(id)) return ix.layers.get('platform').rank;
  return -1;
};

/**
 * Check the architecture for a game with these modules.
 * @param {object} opts  { target: engine id, needs: extra capability ids }
 * @returns {{ errors, warnings, notes, active, strategies, modules, capabilities }} where each item is { rule, text, ids }
 */
export function check(rawArch, modules, opts = {}) {
  const arch = expand(rawArch);
  const ix = index(arch);
  const scopes = scopesOf(arch);
  const errors = [];
  const warnings = [];
  const notes = [];
  const err = (rule, text, ids = []) => errors.push({ rule, text, ids });
  const warn = (rule, text, ids = []) => warnings.push({ rule, text, ids });
  const note = (rule, text, ids = []) => notes.push({ rule, text, ids });
  const phases = new Set((arch.phases || []).map((p) => p.id));
  const roles = new Set((arch.roles || []).map((r) => r.id));
  const lifetimes = new Set(arch.lifetimes.map((l) => l.id));
  const authorities = new Set(arch.authorities.map((a) => a.id));
  const keys = new Set(arch.keys.map((k) => k.id));

  /* ---- names: every name is used once per kind, and points at something real ---- */
  ['modules', 'systems', 'data', 'commands', 'events', 'interfaces', 'strategies', 'ports'].forEach((k) => {
    const seen = new Set();
    (arch[k] || []).forEach((x) => { if (seen.has(x.id)) err('names', `Two ${k} share the name ${x.id}.`, [x.id]); seen.add(x.id); });
  });
  arch.modules.forEach((m) => {
    m.requires.forEach((r) => ix.modules.has(r) || err('names', `The ${m.name} module requires a module that does not exist: ${r}.`, [m.id]));
    (m.needs || []).forEach((c) => ix.caps.has(c) || err('names', `The ${m.name} module needs a capability that does not exist: ${c}.`, [m.id]));
  });
  arch.systems.forEach((s) => {
    if (!ix.layers.has(s.layer)) err('names', `${s.name} is in a layer that does not exist: ${s.layer}.`, [s.id]);
    if (s.phase && !phases.has(s.phase)) err('names', `${s.name} runs in a phase that does not exist: ${s.phase}.`, [s.id]);
    if (s.role && !roles.has(s.role)) err('names', `${s.name} has an engine role that does not exist: ${s.role}.`, [s.id]);
    if (s.instance && !keys.has(s.instance)) err('names', `${s.name} has an instance count that does not exist: ${s.instance}.`, [s.id]);
    (s.when || []).forEach((m) => ix.modules.has(m) || err('names', `${s.name} belongs to a module that does not exist: ${m}.`, [s.id]));
    [...(s.owns || []), ...(s.reads || [])].forEach((d) => ix.data.has(d) || err('names', `${s.name} names data that does not exist: ${d}.`, [s.id]));
    [...(s.emits || []), ...(s.listens || [])].forEach((e) => ix.events.has(e) || err('names', `${s.name} names an event that does not exist: ${e}.`, [s.id]));
    [...(s.handles || []), ...sendsOf(s).map((c) => c.id)].forEach((c) => ix.commands.has(c) || err('names', `${s.name} names a command that does not exist: ${c}.`, [s.id]));
    usesOf(s).forEach((u) => (ix.systems.has(u.id) || ix.ports.has(u.id) || ix.interfaces.has(u.id)) || err('names', `${s.name} uses something that does not exist: ${u.id}.`, [s.id]));
    (s.implements || []).forEach((i) => ix.interfaces.has(i) || err('names', `${s.name} keeps a contract that does not exist: ${i}.`, [s.id]));
    (s.hears || []).forEach((t) => arch.events.some((e) => (e.tags || []).includes(t)) || warn('names', `${s.name} hears the category ${t}, but no event carries it.`, [s.id]));
    (s.sendsAny || []).forEach((t) => arch.commands.some((c) => (c.tags || []).includes(t)) || warn('names', `${s.name} sends the category ${t}, but no command carries it.`, [s.id]));
  });
  (arch.strategies || []).forEach((st) => {
    if (!ix.interfaces.has(st.implements)) err('names', `The rule ${st.name} keeps a contract that does not exist: ${st.implements}.`, [st.id]);
    (st.when || []).forEach((m) => ix.modules.has(m) || err('names', `The rule ${st.name} belongs to a module that does not exist: ${m}.`, [st.id]));
  });
  (arch.presets || []).forEach((p) => p.modules.forEach((m) => ix.modules.has(m) || err('names', `The ${p.name} game type names a module that does not exist: ${m}.`)));
  arch.data.forEach((d) => {
    if (!lifetimes.has(d.lifetime)) err('state', `${d.id} has no valid lifetime (${d.lifetime}).`, [d.id]);
    Object.entries(d.lifetimeBy || {}).forEach(([k, l]) => lifetimes.has(l) || err('state', `${d.id} has no valid lifetime for ${k} (${l}).`, [d.id]));
    if (!authorities.has(d.authority)) err('state', `${d.id} has no valid authority (${d.authority}).`, [d.id]);
    if (!keys.has(d.keyedBy)) err('state', `${d.id} does not say what it is kept per (${d.keyedBy}).`, [d.id]);
    // v1.0: declared key and holder fields, and keptBy, name fields that exist.
    const df = fieldsOf(d.fields);
    [].concat(d.key || []).forEach((k) => df.has(k) || err('state', `${d.id} is keyed by ${k}, which it does not have.`, [d.id]));
    if (d.holder && !df.has(d.holder)) err('state', `${d.id} is held by ${d.holder}, which it does not have.`, [d.id]);
    if (d.keptBy) {
      const kd = arch.data.find((x) => x.id === d.keptBy.data);
      if (!kd) err('state', `${d.id} is kept by data that does not exist: ${d.keptBy.data}.`, [d.id]);
      else if (!fieldsOf(kd.fields).has(d.keptBy.field) || !fieldsOf(kd.fields).has(d.keptBy.match) || !df.has(d.keptBy.match)) err('state', `${d.id} is kept by ${d.keptBy.data}.${d.keptBy.field} matched on ${d.keptBy.match}, but a field is missing.`, [d.id]);
    }
  });

  /* ---- one owner, one handler (whole model) ---- */
  const owners = ownersOf(arch);
  owners.forEach((list, d) => {
    if (list.length === 0) err('one-owner', `Nothing owns ${d}, so nothing may change it.`, [d]);
    if (list.length > 1) err('one-owner', `${d} has ${list.length} owners (${list.join(', ')}). Only one system may write it.`, [d, ...list]);
  });
  handlersOf(arch).forEach((list, c) => {
    if (list.length === 0) err('messages', `Nothing handles the command ${c}.`, [c]);
    if (list.length > 1) err('messages', `The command ${c} has ${list.length} handlers (${list.join(', ')}). A command goes to one owner.`, [c, ...list]);
  });
  arch.data.filter((d) => d.lifetime === 'content').forEach((d) => (owners.get(d.id) || []).forEach((o) => {
    const layer = ix.systems.get(o).layer;
    if (layer !== 'data' && layer !== 'core') err('content-is-data', `${d.id} is content, but ${ix.systems.get(o).name} (a ${layer} system) owns it. Content belongs to the content tables or the rules.`, [d.id, o]);
  }));
  const emitted = new Set(arch.systems.flatMap((s) => s.emits || []));
  const heard = new Set(arch.systems.flatMap((s) => s.listens || []));
  arch.events.forEach((e) => {
    if (!emitted.has(e.id) && !heard.has(e.id)) warn('messages', `The event ${e.id} is never used.`, [e.id]);
    else if (!emitted.has(e.id)) err('messages', `${e.id} is listened for, but no system announces it.`, [e.id]);
  });

  /* ---- for this game ---- */
  const closed = closeModules(arch, modules);
  closed.broughtBy.forEach((by, m) => { if (!modules.includes(m)) note('modules', `${ix.modules.get(m).name} is switched on because ${ix.modules.get(by).name} needs it.`, [m]); });
  modules.forEach((m) => ix.modules.has(m) || err('names', `This game names a module that does not exist: ${m}.`));
  const active = activeSystems(arch, modules);
  const on = new Set(active.map((s) => s.id));
  const strategies = activeStrategies(arch, modules);
  const kept = (i) => active.some((x) => (x.implements || []).includes(i)) || strategies.some((st) => st.implements === i);
  const handledHere = (c) => active.some((x) => (x.handles || []).includes(c));

  active.forEach((s) => {
    const myRank = ix.layers.get(s.layer).rank;
    usesOf(s).forEach((u) => {
      const target = ix.systems.get(u.id);
      if (target && target.id !== s.id && (target.layer === 'systems' || target.layer === 'presentation' || (s.layer !== 'core' && !SERVICES.has(target.id) && target.layer === 'core'))) {
        err('messages', `${s.name} calls ${target.name} directly. Send it a command, or listen for its events.`, [s.id, target.id]);
      }
      const r = rankOf(ix, u.id);
      if (r > myRank || (r === myRank && s.layer !== 'core')) err('layers', `${s.name} (${s.layer}) uses ${u.id}, which is not below it.`, [s.id, u.id]);
      if (target && !on.has(target.id) && !u.optional) err('complete', `${s.name} needs ${target.name}, which this game does not have.`, [s.id, target.id]);
      if (ix.interfaces.has(u.id) && !u.optional && !kept(u.id)) err('complete', `${s.name} needs something ${ix.interfaces.get(u.id).name}, but nothing in this game is.`, [s.id, u.id]);
    });
    sendsOf(s).forEach((c) => {
      if (ix.commands.has(c.id) && !handledHere(c.id) && !c.optional) err('complete', `${s.name} sends ${c.id}, but nothing in this game handles it.`, [s.id, c.id]);
    });
    const owned = (s.owns || []).map((d) => ix.data.get(d)).filter(Boolean);
    const lives = (d) => [d.lifetime, ...Object.values(d.lifetimeBy || {})];
    const round = owned.filter((d) => lives(d).some((l) => scopes.has(l))).map((d) => `${d.id} (${lives(d).filter((l) => scopes.has(l)).join(', ')})`);
    if (round.length && !(s.implements || []).includes('resettable')) err('reset', `${s.name} holds state that resets with a scope (${round.join(', ')}) but cannot be reset.`, [s.id]);
    if (s.layer !== 'presentation') {
      (s.reads || []).forEach((d) => {
        const o = (owners.get(d) || [])[0];
        if (o && !on.has(o) && !(s.optionalReads || []).includes(d)) warn('complete', `${s.name} reads ${d}, but ${ix.systems.get(o).name}, which owns it, is not in this game.`, [s.id, d]);
      });
    }
    const saved = owned.filter((d) => lives(d).includes('saved')).map((d) => d.id);
    if (saved.length && !(s.implements || []).includes('serializable')) err('save', `${s.name} holds saved data (${saved.join(', ')}) but cannot be saved and loaded.`, [s.id]);
    const runtime = owned.filter((d) => d.lifetime !== 'content');
    if (runtime.length && !(s.handles || []).length && !(s.listens || []).length && !s.ticks) {
      err('write-path', `${s.name} owns ${runtime.map((d) => d.id).join(', ')} but handles no command, hears no event and does not tick, so nothing can ever change it.`, [s.id]);
    }
    owned.filter((d) => d.timed && !s.ticks).forEach((d) => err('write-path', `${d.id} runs out over time, but ${s.name} does not tick.`, [s.id, d.id]));
    if (s.layer === 'presentation') {
      if ((s.owns || []).length) err('layers', `${s.name} is presentation but owns game data (${s.owns.join(', ')}).`, [s.id]);
      (s.emits || []).forEach((e) => err('layers', `${s.name} is presentation but announces ${e}. Presentation sends commands; it does not announce facts.`, [s.id, e]));
      (s.reads || []).map((d) => ix.data.get(d)).filter((d) => d && d.authority === 'server').forEach((d) => err('state', `${s.name} reads ${d.id}, which only the server can see.`, [s.id, d.id]));
    }
    (s.emits || []).forEach((e) => {
      if (!active.some((x) => x.id !== s.id && (x.listens || []).includes(e))) note('messages', `In this game nothing reacts to ${e} (from ${s.name}).`, [s.id, e]);
    });
  });
  const storage = active.filter((s) => usesOf(s).some((u) => u.id === 'persistence'));
  if (storage.length > 1) warn('ports', `${storage.length} systems talk to storage (${storage.map((s) => s.name).join(', ')}). One is easier to keep safe.`, storage.map((s) => s.id));

  /* ---- v0.8: command effects are well formed ---- */
  arch.commands.forEach((c) => effectProblems(arch, c).forEach((t) => err('effects', t, [c.id])));
  // v0.9: a system's reactions are links it always has: their events, commands and expressions must hold up.
  arch.systems.forEach((s) => (s.reacts || []).forEach((l) => {
    const label = `${s.name} reaction ${l.id}`;
    if (!arch.events.some((e) => e.id === l.on)) err('linked', `The ${label} waits for an event that does not exist: ${l.on}.`, [s.id]);
    linkSends(l).forEach((x) => arch.commands.some((c) => c.id === x.send) || err('linked', `The ${label} sends a command that does not exist: ${x.send}.`, [s.id]));
    linkProblems(arch, l, label).forEach((p) => err(p.rule, p.text, [s.id]));
  }));
  // v0.9: the content triggers table names data and fields that exist.
  arch.systems.forEach((s) => (s.contentTriggers || []).forEach((t) => {
    const d = arch.data.find((x) => x.id === t.data);
    if (!d) { err('names', `${s.name} reads triggers from data that does not exist: ${t.data}.`, [s.id]); return; }
    if (!fieldsOf(d.fields).has(t.field)) err('names', `${s.name} reads triggers from ${t.data}.${t.field}, which ${t.data} does not have.`, [s.id]);
    if (t.heldIn && !arch.data.some((x) => x.id === t.heldIn)) err('names', `${s.name} finds holders in data that does not exist: ${t.heldIn}.`, [s.id]);
  }));

  /* ---- what this engine can do ---- */
  const capabilities = [];
  const needs = new Map();
  closed.modules.forEach((m) => (ix.modules.get(m).needs || []).forEach((c) => { if (!needs.has(c)) needs.set(c, ix.modules.get(m).name); }));
  (opts.needs || []).forEach((c) => { if (!needs.has(c)) needs.set(c, 'this game'); });
  Object.entries(opts.ruleNeeds || {}).forEach(([c, by]) => { if (!needs.has(c)) needs.set(c, by); });
  const grouped = active.flatMap((s) => (s.owns || []).map((d) => ix.data.get(d))).filter((d) => d && d.authority === 'group');
  if (grouped.length && !needs.has('hidden-info')) needs.set('hidden-info', `${grouped[0].id} (seen by a group only)`);
  needs.forEach((by, c) => {
    const cap = ix.caps.get(c);
    if (!cap) { err('names', `This game needs a capability that does not exist: ${c}.`); return; }
    const support = opts.target ? cap[opts.target] : null;
    capabilities.push({ id: c, name: cap.name, by, support });
    if (!opts.target) return;
    const eng = (arch.engines || []).find((e) => e.id === opts.target);
    const en = eng ? eng.name : opts.target;
    const fb = (opts.fallbacks || {})[c];
    if (support === 'no' && fb) {
      warn('ports', `${en} cannot do ${cap.name.toLowerCase()} (needed by ${by}); this game falls back: ${fallbackText(fb)}`, [c]);
      ((fb && fb.disables) || []).forEach((id) => note('ports', `On ${en}, ${id} does nothing (turned off by the ${cap.name.toLowerCase()} fallback).`, [id, c]));
    }
    else if (support === 'no') err('ports', `${en} cannot do ${cap.name.toLowerCase()}, which ${by} needs. Refused for this engine (name a fallback to build it anyway).`, [c]);
    else if (support === 'partial') warn('ports', `${en} can only partly do ${cap.name.toLowerCase()} (needed by ${by}). Check the limits before building.`, [c]);
    else if (support === 'build') note('ports', `${en} has no built-in ${cap.name.toLowerCase()}; Forge's adapter has to provide it (needed by ${by}).`, [c]);
  });

  return { errors, warnings, notes, active: active.map((s) => s.id), strategies: strategies.map((s) => s.id), modules: closed.modules, capabilities };
}

/* ------------------------------------------------------------------ one game's instance */

const EXT_KINDS = { system: 'systems', data: 'data', command: 'commands', event: 'events', interface: 'interfaces', strategy: 'strategies' };

/**
 * A copy of the model with one game's tailoring applied: lifetime changes and extensions. Extension systems are
 * always on for this game; extension rules are available. Returns { arch, problems } where problems are instance
 * mistakes (an extension that clashes with a model name, a lifetime change for data that does not exist).
 */
export function applyInstance(arch, inst) {
  const a = JSON.parse(JSON.stringify(arch));
  const problems = [];
  Object.entries(inst.lifetimes || {}).forEach(([id, life]) => {
    const d = a.data.find((x) => x.id === id);
    if (!d) problems.push({ rule: 'names', text: `The game changes the lifetime of data that does not exist: ${id}.`, ids: [] });
    else if (life && typeof life === 'object') { d.lifetime = life.default || d.lifetime; d.lifetimeBy = { ...life }; delete d.lifetimeBy.default; }
    else d.lifetime = life;
  });
  (inst.extensions || []).forEach((x) => {
    const key = EXT_KINDS[x.kind];
    if (!key) { problems.push({ rule: 'names', text: `Unknown extension kind ${x.kind} (${x.id}).`, ids: [] }); return; }
    const list = a[key];
    if (list.some((y) => y.id === x.id)) { problems.push({ rule: 'names', text: `The extension ${x.id} reuses a name the model already has.`, ids: [x.id] }); return; }
    const item = { ...x };
    delete item.kind;
    delete item.why;
    if (x.kind === 'system') {
      item.when = []; item.extension = true; item.layer = item.layer || 'systems'; item.name = item.name || item.id;
      if (x.replaces) {
        const i = a.systems.findIndex((y) => y.id === x.replaces);
        if (i < 0) problems.push({ rule: 'names', text: `The extension ${x.id} replaces a system that does not exist: ${x.replaces}.`, ids: [x.id] });
        else a.systems.splice(i, 1);
      }
    }
    if (x.kind === 'data') { item.fields = item.fields || []; item.extension = true; }
    if (x.kind === 'command' || x.kind === 'event') item.payload = item.payload || [];
    if (x.kind === 'interface') { item.methods = item.methods || []; item.name = item.name || item.id; }
    if (x.kind === 'strategy') { item.when = []; item.name = item.name || item.id; item.extension = true; }
    list.push(item);
  });
  const owned = new Set(a.systems.flatMap((s) => s.owns || []));
  const contentSys = a.systems.find((s) => s.id === 'content');
  (inst.extensions || []).filter((x) => x.kind === 'data' && x.lifetime === 'content' && !owned.has(x.id)).forEach((x) => { if (contentSys) contentSys.owns = [...(contentSys.owns || []), x.id]; });
  // v0.5: a game can tag the model's data, commands and events, so the model's screens show and send them.
  const TAG_KINDS = { data: 'data', commands: 'commands', events: 'events' };
  Object.entries(inst.tags || {}).forEach(([kind, map]) => {
    const list = a[TAG_KINDS[kind]];
    if (!list) { problems.push({ rule: 'names', text: `The game tags an unknown kind of thing: ${kind}.`, ids: [] }); return; }
    Object.entries(map || {}).forEach(([id, tags]) => {
      const item = list.find((y) => y.id === id);
      if (!item) problems.push({ rule: 'names', text: `The game tags ${kind} that does not exist: ${id}.`, ids: [] });
      else item.tags = [...new Set([...(item.tags || []), ...[].concat(tags)])];
    });
  });
  // v0.5: links, the glue between systems. A link is a module's link id, or { on, send, if, reads }.
  const links = resolveLinks(a, inst, problems);
  const linker = a.systems.find((s) => s.id === 'links');
  if (linker) {
    linker.listens = [...new Set(links.map((l) => l.on).filter((e) => a.events.some((x) => x.id === e)))];
    linker.sends = [...new Set(links.flatMap((l) => linkSends(l).map((x) => x.send)).filter((c) => a.commands.some((x) => x.id === c)))];
  }
  return { arch: a, problems, links };
}

/**
 * v0.8: what is wrong with one expression, given what it may read. scope = { event, row, cmd, old (Sets of field names,
 * or null when unknown), vars (let names), dataIds, dataFields(id) }. A head the scope leaves out may not be read.
 * Returns a list of sentences.
 */
export function exprProblems(src, scope, where) {
  let tree;
  try { tree = parse(src); } catch (e) { return [`has an expression in ${where} that does not parse ("${src}"): ${e.message}.`]; }
  const out = [];
  const roots = { event: 'the event', row: 'the row', cmd: 'the command', old: 'the row before', prev: 'the row the step before wrote' };
  refsOf(tree).forEach(({ head, field }) => {
    if ((scope.vars || new Set()).has(head)) return;
    if (head in roots) {
      if (!(head in scope)) { out.push(`reads ${head}.${field || ''} in ${where}, but there is no ${head} there.`); return; }
      const fields = scope[head];
      if (fields && field && fields.size && !fields.has(field)) out.push(`reads ${head}.${field} in ${where}, but ${roots[head]} has no field ${field}.`);
      return;
    }
    if (!scope.dataIds.has(head)) { out.push(`reads ${head}${field ? `.${field}` : ''} in ${where}, but there is no data called ${head}.`); return; }
    if (field && !scope.dataFields(head).has(field)) out.push(`reads ${head}.${field} in ${where}, but ${head} has no field ${field}.`);
  });
  return out;
}

const dataScope = (a) => {
  const dataIds = new Set(a.data.map((d) => d.id));
  return { dataIds, dataFields: (id) => { const d = a.data.find((x) => x.id === id); return d ? fieldsOf(d.fields) : new Set(); } };
};
const EFFECT_OPS = ['upsert', 'update', 'insert', 'remove', 'none', 'forget', 'snapshot', 'restore']; // v1.3: save snapshots
/** v0.9: a computed set key: "field[expression]" (a key inside a map field) or "[expression]" (the field it names). */
const DYNAMIC_KEY = /^([A-Za-z_]\w*)?\[(.+)\]$/;
/** v0.9: the commands one link sends: its "sends" list, or the one "send" with its set, map, expr and copy. */
export const linkSends = (l) => (Array.isArray(l.sends) && l.sends.length ? l.sends.map((x) => (x && x.copy === undefined && l.copy !== undefined ? { ...x, copy: l.copy } : x)) : l.send ? [{ send: l.send, set: l.set, map: l.map, expr: l.expr, copy: l.copy }] : []);

/** v1.0: a data's key fields (Data[key] matches them in order) and its holder field (whose rows they are). */
export const keyOf = (d) => [].concat(d.key || fieldsOf(d.fields).values().next().value || []);
export const holderOf = (d) => d.holder || keyOf(d)[0];
const ENV = new WeakMap();
/** v1.0: what every expression in a dry run needs: the state, the data names, declared keys and an id counter. */
export function envFor(a, state) {
  if (!ENV.has(a)) {
    const keys = new Map(a.data.filter((d) => d.key).map((d) => [d.id, keyOf(d)]));
    ENV.set(a, { dataIds: new Set(a.data.map((d) => d.id)), keys: (id) => keys.get(id) || null });
  }
  const base = ENV.get(a);
  if (!Object.prototype.hasOwnProperty.call(state, '$ids')) Object.defineProperty(state, '$ids', { value: {}, enumerable: false, writable: true });
  const nextId = (p) => {
    const used = new Set(a.data.flatMap((d) => [].concat(state[d.id] || []).flatMap((r) => (r && typeof r === 'object' ? Object.values(r) : []))));
    let n = state.$ids[p] || 0;
    do { n += 1; } while (used.has(`${p}#${n}`));
    state.$ids[p] = n;
    return `${p}#${n}`;
  };
  return { state, dataIds: base.dataIds, keys: base.keys, nextId, random: state.$random }; // v1.1: the scenario's random reaches command effects
}

const rowsOf0 = (state, id) => { const v = state[id]; return Array.isArray(v) ? v : v ? [v] : []; };

/** v0.8: what is wrong with one command's effect and refuse. */
export function effectProblems(a, c) {
  const out = [];
  if (!c.effect && !c.refuse) return out;
  const ds = dataScope(a);
  const cmdFields = fieldsOf(c.payload);
  if (c.refuse) exprProblems(c.refuse, { ...ds, cmd: cmdFields }, 'its refuse test').forEach((t) => out.push(`${c.id} ${t}`));
  [].concat(c.effect || []).forEach((st, i) => {
    const at = `step ${i + 1}`;
    if (!EFFECT_OPS.includes(st.op)) { out.push(`${c.id} has an effect ${at} with an unknown op: ${st.op}.`); return; }
    // v1.0: forget removes every row held by one thing (an entity, a player) from all data kept per that kind.
    if (st.op === 'forget') {
      if (!a.keys.some((k) => k.id === st.keyedBy)) out.push(`${c.id} forgets data kept per ${st.keyedBy}, which is not a key kind.`);
      if (!st.value) out.push(`${c.id} forgets without a value (whose rows).`);
      else exprProblems(st.value, { ...ds, cmd: cmdFields }, 'its forget value').forEach((t) => out.push(`${c.id} ${t}`));
      if (st.keepSaved) exprProblems(st.keepSaved, { ...ds, cmd: cmdFields }, 'its keepSaved test').forEach((t) => out.push(`${c.id} ${t}`));
      return;
    }
    // v1.3: snapshot copies the saved data (or everything, what: all) into a slot of st.data; restore puts it back.
    if (st.op === 'snapshot' || st.op === 'restore') {
      if (!ds.dataIds.has(st.data)) out.push(`${c.id} keeps its save in data that does not exist: ${st.data}.`);
      else if (!ds.dataFields(st.data).has('snapshot') || !ds.dataFields(st.data).has('slot')) out.push(`${c.id} keeps its save in ${st.data}, which has no slot and snapshot fields.`);
      [['slot', st.slot], ['what', st.what]].filter(([, v]) => v != null).forEach(([k, v]) => exprProblems(v, { ...ds, cmd: cmdFields }, `its ${k}`).forEach((t) => out.push(`${c.id} ${t}`)));
      (st.emits || []).forEach((em) => { const e = a.events.find((x) => x.id === em.event); if (!e) out.push(`${c.id} announces an event that does not exist: ${em.event}.`); });
      return;
    }
    if (st.op !== 'none' && !ds.dataIds.has(st.data)) { out.push(`${c.id} has an effect ${at} on data that does not exist: ${st.data}.`); return; }
    const df = st.op === 'none' ? new Set() : ds.dataFields(st.data);
    const rowFields = st.in ? null : df; // entries inside a list have no declared fields
    if (st.in && !df.has(st.in)) out.push(`${c.id} works on ${st.data}.${st.in}, but ${st.data} has no field ${st.in}.`);
    const vars = new Set();
    const prev = i > 0 ? { prev: null } : {};
    // v1.0: a step with forEach runs once per item of a list; item and index may be read.
    if (st.forEach) { exprProblems(st.forEach, { ...ds, cmd: cmdFields, vars: new Set(), ...prev }, 'its step forEach').forEach((t) => out.push(`${c.id} ${t}`)); vars.add('item'); vars.add('index'); }
    Object.entries(st.let || {}).forEach(([k, v]) => { exprProblems(v, { ...ds, cmd: cmdFields, old: rowFields, vars, ...prev }, `let.${k}`).forEach((t) => out.push(`${c.id} ${t}`)); vars.add(k); });
    const sc = { ...ds, cmd: cmdFields, old: rowFields, vars, ...prev };
    if (st.if) exprProblems(st.if, sc, 'its step condition').forEach((t) => out.push(`${c.id} ${t}`));
    [].concat(st.any || []).forEach((k) => { if (!(k in (st.match || {}))) out.push(`${c.id} lets ${k} match any row, but does not match on ${k}.`); });
    Object.entries(st.match || {}).forEach(([k, v]) => {
      if (!df.has(k)) out.push(`${c.id} matches ${st.data} on ${k}, which ${st.data} does not have.`);
      exprProblems(v, { ...ds, cmd: cmdFields, vars, ...prev }, `match.${k}`).forEach((t) => out.push(`${c.id} ${t}`));
    });
    Object.entries(st.entry || {}).forEach(([k, v]) => exprProblems(v, { ...ds, cmd: cmdFields, vars, ...prev }, `entry.${k}`).forEach((t) => out.push(`${c.id} ${t}`)));
    Object.entries(st.set || {}).forEach(([k, v]) => {
      const dyn = DYNAMIC_KEY.exec(k); // v0.9: field[expression] or [expression]
      if (dyn) {
        if (dyn[1] && rowFields && !rowFields.has(dyn[1])) out.push(`${c.id} sets a key inside ${st.data}.${dyn[1]}, which ${st.data} does not have.`);
        exprProblems(dyn[2], sc, `the key of set.${k}`).forEach((t) => out.push(`${c.id} ${t}`));
      } else if (rowFields && !rowFields.has(k)) out.push(`${c.id} sets ${st.data}.${k}, which ${st.data} does not have.`);
      exprProblems(v, sc, `set.${k}`).forEach((t) => out.push(`${c.id} ${t}`));
    });
    if (st.dropIf) exprProblems(st.dropIf, { ...sc, row: rowFields }, 'dropIf').forEach((t) => out.push(`${c.id} ${t}`));
    (st.emits || []).forEach((em) => {
      const e = a.events.find((x) => x.id === em.event);
      if (!e) { out.push(`${c.id} announces an event that does not exist: ${em.event}.`); return; }
      const ef = fieldsOf(e.payload);
      const esc = { ...sc, row: rowFields };
      if (em.forEach) { exprProblems(em.forEach, esc, `the ${em.event} forEach`).forEach((t) => out.push(`${c.id} ${t}`)); esc.vars = new Set([...vars, 'item']); }
      Object.entries(em.map || {}).forEach(([k, v]) => {
        if (!ef.has(k)) out.push(`${c.id} fills ${em.event}.${k}, which ${em.event} does not carry.`);
        exprProblems(v, esc, `${em.event}.${k}`).forEach((t) => out.push(`${c.id} ${t}`));
      });
      if (em.if) exprProblems(em.if, esc, `the ${em.event} condition`).forEach((t) => out.push(`${c.id} ${t}`));
    });
  });
  return out;
}

/** v0.8: the win rules a game has picked, through win-any too. */
const pickedWinRules = (inst) => {
  const ids = new Set(inst.strategies || []);
  ((inst.ruleSettings || {})['win-any'] || {}).rules && [].concat(inst.ruleSettings['win-any'].rules).forEach((r) => ids.add(r));
  return ids;
};

/** v0.8: win conditions written as expressions, tested after every event in a dry run. */
export function winConditionsOf(inst) {
  const ids = pickedWinRules(inst);
  return ['win-conditions', 'win-roles'].filter((id) => ids.has(id)).flatMap((id) => [].concat(((inst.ruleSettings || {})[id] || {}).conditions || []).map((c) => ({ ...c, rule: id })));
}

/**
 * v0.8: the links a game's picked rules bring (points by formula, payouts), with the game's settings filled in.
 * A rule with a "link" template and the settings it names becomes { id: "rule:<id>", rule, on, send, ... }.
 */
export function ruleLinks(a, inst) {
  const out = [];
  [...new Set([...(inst.strategies || []), ...pickedWinRules(inst)])].forEach((sid) => {
    const st = a.strategies.find((x) => x.id === sid);
    const settings = (inst.ruleSettings || {})[sid] || {};
    if (!st || (!st.link && !st.links)) return;
    const params = new Map((st.params || []).map((p) => [p.id, p]));
    const valueOf = (key) => (settings[key] !== undefined ? settings[key] : (params.get(key) || {}).default);
    let missing = false;
    const fill = (v) => {
      if (typeof v !== 'string' || !v.includes('$')) return v;
      const whole = /^\$(\w+)$/.exec(v);
      if (whole) {
        const key = whole[1];
        if (key === 'grades') {
          const gs = [].concat(settings.grades || []).filter((g) => g && typeof g === 'object');
          return gs.reduceRight((acc, g) => `if(${g.when || 'true'}, ${JSON.stringify(g.payout ?? 0)}, ${acc})`, '0');
        }
        return valueOf(key);
      }
      // v0.9: a setting inside an expression: an expression setting goes in brackets, a value is quoted.
      return v.replace(/\$(\w+)/g, (m, key) => {
        const x = valueOf(key);
        if (x == null || x === '') { missing = true; return 'null'; }
        // v1.1: an expression setting may itself name another setting (one level: $tied can read $winner).
        if ((params.get(key) || {}).kind === 'expression') return `(${typeof x === 'string' && x.includes('$') && !x.includes(`$${key}`) ? fill(x) : x})`;
        if (typeof x === 'number' || typeof x === 'boolean') return `(${x})`;
        return `'${String(x).split("'").join('')}'`;
      });
    };
    // v1.0: a rule may bring several links ("links"); each is filled the same way.
    const templates = st.links || [st.link];
    const built = templates.map((tpl, ti) => {
      const l = { id: templates.length > 1 ? `rule:${sid}#${ti + 1}` : `rule:${sid}`, rule: sid };
      const fillDeep = (v) => {
        if (Array.isArray(v)) return v.map(fillDeep);
        if (v && typeof v === 'object') { const o = {}; Object.entries(v).forEach(([kk, vv]) => { const x = fillDeep(vv); if (x != null && x !== '') o[kk] = x; }); return o; }
        return fill(v);
      };
      Object.entries(tpl).forEach(([k, v]) => { const x = fillDeep(v); if (x != null && x !== '') l[k] = x; });
      if (typeof l.if === 'string') l.if = { reads: [].concat(settings.reads || []), test: l.if };
      if (l.let && typeof l.let !== 'object') delete l.let;
      return l;
    });
    if (missing) return;
    built.forEach((l) => { if (l.on && (l.send || l.sends)) out.push(l); });
  });
  return out;
}

/** The game's links written out in full: { id, on, send, if, reads, module }. Unknown link ids become problems. */
export function resolveLinks(arch, inst, problems = []) {
  const offered = new Map(arch.modules.flatMap((m) => (m.links || []).map((l) => [l.id, { ...l, module: m.id }])));
  return (inst.links || []).map((l, i) => {
    const base = typeof l === 'string' ? l : l.use;
    if (base) {
      const x = offered.get(base);
      if (!x) { problems.push({ rule: 'names', text: `The game turns on a link that no module offers: ${base}.`, ids: [] }); return null; }
      if (typeof l === 'string') return x;
      const { use, ...own } = l; // a module's link, adjusted by the game
      return { ...x, ...own, id: own.id || x.id, module: x.module, adjusted: true };
    }
    return { id: l.id || `link-${i + 1}`, ...l };
  }).filter(Boolean);
}

/** The field names a payload offers: "for (a player or entity)" is "for"; "containerId or entityId (...)" is both. */
export const fieldsOf = (payload) => new Set((payload || []).flatMap((p) => p.split('(')[0].split(' or ').map((x) => x.trim().split(/\s+/)[0]).filter(Boolean)));

/** Problems with one link's adjustable parts: set, map, expr, if, forEach, order. */
function linkProblems(a, l, label, extra = {}) {
  const out = [];
  const bad = (rule, text) => out.push({ rule, text: `The link ${label} ${text}`, ids: [] });
  const ev = a.events.find((e) => e.id === l.on);
  const evFields = ev ? fieldsOf(ev.payload) : null;
  const dataIds = new Set(a.data.map((d) => d.id));
  const dataFields = (id) => { const d = a.data.find((x) => x.id === id); return d ? fieldsOf(d.fields) : new Set(); };
  const forEachIsExpr = l.forEach && !['player', 'team'].includes(l.forEach) && !dataIds.has(l.forEach);
  const rowFields = l.forEach === 'player' ? dataFields('Players') : l.forEach === 'team' ? dataFields('Teams') : l.forEach && !forEachIsExpr ? dataFields(l.forEach) : null;
  // v0.7: every expression is parsed, and every field it reads is checked against the event, the row or the data.
  // v0.8: through exprProblems; let names may be read by the steps after them and by if, map and expr.
  const vars = new Set();
  const scopeNow = () => ({ dataIds, dataFields, vars, event: evFields, ...(l.forEach || extra.row || extra.hasRow ? { row: extra.row || rowFields } : {}) });
  (extra.vars || []).forEach((v) => vars.add(v));
  const checkExpr = (where, src) => exprProblems(src, scopeNow(), where).forEach((t) => bad(/no data called/.test(t) ? 'names' : 'linked', t.replace(/^reads row\.([^ ]*) in (.*), but there is no row there\.$/, 'reads row.$1 in $2, but it does not send once per row (no forEach).')));
  if (forEachIsExpr) { exprProblems(l.forEach, { dataIds, dataFields, vars: new Set(extra.vars || []), event: evFields }, 'its forEach').forEach((t) => bad('linked', t)); vars.add('item'); }
  if (l.let && typeof l.let === 'object') Object.entries(l.let).forEach(([k, v]) => { checkExpr(`"let.${k}"`, v); vars.add(k); });
  if (l.sends != null && (!Array.isArray(l.sends) || !l.sends.length)) bad('linked', 'has "sends" that is not a list of commands.');
  if (Array.isArray(l.sends) && l.sends.length && l.send) bad('linked', 'has both "send" and "sends"; use one.');
  linkSends(l).forEach((x) => {
    const cmd = a.commands.find((c) => c.id === x.send);
    const cmdFields = cmd ? fieldsOf(cmd.payload) : null;
    if (x.copy != null && x.copy !== false && !Array.isArray(x.copy)) bad('linked', 'has a copy that is not false or a list of fields.');
    ['set', 'map', 'expr'].forEach((part) => Object.entries(x[part] || {}).forEach(([k, v]) => {
      if (cmdFields && !cmdFields.has(k)) bad('linked', `sets ${k} in "${part}", but ${x.send} has no field ${k}.`);
      if (part !== 'set') checkExpr(`"${part}.${k}"`, v);
    }));
  });
  if (l.if && typeof l.if === 'object') {
    [].concat(l.if.reads || []).forEach((d) => dataIds.has(d) || bad('names', `has a condition that reads data that does not exist: ${d}.`));
    if (l.if.test) checkExpr('its condition', l.if.test);
  }
  if (forEachIsExpr) { try { parse(l.forEach); } catch (e) { bad('linked', `sends once per ${l.forEach}, which is not player, team, a piece of data or an expression.`); } }
  if (l.order != null && typeof l.order !== 'number') bad('linked', 'has an order that is not a number.');
  return out;
}

/**
 * v0.8: handle one command against a dry-run state: test refuse, run the effect steps, and return the events it
 * announces. Returns { events, refused, opaque }. The state is changed in place (data become lists of rows).
 * v0.9: computed set keys, prev (the row the step before wrote) and emits with forEach.
 */
export function applyCommand(a, state, name, fields) {
  const env = envFor(a, state);
  const c = a.commands.find((x) => x.id === name);
  if (!c) return { events: [], opaque: true };
  const ctxOf = (vars, more = {}) => ({ ...env, vars, ...more });
  if (c.refuse && run(c.refuse, ctxOf({ cmd: fields }))) return { events: [], refused: true }; // tested even when there is no effect
  if (!c.effect) return { events: [], opaque: true };
  const events = [];
  const evalMap = (m, ctx) => Object.fromEntries(Object.entries(m || {}).map(([k, v]) => [k, run(v, ctx)]));
  let prev = {};
  // v1.0: one pass of a step; a step with forEach makes one pass per item (item and index in its vars).
  const runStep = (st, extra) => {
    const anyOf = new Set(st.any || []);
    const same = (r, m) => Object.entries(m).every(([k, v]) => (anyOf.has(k) && (v == null || v === '')) || (r[k] ?? null) === (v ?? null));
    let row = {};
    let vars = { cmd: fields, old: {}, prev, ...extra };
    let happened = true;
    const stepBase = ctxOf({ cmd: fields, prev, ...extra });
    const prepare = (o) => { vars = runLets(st.let, ctxOf({ cmd: fields, old: o, prev, ...extra })); return !st.if || run(st.if, ctxOf(vars)); };
    const setFrom = (startRow) => {
      const r = { ...startRow };
      Object.entries(st.set || {}).forEach(([k, v]) => {
        const value = run(v, ctxOf(vars));
        const dyn = DYNAMIC_KEY.exec(k);
        if (!dyn) { r[k] = value; return; }
        const key = run(dyn[2], ctxOf(vars));
        if (dyn[1]) r[dyn[1]] = { ...(r[dyn[1]] && typeof r[dyn[1]] === 'object' && !Array.isArray(r[dyn[1]]) ? r[dyn[1]] : {}), [key]: value };
        else r[key] = value;
      });
      return r;
    };
    const fill = (m) => { const r = { ...m }; Object.keys(r).forEach((k) => { if (anyOf.has(k) && (r[k] == null || r[k] === '')) delete r[k]; }); return r; };
    if (st.op === 'forget') {
      // v1.0: remove every row this one holds, from all data kept per st.keyedBy (not content, not saved).
      const who = run(st.value, stepBase);
      if (who == null || who === '') return;
      const keepSaved = st.keepSaved ? Boolean(run(st.keepSaved, stepBase)) : false; // v1.2: a logout keeps what is saved
      const isSaved = (d) => d.lifetime === 'saved' || Object.values(d.lifetimeBy || {}).includes('saved');
      a.data.filter((d) => d.keyedBy === st.keyedBy && d.lifetime !== 'content' && d.id in state && !(keepSaved && isSaved(d))) /* v1.1: saved data too */.forEach((d) => {
        const h = holderOf(d);
        const keep = [].concat(state[d.id] || []).filter((r) => !r || r[h] !== who);
        if (keep.length) state[d.id] = keep; else delete state[d.id];
      });
      prev = { [st.keyedBy]: who };
      return;
    }
    if (st.op === 'snapshot' || st.op === 'restore') {
      // v1.3: a save holds copies of rows. "saved" takes the data kept between sessions; "all" everything not content.
      const slot = run(st.slot || "'auto'", stepBase);
      const rows = [].concat(state[st.data] || []);
      const isSaved = (d) => d.lifetime === 'saved' || Object.values(d.lifetimeBy || {}).includes('saved');
      if (st.op === 'snapshot') {
        const what = st.what ? run(st.what, stepBase) : 'saved';
        const snap = {};
        a.data.filter((d) => d.id !== st.data && d.lifetime !== 'content' && (what === 'all' || isSaved(d)) && d.id in state).forEach((d) => { snap[d.id] = JSON.parse(JSON.stringify(state[d.id])); });
        row = { ...(rows.find((r) => r && r.slot === slot) || {}), slot, what, snapshot: snap, updatedAt: Number((rowsOf0(state, 'ClockState')[0] || {}).now) || 0 };
        state[st.data] = [...rows.filter((r) => !r || r.slot !== slot), row];
      } else {
        const saved = rows.find((r) => r && r.slot === slot);
        if (!saved) return;
        const what = saved.what || 'saved';
        a.data.filter((d) => d.id !== st.data && d.lifetime !== 'content' && (what === 'all' || isSaved(d))).forEach((d) => {
          if (saved.snapshot && d.id in saved.snapshot) state[d.id] = JSON.parse(JSON.stringify(saved.snapshot[d.id])); else delete state[d.id];
        });
        row = saved;
      }
      const ctx = ctxOf({ cmd: fields, prev }, { row });
      (st.emits || []).forEach((em) => { if (!em.if || run(em.if, ctx)) events.push({ id: em.event, payload: evalMap(em.map, ctx), by: name }); });
      prev = row;
      return;
    }
    const had = st.data in state;
    if (st.op === 'none') happened = prepare({});
    else {
      const cur = state[st.data];
      const rows = Array.isArray(cur) ? cur : cur ? [cur] : [];
      state[st.data] = rows;
      const m = evalMap(st.match, stepBase);
      if (st.in) {
        let parent = rows.find((r) => same(r, m));
        if (!parent && st.op === 'upsert') { parent = { ...fill(m), [st.in]: [] }; rows.push(parent); }
        if (!parent) happened = false;
        else {
          const list = [].concat(parent[st.in] || []);
          parent[st.in] = list;
          const em = evalMap(st.entry, stepBase);
          const at = list.findIndex((r) => same(r, em));
          if (!prepare(at >= 0 ? { ...list[at] } : {})) happened = false;
          else if (st.op === 'remove') { if (at >= 0) list.splice(at, 1); else happened = false; } else if (st.op === 'update' && at < 0) happened = false;
          else if (st.op === 'insert') { row = setFrom(em); list.push(row); } else {
            row = setFrom(at >= 0 ? list[at] : em);
            if (st.dropIf && run(st.dropIf, ctxOf(vars, { row }))) { if (at >= 0) list.splice(at, 1); } else if (at >= 0) list[at] = row; else list.push(row);
          }
        }
      } else {
        const at = st.op === 'insert' ? -1 : rows.findIndex((r) => same(r, m));
        if (!prepare(at >= 0 ? { ...rows[at] } : {})) happened = false;
        else if (st.op === 'insert') { row = setFrom(fill(m)); rows.push(row); } else if (st.op === 'remove') { if (at < 0) happened = false; for (let i = rows.length - 1; i >= 0; i -= 1) if (same(rows[i], m)) rows.splice(i, 1); } else if (st.op === 'update' && at < 0) happened = false;
        else { row = setFrom(at >= 0 ? rows[at] : fill(m)); if (at >= 0) rows[at] = row; else rows.push(row); }
      }
    }
    if (!had && st.op !== 'none' && !state[st.data].length) delete state[st.data]; // a skipped step leaves no empty data
    if (!happened) return;
    (st.emits || []).forEach((em) => {
      const ctx = ctxOf(vars, { row });
      if (em.if && !run(em.if, ctx)) return;
      const items = em.forEach ? [].concat(run(em.forEach, ctx) ?? []) : [undefined];
      items.forEach((item) => {
        const ictx = em.forEach ? { ...ctx, vars: { ...vars, item } } : ctx;
        events.push({ id: em.event, payload: evalMap(em.map, ictx), by: name });
      });
    });
    prev = row;
  };
  [].concat(c.effect).forEach((st) => {
    if (!st.forEach) { runStep(st, {}); return; }
    const items = [].concat(run(st.forEach, ctxOf({ cmd: fields, prev })) ?? []);
    items.forEach((item, index) => runStep(st, { item, index }));
  });
  return { events };
}

/** v0.9: the reactions of a game's active systems, minus the ones it turns off: { id: "<system>.<id>", system, ... }. */
export function reactionsOf(a, inst) {
  const on = new Set(activeSystems(a, inst.modules || []).map((s) => s.id));
  const off = new Set(inst.reactionsOff || []);
  return a.systems.filter((s) => on.has(s.id)).flatMap((s) => (s.reacts || []).map((r) => ({ ...r, id: `${s.id}.${r.id}`, system: s.id, copy: r.copy ?? false }))).filter((r) => !off.has(r.id));
}

/**
 * v0.9: the triggers written in content that fire on one event: for each row of a system's contentTriggers table, the
 * holders (rows of heldIn, or the thing the event names) whose definition has a trigger on this event.
 * v1.0: any active system may have such a table (dialogue runs its own lines' sends); a row may narrow the holders
 * with "when" (an expression over row, the holder) and "scope" ({ eventField: holderField }: an event that names a
 * different ability or entity than the holder does not fire it).
 * Returns [{ link, row, vars: { holder, def }, system }], each link in the usual shape.
 */
export function contentTriggersFor(a, inst, state, e) {
  const env = envFor(a, state);
  const rowsOf = (id) => { const v = state[id]; return Array.isArray(v) ? v : v ? [v] : []; };
  const out = [];
  activeSystems(a, inst.modules || []).filter((s) => (s.contentTriggers || []).length).forEach((sys) => sys.contentTriggers.forEach((t) => {
    if (t.on && t.on !== e.id) return;
    const defs = rowsOf(t.data);
    if (!defs.length) return;
    let holders = [];
    if (t.heldIn) {
      holders = rowsOf(t.heldIn);
      if (t.list) holders = holders.flatMap((r) => [].concat(r[t.list] || []).map((x) => ({ ...x, [t.holder]: r[t.holder] })));
    } else if (t.named && e.payload[t.named] != null) holders = [e.payload];
    holders = holders.filter((hr) => Object.entries(t.scope || {}).every(([ef, hf]) => e.payload[ef] == null || e.payload[ef] === '' || e.payload[ef] === hr[hf]));
    // v1.2: an event that names a definition no holder has any more (the last item of a stack was just used) still fires
    // its triggers, for the holder the event names.
    if (t.orNamed && e.payload[t.orNamed] != null && e.payload[t.orNamed] !== '' && !holders.some((hr) => hr[t.key] === e.payload[t.orNamed])) {
      const hf = Object.entries(t.scope || {}).find(([, h]) => h === t.holder);
      const who = hf ? e.payload[hf[0]] : undefined;
      if (who != null && who !== '') holders.push({ [t.key]: e.payload[t.orNamed], [t.holder]: who, count: 0 });
    }
    if (t.when) holders = holders.filter((hr) => { try { return run(t.when, { ...env, row: hr, event: e.payload }); } catch (err) { return false; } });
    holders.forEach((hr) => {
      const def = defs.find((d) => d[t.key] === hr[t.key] || (t.named && d[t.key] === e.payload[t.named]));
      if (!def) return;
      [].concat(def[t.field] || []).forEach((tr, i) => {
        if (!tr || typeof tr !== 'object' || (tr.on || t.on) !== e.id) return;
        // v1.1: a trigger may narrow what fires it with match (an expression over event, row, holder and def).
        if (tr.match) { try { if (!run(tr.match, { ...env, event: e.payload, row: hr, vars: { holder: hr[t.holder], def } })) return; } catch (err) { return; } }
        const link = { ...tr, id: `trigger:${t.data}.${def[t.key]}${[].concat(def[t.field]).length > 1 ? `#${i + 1}` : ''}`, on: e.id, copy: tr.copy ?? false };
        delete link.match;
        if (typeof link.if === 'string') link.if = { reads: [], test: link.if };
        out.push({ link, row: hr, vars: { holder: hr[t.holder], def }, system: sys.id });
      });
    });
  }));
  return out;
}

/** v1.0: every trigger written in a scenario's content, for checking: [{ link, table, system, scenario }]. */
export function contentTriggersIn(a, inst, state) {
  const out = [];
  const rowsOf = (id) => { const v = state[id]; return Array.isArray(v) ? v : v ? [v] : []; };
  activeSystems(a, inst.modules || []).filter((s) => (s.contentTriggers || []).length).forEach((sys) => sys.contentTriggers.forEach((t) => {
    rowsOf(t.data).forEach((def) => [].concat(def[t.field] || []).forEach((tr, i) => {
      if (!tr || typeof tr !== 'object') return;
      const link = { ...tr, id: `trigger:${t.data}.${def[t.key]}${[].concat(def[t.field]).length > 1 ? `#${i + 1}` : ''}`, on: tr.on || t.on };
      if (typeof link.if === 'string') link.if = { reads: [], test: link.if };
      out.push({ link, table: t, system: sys });
    }));
  }));
  return out;
}

/**
 * v0.8 dry run: play sample steps through a game's frame and return what happened.
 * scenario = { state: { DataId: [rows] }, events: [step], random, chain }, where a step is { id, payload } (an event),
 * { wait: seconds } or, v1.0, { send, fields } (a command, as player input would send it: refuse, then effect).
 * Frame, for each event, first in first out: the game's links (order, then file order), then the reactions of its
 * systems and the triggers in content, then the picked rules' links. All the commands one link sends are worked out
 * from the state as it was, then handled in order, each at once; the events they announce join the queue
 * (OutcomeReached goes ahead of a waiting ScopeEnded). After each event the win conditions are tested; one that holds
 * sends DeclareOutcome. A ScopeEnded clears its data when the frame ends, or just before the same scope starts again.
 * v1.0: a wait moves time on from timer to timer, so a timer that ends partway through (a slow motion running out)
 * changes the rest of the wait; timers run on game time (scaled, stopped by a pause) or real time (clock: 'real');
 * a timer with "every" starts again when it ends. With chain: false only the given events run, through the game's
 * links, and nothing is applied (the v0.7 dry run).
 * Returns { sent: [{ link, send, fields, copied, refused }], events: [{ id, payload }], opaque: [command ids],
 * problems: [text], state, dataIds }.
 */
export function dryRun(arch, inst, scenario) {
  const { arch: a, links } = applyInstance(arch, inst);
  const rules = ruleLinks(a, inst);
  const chain = scenario.chain !== false;
  const reactions = chain ? reactionsOf(a, inst) : [];
  const state = JSON.parse(JSON.stringify(scenario.state || {}));
  const env = envFor(a, state);
  Object.defineProperty(state, '$random', { value: scenario.random, enumerable: false, writable: true }); // v1.1: command effects (shuffle, pick, roll, chance) use the scenario's random too
  const { dataIds } = env;
  const failedConds = new Set();
  const sent = [];
  const events = [];
  const problems = [];
  const opaque = new Set();
  const conds = chain ? winConditionsOf(inst) : [];
  let decided = false; // v1.3: decided for the scope the win rules decide (GameRules.outcomeScope; empty: the match)
  const rulesScope = () => { const g = rowsOf0(state, 'GameRules')[0] || {}; return g.outcomeScope || ''; };
  const queue = [];
  let steps = 0;
  let looped = false;
  const maxEvents = Math.min(3000, Math.max(50, Number(scenario.maxEvents) || 300)); // v1.2: a scenario may raise it (a 22-player match)
  const settling = []; // v1.2: links marked settle run once the frame has nothing else left
  const rowsOf = (id) => { const v = state[id]; return Array.isArray(v) ? v : v ? [v] : []; };
  // v0.9: OutcomeReached goes ahead of any ScopeEnded waiting in the queue, so the outcome is announced first.
  const enqueue = (x) => {
    if (x.id !== 'OutcomeReached') { queue.push(x); return; }
    if ((x.payload.scope || '') === rulesScope()) decided = true; // v1.3: a round's outcome leaves the match undecided
    const at = queue.findIndex((q) => q.id === 'ScopeEnded');
    if (at < 0) queue.push(x); else queue.splice(at, 0, x);
  };
  const handle = (item) => {
    sent.push(item);
    if (!chain) return;
    const res = applyCommand(a, state, item.send, item.fields);
    if (res.opaque) opaque.add(item.send);
    if (res.refused) item.refused = true;
    res.events.forEach(enqueue);
  };
  const runLink = (l, e, extra = {}) => {
    const event = e.payload;
    const base = { ...env, event, random: scenario.random };
    let rows;
    let perItem = false;
    try {
      if (!l.forEach) rows = [extra.row || null];
      else if (l.forEach === 'player') rows = rowsOf('Players');
      else if (l.forEach === 'team') rows = rowsOf('Teams');
      else if (dataIds.has(l.forEach)) rows = rowsOf(l.forEach);
      else { rows = [].concat(run(l.forEach, { ...base, row: extra.row || null, vars: extra.vars }) ?? []); perItem = true; } // v1.0: a list
    } catch (err) { problems.push(`The link ${l.id} failed on ${e.id}: ${err.message}.`); return; }
    rows.forEach((row) => {
      const vars = perItem ? { ...(extra.vars || {}), item: row } : extra.vars;
      const ctx = { ...base, row: perItem ? (row && typeof row === 'object' ? row : extra.row || null) : row, vars };
      try {
        if (l.let && typeof l.let === 'object') ctx.vars = runLets(l.let, ctx);
        if (l.if && typeof l.if === 'object' && l.if.test && !run(l.if.test, ctx)) return;
        // v0.9: every command's fields come from the state as it was when the link fired; then each is handled.
        const items = linkSends(l).map((x) => {
          const cmd = a.commands.find((c) => c.id === x.send);
          const fields = {};
          Object.entries(x.set || {}).forEach(([k, v]) => { fields[k] = v; });
          Object.entries(x.map || {}).forEach(([k, v]) => { fields[k] = run(v, ctx); });
          Object.entries(x.expr || {}).forEach(([k, v]) => { fields[k] = run(v, ctx); });
          const copied = [];
          const may = x.copy === false ? [] : Array.isArray(x.copy) ? x.copy : null;
          if (cmd) fieldsOf(cmd.payload).forEach((f) => { if (!(f in fields) && f in event && (!may || may.includes(f))) { fields[f] = event[f]; copied.push(f); } });
          const item = { link: l.id, send: x.send, fields, on: e.id };
          if (copied.length) item.copied = copied;
          return item;
        });
        items.forEach(handle);
      } catch (err) { problems.push(`The link ${l.id} failed on ${e.id}: ${err.message}.`); }
    });
  };
  // v0.9: a ScopeEnded clears at the end of the frame. v1.0: rows are found by the data's holder field; a row with
  // its own "scope" lives as long as that scope; data with keptBy keeps the rows its definition keeps across scopes.
  const pending = [];
  const clearScope = ({ scope, for: who }) => {
    if (!who && scope === rulesScope()) decided = false; // v1.3: the next round can be decided again
    const before = rowsOf('EntityRegistry').map((r) => r.entityId);
    // v1.3: a player's entity that holds saved data (a village, a hero) outlives the scope; so does one spawned with a longer scope.
    const playerIds = new Set(rowsOf('Players').map((p) => p.playerId).filter(Boolean));
    const savedData = a.data.filter((d) => d.keyedBy === 'entity' && d.id !== 'EntityRegistry' && (d.lifetime === 'saved' || Object.values(d.lifetimeBy || {}).includes('saved')));
    const holdsSaved = new Set(savedData.flatMap((d) => { const h = holderOf(d); return rowsOf(d.id).map((r) => r && r[h]); }).filter((x) => x != null && x !== ''));
    const players = new Set(rowsOf('Players').flatMap((p) => [p.playerId, p.entityId]).filter((x) => x != null && x !== ''));
    const teams = new Set(rowsOf('Teams').map((t) => t.teamId).filter(Boolean));
    a.data.forEach((d) => {
      if (!(d.id in state) || d.lifetime === 'content') return;
      const by = d.lifetimeBy || {};
      const holderAware = 'player' in by || 'team' in by;
      const rowScoped = fieldsOf(d.fields).has('scope');
      if (!holderAware && !rowScoped && d.lifetime !== scope) return;
      const h = holderOf(d);
      const keep = rowsOf(d.id).filter((r) => {
        const key = r[h];
        if (who && key !== who) return true; // a scope that ended for one entity or player clears only its rows
        const kind = players.has(key) ? 'player' : teams.has(key) ? 'team' : 'default';
        const life = rowScoped && r.scope ? r.scope : holderAware ? (by[kind] || d.lifetime) : d.lifetime;
        if (life !== scope) return true;
        if (d.id === 'EntityRegistry' && holdsSaved.has(r.entityId) && (playerIds.has(r.owner) || rowsOf('Players').some((p) => p.entityId === r.entityId))) return true; // v1.3
        if (d.keptBy) {
          const def = rowsOf(d.keptBy.data).find((x) => x[d.keptBy.match] === r[d.keptBy.match]);
          const k = def ? def[d.keptBy.field] : null;
          if (k === 'saved' || [].concat(k || []).includes(scope)) return true;
        }
        return false;
      });
      if (keep.length) state[d.id] = keep; else delete state[d.id];
    });
    // v1.1: an entity a scope reset removed takes its rows with it, as DespawnEntity does.
    const gone = before.filter((x) => !rowsOf('EntityRegistry').some((r) => r.entityId === x));
    gone.forEach((who) => forgetEntity(who));
  };
  const forgetEntity = (who) => a.data.filter((d) => d.keyedBy === 'entity' && d.lifetime !== 'content' && d.id in state && d.id !== 'EntityRegistry').forEach((d) => {
    const h = holderOf(d);
    const keep = rowsOf(d.id).filter((r) => !r || r[h] !== who);
    if (keep.length) state[d.id] = keep; else delete state[d.id];
  });
  const testConditions = (e) => {
    if (!chain || decided || !conds.length) return;
    const hit = conds.find((c, ci) => { try { return c.when && run(c.when, { ...env, event: e.payload }); } catch (err) { if (!failedConds.has(ci)) problems.push(`The win condition for ${c.side} failed: ${err.message}.`); failedConds.add(ci); return false; } });
    if (!hit) return;
    const lose = hit.result === 'lose';
    // v1.0: a condition that holds sends DeclareOutcome, with its own reason (or "<side> win/lose condition").
    const item = { link: `rule:${hit.rule}`, send: 'DeclareOutcome', fields: { winner: lose ? '' : hit.side, loser: lose ? hit.side : '', reason: hit.reason || `${hit.side} ${lose ? 'lose' : 'win'} condition` }, on: e.id };
    handle(item);
    if (item.refused) decided = true; // v1.3: this scope is already decided; OutcomeReached sets it otherwise
  };
  const toTest = [];
  const runQueue = () => {
    while (queue.length && !looped) {
      steps += 1;
      if (steps > maxEvents) { problems.push(`The chain ran past ${maxEvents} events, so it is probably a loop (a scenario may raise this with maxEvents).`); looped = true; break; }
      // v1.1: the waiting win tests run before a scope ends, so the outcome is still announced first.
      if (queue[0].id === 'ScopeEnded' && toTest.length) { while (toTest.length && !decided) testConditions(toTest.shift()); toTest.length = 0; if (queue[0].id !== 'ScopeEnded') continue; }
      const e = queue.shift();
      if (chain && e.id === 'ScopeStarted') { const i = pending.findIndex((p) => p.scope === e.payload.scope); if (i >= 0) clearScope(pending.splice(i, 1)[0]); }
      events.push({ id: e.id, payload: e.payload });
      const mine = links.map((l, i) => ({ l, i })).filter(({ l }) => l.on === e.id).sort((x, y) => (x.l.order ?? 1e9) - (y.l.order ?? 1e9) || x.i - y.i).map(({ l }) => l);
      const go = (l, x) => { if (chain && l.settle) settling.push({ l, e, x }); else runLink(l, e, x); };
      mine.forEach((l) => go(l));
      if (chain) {
        reactions.filter((l) => l.on === e.id && !l.late).forEach((l) => go(l));
        contentTriggersFor(a, inst, state, e).forEach((t) => go(t.link, t));
        rules.filter((l) => l.on === e.id).forEach((l) => go(l));
        reactions.filter((l) => l.on === e.id && l.late).forEach((l) => go(l)); // v1.1: late reactions run after the rules
        if (e.id === 'ScopeEnded' && e.payload.scope) pending.push({ scope: e.payload.scope, for: e.payload.for });
      }
      // v1.1: win conditions are tested once the frame's commands have run (so a revive comes first), in event order.
      if (chain && !decided && conds.length) toTest.push(e);
      if (!queue.length) { while (toTest.length && !decided) testConditions(toTest.shift()); toTest.length = 0; }
      // v1.2: settle links run when nothing else is left (the next turn opens after the last one's settlement), not after an outcome.
      if (!queue.length && settling.length) { const batch = settling.splice(0); if (!decided) batch.forEach(({ l, e: se, x }) => runLink(l, se, x)); }
    }
    while (pending.length) clearScope(pending.shift());
  };
  // v1.0: time moves from timer to timer. Game time is real time times the time scales (0 when paused).
  const scaleNow = () => { const c = rowsOf('ClockState')[0] || {}; return c.paused ? 0 : Object.values(c.scales || {}).reduce((p, x) => p * (Number(x) || 0), 1); };
  const wait = (seconds) => {
    let left = Math.max(0, Number(seconds) || 0);
    for (let guard = 0; guard < 500 && !looped; guard += 1) {
      const clock = rowsOf('ClockState')[0] || {};
      const scale = scaleNow();
      const now = Number(clock.now) || 0;
      const real = Number(clock.realNow) || 0;
      const wall = Number(clock.wallNow) || 0; // v1.3: the real-world clock, when the game has one
      const timers = rowsOf('Timers');
      const realLeft = (t) => (t.clock === 'real' ? Number(t.endsAt) - real : t.clock === 'wall' ? Number(t.endsAt) - wall : scale > 0 ? (Number(t.endsAt) - now) / scale : Infinity);
      const step = Math.max(0, Math.min(left, ...timers.filter((t) => !t.paused).map(realLeft)));
      const dGame = step * scale;
      timers.forEach((t) => { if (t.paused) t.endsAt = (Number(t.endsAt) || 0) + (t.clock === 'real' || t.clock === 'wall' ? step : dGame); });
      const nowAfter = now + dGame;
      const realAfter = real + step;
      const wallAfter = wall + step;
      state.ClockState = [{ ...clock, now: nowAfter, realNow: realAfter, ...(clock.wallNow != null && clock.wallNow !== '' ? { wallNow: wallAfter } : {}) }];
      left -= step;
      const ended = timers.filter((t) => !t.paused && Number(t.endsAt) <= (t.clock === 'real' ? realAfter : t.clock === 'wall' ? wallAfter : nowAfter) + 1e-9).sort((x, y) => x.endsAt - y.endsAt);
      if (!ended.length && left <= 1e-9) break;
      if (!ended.length && step === 0) break;
      if (timers.length) {
        const again = ended.filter((t) => Number(t.every) > 0);
        again.forEach((t) => { t.endsAt = Number(t.endsAt) + Number(t.every); });
        state.Timers = timers.filter((t) => !ended.includes(t) || again.includes(t));
        if (!state.Timers.length) delete state.Timers;
      }
      ended.forEach((t) => queue.push({ id: 'TimerExpired', payload: { name: t.name, for: t.for ?? '', data: t.data ?? '' }, by: 'clock' }));
      runQueue();
      // v1.2: a timer of 0 seconds started as the wait ends still fires in this wait (the loop's top ends it otherwise).
    }
  };
  // v0.8: each given step is its own frame: it and everything it causes are handled before the next one.
  for (const g of scenario.events || []) {
    if (looped) break;
    if (g.wait != null) { if (chain) wait(g.wait); continue; }
    if (g.send) {
      if (!a.commands.some((c) => c.id === g.send)) { problems.push(`A step sends a command that does not exist: ${g.send}.`); continue; }
      handle({ link: 'scenario', send: g.send, fields: { ...(g.fields || {}) }, on: '(scenario)' });
    } else queue.push({ id: g.id, payload: g.payload || {} });
    runQueue();
  }
  return { sent, events, opaque: [...opaque], problems, state, dataIds, env: envFor(a, state) };
}

/** v0.8: do the events handled and the final state match what a scenario expects? */
export function matchOutcome(result, scenario) {
  const out = [];
  let at = 0;
  (scenario.expectEvents || []).forEach((want) => {
    const same = (x) => x.id === want.id && Object.entries(want.payload || {}).every(([k, v]) => JSON.stringify(x.payload[k]) === JSON.stringify(v));
    const found = result.events.findIndex((x, i) => i >= at && same(x));
    if (found < 0) out.push(`expected the event ${want.id}${want.payload ? ` with ${JSON.stringify(want.payload)}` : ''}, but it did not happen (events: ${result.events.map((x) => x.id).join(', ') || 'none'})`);
    else at = found + 1;
  });
  (scenario.expectState || []).forEach((src) => {
    try { if (!run(src, result.env || { state: result.state, dataIds: result.dataIds })) /* v1.1: declared keys too */ out.push(`expected "${src}" at the end, but it is false`); } catch (err) { out.push(`could not test "${src}": ${err.message}`); }
  });
  return out;
}

/** Does what was sent match what a scenario expects? expect is a list of { send, fields }, matched in order. */
export function matchExpected(sent, scenario) {
  const out = [];
  let at = 0;
  (scenario.expect || []).forEach((want) => {
    const same = (s) => s.send === want.send && (want.refused == null || Boolean(s.refused) === Boolean(want.refused)) && Object.entries(want.fields || {}).every(([k, v]) => JSON.stringify(s.fields[k]) === JSON.stringify(v));
    const found = sent.findIndex((s, i) => i >= at && same(s));
    if (found < 0) out.push(`expected ${want.send}${want.fields ? ` with ${JSON.stringify(want.fields)}` : ''}${want.refused ? ' (refused)' : want.refused === false ? ' (not refused)' : ''}, but the links did not send it${sent.length ? ` (they sent: ${sent.map((s) => `${s.send} ${JSON.stringify(s.fields)}`).join('; ')})` : ' anything'}`);
    else at = found + 1;
  });
  if (scenario.exact && sent.length !== (scenario.expect || []).length) out.push(`expected exactly ${(scenario.expect || []).length} commands, but the links sent ${sent.length}`);
  return out;
}

/** A fallback is a sentence, or { to, disables: [command or system ids] }. */
const fallbackText = (fb) => (typeof fb === 'string' ? fb : (fb && fb.to) || '');

/**
 * v1.2: a game's settings ({ view: 'side', platform: ['pc', 'console'], ... }) against the model's gameSettings. Each
 * option may need capabilities (VR needs vr-tracking), which go through the engine check; and may usually come with
 * modules, which are noted when the game leaves them off.
 */
export function settingsOf(a, inst) {
  const out = [];
  Object.entries(inst.settings || {}).forEach(([id, v]) => {
    const set = (a.gameSettings || []).find((x) => x.id === id);
    [].concat(v).forEach((ov) => out.push({ id, value: ov, set, option: set ? (set.options || []).find((o) => o.id === ov) : null }));
  });
  return out;
}
function settingsProblems(a, inst, r) {
  const mods = new Set(r.modules);
  settingsOf(a, inst).forEach(({ id, value, set, option }) => {
    if (!set) { r.errors.push({ rule: 'settings', text: `The game gives a setting the model does not have: ${id}.`, ids: [] }); return; }
    if (!option) { if (!set.free) r.errors.push({ rule: 'settings', text: `${set.name} has no option ${value} (options: ${(set.options || []).map((o) => o.id).join(', ')}).`, ids: [] }); return; }
    (option.modules || []).filter((m) => !mods.has(m)).forEach((m) => r.notes.push({ rule: 'settings', text: `${set.name} "${option.name}" usually comes with the ${m} module, which this game leaves off.`, ids: [m] }));
  });
  (a.gameSettings || []).filter((x) => x.core && !(inst.settings || {})[x.id]).forEach((x) => r.notes.push({ rule: 'settings', text: `The game does not say its ${x.name.toLowerCase()} (settings.${x.id}).`, ids: [] }));
}

/** Check one game: its modules, rules and tailoring, on its target engine. */
export function checkInstance(arch, inst) {
  const { arch: a, problems, links } = applyInstance(arch, inst);
  const ix = new Map(a.strategies.map((s) => [s.id, s]));
  const ruleNeeds = {};
  (inst.strategies || []).forEach((id) => ((ix.get(id) || {}).needs || []).forEach((c) => { ruleNeeds[c] = `the ${ix.get(id).name} rule`; }));
  settingsOf(a, inst).forEach(({ set, option }) => ((option && option.needs) || []).forEach((c) => { if (!ruleNeeds[c]) ruleNeeds[c] = `the ${set.name.toLowerCase()} setting (${option.name})`; }));
  const r = check(a, inst.modules || [], { target: inst.engine, needs: inst.needs || [], ruleNeeds, fallbacks: inst.fallbacks || {} });
  r.errors.unshift(...problems);
  const avail = new Set(r.strategies);
  const dataIds = new Set(a.data.map((d) => d.id));
  Object.entries(inst.ruleSettings || {}).forEach(([sid, settings]) => {
    const stg = ix.get(sid);
    if (!stg) { r.errors.push({ rule: 'names', text: `Settings are given for a rule that does not exist: ${sid}.`, ids: [] }); return; }
    if (!(inst.strategies || []).includes(sid)) r.warnings.push({ rule: 'configurable', text: `Settings are given for ${stg.name}, which the game does not pick.`, ids: [sid] });
    (stg.params || []).forEach((p) => {
      const v = settings[p.id];
      if (v == null) { if (p.default === undefined) r.warnings.push({ rule: 'configurable', text: `${stg.name} has no setting for ${p.id}.`, ids: [sid] }); return; }
      if (p.kind === 'rules') [].concat(v).forEach((id) => {
        const x = ix.get(id);
        if (!x) r.errors.push({ rule: 'configurable', text: `${stg.name} combines a rule that does not exist: ${id}.`, ids: [sid] });
        else if (p.of && x.implements !== p.of) r.errors.push({ rule: 'configurable', text: `${stg.name} combines ${x.name}, which is not a ${p.of}.`, ids: [sid] });
        else if (!avail.has(id)) r.errors.push({ rule: 'configurable', text: `${stg.name} combines ${x.name}, but its module is not on.`, ids: [sid] });
      });
      if (p.kind === 'data') [].concat(v).forEach((id) => dataIds.has(id) || r.errors.push({ rule: 'configurable', text: `${stg.name} reads data that does not exist: ${id}.`, ids: [sid] }));
      if (p.kind === 'conditions') [].concat(v).forEach((cnd) => [].concat(cnd.reads || []).forEach((id) => dataIds.has(id) || r.errors.push({ rule: 'configurable', text: `A condition of ${stg.name} reads data that does not exist: ${id}.`, ids: [sid] })));
    });
  });
  (inst.strategies || []).forEach((sid) => { const stg = ix.get(sid); if (stg && (stg.params || []).some((p) => p.default === undefined) && !(inst.ruleSettings || {})[sid]) r.warnings.push({ rule: 'configurable', text: `${stg.name} takes settings (${stg.params.map((p) => p.id).join(', ')}) but the game gives none.`, ids: [sid] }); });
  const scopeIds = new Set(a.lifetimes.map((l) => l.id));
  Object.entries(inst.settleOrder || {}).forEach(([scope, list]) => {
    if (!scopeIds.has(scope)) r.errors.push({ rule: 'names', text: `The settle order names a scope that does not exist: ${scope}.`, ids: [] });
    list.forEach((id) => r.active.includes(id) || r.errors.push({ rule: 'names', text: `The ${scope} settle order names a system this game does not have: ${id}.`, ids: [] }));
  });
  (inst.extensions || []).filter((x) => x.kind === 'system' && x.layer === 'presentation' && !x.replaces).forEach((x) => {
    const twin = a.systems.find((s) => !s.extension && s.layer === 'presentation' && s.role === x.role && r.active.includes(s.id));
    if (twin) r.warnings.push({ rule: 'complete', text: `${x.name || x.id} runs beside the model's ${twin.name} with the same role. Use "replaces": "${twin.id}" if it takes its place.`, ids: [x.id] });
  });
  const picked = new Set();
  (inst.strategies || []).forEach((id) => {
    const st = ix.get(id);
    if (!st) r.errors.push({ rule: 'names', text: `The game picks a rule that does not exist: ${id}.`, ids: [] });
    else if (!avail.has(id)) r.errors.push({ rule: 'modules', text: `The game picks ${st.name}, but the module it belongs to is not on.`, ids: [id] });
    else picked.add(st.implements);
  });
  const activeSys = a.systems.filter((s) => r.active.includes(s.id));
  const contracts = new Set(activeSys.flatMap((s) => usesOf(s).filter((u) => !u.optional).map((u) => u.id)).filter((id) => a.interfaces.some((i) => i.id === id)));
  contracts.forEach((c) => {
    if (c === 'resettable' || c === 'serializable') return;
    if (!picked.has(c) && !activeSys.some((s) => (s.implements || []).includes(c))) {
      const i = a.interfaces.find((x) => x.id === c);
      r.warnings.push({ rule: 'complete', text: `The game does not pick a ${i.name.toLowerCase()}, so the first available one is used.`, ids: [c] });
    }
  });
  /* ---- v0.5: links, event order, fallbacks ---- */
  const onMods = new Set(r.modules);
  const emitsHere = (e) => activeSys.some((s) => s.id !== 'links' && (s.emits || []).includes(e));
  links.forEach((l) => {
    const label = l.id || `${l.on} -> ${l.send}`;
    if (!a.events.some((e) => e.id === l.on)) r.errors.push({ rule: 'names', text: `The link ${label} waits for an event that does not exist: ${l.on}.`, ids: [] });
    else if (!emitsHere(l.on)) r.warnings.push({ rule: 'linked', text: `The link ${label} waits for ${l.on}, but nothing in this game announces it, so it never fires.`, ids: [l.on] });
    if (!linkSends(l).length) r.errors.push({ rule: 'names', text: `The link ${label} sends nothing (no "send" or "sends").`, ids: [] });
    linkSends(l).forEach((x) => { if (!a.commands.some((c) => c.id === x.send)) r.errors.push({ rule: 'names', text: `The link ${label} sends a command that does not exist: ${x.send}.`, ids: [] }); });
    if (l.module && !onMods.has(l.module)) r.errors.push({ rule: 'modules', text: `The link ${label} belongs to the ${l.module} module, which is not on.`, ids: [] });
    [].concat(l.reads || []).forEach((d) => dataIds.has(d) || r.errors.push({ rule: 'names', text: `The link ${label} reads data that does not exist: ${d}.`, ids: [] }));
    r.errors.push(...linkProblems(a, l, label));
    if (typeof l.if === 'string' && l.if.trim()) r.notes.push({ rule: 'linked', text: `The link ${label} has a condition in plain words ("${l.if}"), which the checker cannot check. Write it as { "reads": [...], "test": "..." }.`, ids: [] });
  });
  // v1.3: two links with one id, and a game link that repeats a reaction its systems already run (both run).
  const idCount = new Map();
  links.forEach((l) => { if (l.id) idCount.set(l.id, (idCount.get(l.id) || 0) + 1); });
  idCount.forEach((n, id) => { if (n > 1) r.warnings.push({ rule: 'linked', text: `${n} links have the id ${id}; give each its own id (both run).`, ids: [] }); });
  const ownReactions = reactionsOf(a, inst);
  links.forEach((l) => {
    const sends = linkSends(l).map((x) => x.send);
    const twin = ownReactions.find((x) => x.on === l.on && linkSends(x).some((y) => sends.includes(y.send)) && x.id !== l.id);
    if (twin && !l.repeats) r.warnings.push({ rule: 'linked', text: `The link ${l.id || l.on} sends ${sends.join(', ')} on ${l.on}, as the reaction ${twin.id} already does, so it is sent twice. Turn the reaction off (reactionsOff) or mark the link "repeats": true if both are meant.`, ids: [twin.system] });
  });
  const byEvent = new Map();
  links.forEach((l) => byEvent.set(l.on, [...(byEvent.get(l.on) || []), l]));
  byEvent.forEach((ls, e) => { if (ls.length > 1 && ls.some((l) => l.order == null) && new Set(ls.map((l) => linkSends(l).map((x) => x.send).join('+'))).size > 1) r.notes.push({ rule: 'linked', text: `${ls.length} links wait for ${e} and not all have an order, so they run in file order.`, ids: [e] }); });
  const heard = expand(a).systems.filter((s) => r.active.includes(s.id)); // with tags written out
  Object.entries(inst.eventOrder || {}).forEach(([e, list]) => {
    if (!a.events.some((x) => x.id === e)) { r.errors.push({ rule: 'names', text: `The event order names an event that does not exist: ${e}.`, ids: [] }); return; }
    list.forEach((id) => {
      const s = heard.find((x) => x.id === id);
      if (!s) r.errors.push({ rule: 'names', text: `The ${e} event order names a system this game does not have: ${id}.`, ids: [] });
      else if (!(s.listens || []).includes(e)) r.errors.push({ rule: 'linked', text: `The ${e} event order names ${s.name}, which does not react to ${e}.`, ids: [id, e] });
    });
  });
  Object.entries(inst.fallbacks || {}).forEach(([c, fb]) => {
    if (typeof fb === 'string') r.warnings.push({ rule: 'ports', text: `The fallback for ${c} does not say what it turns off. Write it as { "to": ..., "disables": [...] }.`, ids: [c] });
    else ((fb && fb.disables) || []).forEach((id) => (a.commands.some((x) => x.id === id) || a.systems.some((x) => x.id === id)) || r.errors.push({ rule: 'names', text: `The fallback for ${c} turns off something that does not exist: ${id}.`, ids: [] }));
  });
  /* v1.2: the game's settings (view, platform, session, save...) name settings and options the model has. */
  settingsProblems(a, inst, r);
  /* v0.8: the picked rules' links, and win conditions written as expressions. */
  const rLinks = ruleLinks(a, inst);
  rLinks.forEach((l) => {
    const label = `of the rule ${(ix.get(l.rule) || {}).name || l.rule}`;
    if (!a.events.some((e) => e.id === l.on)) r.errors.push({ rule: 'names', text: `The link ${label} waits for an event that does not exist: ${l.on}.`, ids: [l.rule] });
    r.errors.push(...linkProblems(a, l, label));
  });
  const ds = dataScope(a);
  winConditionsOf(inst).forEach((c) => {
    if (!c.when) { r.errors.push({ rule: 'configurable', text: `A condition of ${c.rule} for ${c.side} has no "when".`, ids: [c.rule] }); return; }
    exprProblems(c.when, { ...ds, event: null }, `the ${c.side} condition`).forEach((t) => r.errors.push({ rule: 'configurable', text: `${(ix.get(c.rule) || {}).name || c.rule} ${t}`, ids: [c.rule] }));
    if (c.result && !['win', 'lose'].includes(c.result)) r.errors.push({ rule: 'configurable', text: `A condition of ${c.rule} has a result that is not win or lose: ${c.result}.`, ids: [c.rule] });
  });
  /* v1.0: triggers written in content (in scenario state) are checked like links, once each. */
  const seenTriggers = new Set();
  const sysSends = new Map(expand(a).systems.map((x) => [x.id, new Set(sendsOf(x).map((c) => c.id))]));
  (inst.scenarios || []).forEach((sc) => contentTriggersIn(a, inst, sc.state || {}).forEach(({ link, table, system }) => {
    const label = `${link.id} (in content, run by ${system.name})`;
    const sig = `${label}|${JSON.stringify(link)}`;
    if (seenTriggers.has(sig)) return;
    seenTriggers.add(sig);
    const bad = (text) => r.errors.push({ rule: 'triggers', text, ids: [system.id] });
    if (!link.on) bad(`The trigger ${label} does not say which event it waits for.`);
    else if (!a.events.some((e) => e.id === link.on)) bad(`The trigger ${label} waits for an event that does not exist: ${link.on}.`);
    if (!linkSends(link).length) bad(`The trigger ${label} sends nothing.`);
    linkSends(link).forEach((x) => {
      if (!a.commands.some((c) => c.id === x.send)) bad(`The trigger ${label} sends a command that does not exist: ${x.send}.`);
      else if (!(sysSends.get(system.id) || new Set()).has(x.send)) bad(`The trigger ${label} sends ${x.send}, which ${system.name} may not send.`);
    });
    if (table.noteNoMatch && !link.match && [].concat(table.noteNoMatch).includes(link.on)) r.notes.push({ rule: 'triggers', text: `The trigger ${label} waits for ${link.on} with no match, so it fires for everything its holder does. Add "match" if it is for one ability.`, ids: [system.id] });
    const holderData = table.heldIn ? a.data.find((x) => x.id === table.heldIn) : null;
    const row = holderData ? (table.list ? null : fieldsOf(holderData.fields)) : null;
    linkProblems(a, link, label, { vars: ['holder', 'def'], row: row || undefined, hasRow: true }).forEach((p) => bad(p.text));
  }));
  /* v1.0: scenario steps that send a command name a real command and its fields. */
  (inst.scenarios || []).forEach((sc, i) => (sc.events || []).filter((g) => g.send).forEach((g) => {
    const c = a.commands.find((x) => x.id === g.send);
    const name = sc.name || `scenario ${i + 1}`;
    if (!c) return; // the dry run reports it
    const cf = fieldsOf(c.payload);
    Object.keys(g.fields || {}).forEach((k) => cf.has(k) || r.errors.push({ rule: 'dry-run', text: `${name}: a step sends ${g.send} with ${k}, which ${g.send} does not carry.`, ids: [] }));
  }));
  /* v0.7, v0.8: scenarios, played through the frame. */
  r.scenarios = (inst.scenarios || []).map((sc, i) => {
    const name = sc.name || `scenario ${i + 1}`;
    const res = dryRun(arch, inst, sc);
    const misses = [...matchExpected(res.sent, sc), ...matchOutcome(res, sc)];
    res.problems.forEach((t) => r.errors.push({ rule: 'dry-run', text: `${name}: ${t}`, ids: [] }));
    misses.forEach((t) => r.errors.push({ rule: 'dry-run', text: `${name}: ${t}.`, ids: [] }));
    // v1.3: a step the scenario sends that is refused does nothing; say so unless the scenario expects the refusal.
    const wantRefused = new Set((sc.expect || []).filter((x) => x.refused).map((x) => x.send));
    res.sent.filter((x) => x.link === 'scenario' && x.refused && !wantRefused.has(x.send)).forEach((x) => r.warnings.push({ rule: 'dry-run', text: `${name}: the step ${x.send} ${JSON.stringify(x.fields)} is refused, so it does nothing. If that is the point, expect it: { "send": "${x.send}", "refused": true }.`, ids: [] }));
    return { name, sent: res.sent, events: res.events.map((x) => x.id), opaque: res.opaque, chain: sc.chain !== false, passed: !res.problems.length && !misses.length };
  });
  r.links = links;
  r.ruleLinks = rLinks;
  r.reactions = reactionsOf(a, inst);
  // v1.0: an event a link, reaction or rule waits for is reacted to, so "nothing reacts" notes leave it out.
  const waitedFor = new Set([...links, ...rLinks, ...r.reactions].map((l) => l.on));
  r.notes = r.notes.filter((n) => !(n.rule === 'messages' && /^In this game nothing reacts to /.test(n.text) && n.ids.some((id) => waitedFor.has(id))));

  const modelSystems = arch.systems.filter((s) => s.layer !== 'presentation');
  const usedModel = r.active.filter((id) => modelSystems.some((s) => s.id === id));
  const ext = (inst.extensions || []);
  return {
    ...r,
    usedSystems: usedModel.length,
    totalSystems: modelSystems.length,
    usedPercent: Math.round((usedModel.length / modelSystems.length) * 100),
    usedModules: r.modules.length,
    totalModules: arch.modules.length,
    extensionCount: ext.length,
    extensionSystems: ext.filter((x) => x.kind === 'system').length
  };
}
