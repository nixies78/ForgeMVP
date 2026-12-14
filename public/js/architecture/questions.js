/**
 * The guide's game-design questions, v2 (public/data/architecture/questions.json): from a beginner's answers to the
 * architecture model's settings, modules and strategies, the spec settings the fit tests found missing, the genre
 * pack, its starting tuning, and the design document and tech spec sections each answer fills.
 *
 * Answers are a plain object keyed by question id: a string, or an array for a multi-choice question. Pack questions
 * are keyed `<packId>.<questionId>` and feel questions `feel.<packId>.<questionId>`; the chosen pack is `pack`.
 * A visible question with no answer takes its default, so a beginner can skip anything.
 *
 * No DOM, no imports: runs in the browser and in node.
 */

const STAGE_ORDER = ['core', 'shape', 'pack', 'systems', 'feel'];

/** The answers to a question as a list (empty when none). */
function listOf(value) {
  if (value === undefined || value === null || value === '') return [];
  return Array.isArray(value) ? value : [value];
}

/** Does a condition hold for the answers given so far and the modules and strategies picked so far? */
export function holds(cond, ctx) {
  if (!cond) return true;
  if (cond.all) return cond.all.every((c) => holds(c, ctx));
  if (cond.any) return cond.any.some((c) => holds(c, ctx));
  if (cond.not) return !holds(cond.not, ctx);
  if (cond.module) return ctx.modules.has(cond.module);
  if (cond.notModule) return !ctx.modules.has(cond.notModule);
  if (cond.spec) return listOf(cond.in).some((v) => ((ctx.spec || {})[cond.spec] || new Set()).has(v));
  if (cond.notStrategy) return !listOf(cond.notStrategy).some((s) => ctx.strategies.has(s));
  if (cond.q) {
    const got = ctx.effective[cond.q];
    /* A question not asked has no answer: "not in" holds, everything else does not. */
    if (got === undefined) return Boolean(cond.notIn);
    const list = listOf(got);
    if (cond.in) return list.some((a) => cond.in.includes(a));
    if (cond.notIn) return list.length > 0 && !list.some((a) => cond.notIn.includes(a));
    if (cond.only) return list.length > 0 && list.every((a) => cond.only.includes(a));
    if (cond.notOnly) return list.some((a) => !cond.notOnly.includes(a));
    if (cond.count) return list.length >= cond.count;
    return list.length > 0;
  }
  throw new Error(`questions: unknown condition ${JSON.stringify(cond)}`);
}

/** Every question in asking order, with its full key: core and shape, the chosen pack's own, the systems, the pack's feel. */
export function allQuestions(qdata, packId) {
  const out = [];
  const pack = (qdata.packs || []).find((p) => p.id === packId) || null;
  for (const stage of STAGE_ORDER) {
    if (stage === 'pack') {
      if (pack) for (const q of pack.questions || []) out.push({ ...q, key: `${pack.id}.${q.id}`, stage: 'pack', pack: pack.id });
      continue;
    }
    if (stage === 'feel') {
      if (pack) for (const q of pack.feel || []) out.push({ ...q, key: `feel.${pack.id}.${q.id}`, stage: 'feel', pack: pack.id });
      continue;
    }
    for (const q of qdata.questions) if (q.stage === stage) out.push({ ...q, key: q.id });
  }
  return out;
}

/** The genre packs, best first, scored by how many of their signals the answers so far match. */
export function rankPacks(qdata, answers) {
  const scored = (qdata.packs || []).map((p) => {
    let score = 0;
    for (const s of p.signals || []) if (listOf(answers[s.q]).includes(s.a)) score += s.w || 1;
    return { id: p.id, name: p.name, score };
  });
  return scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

function addPicks(picks, acc, source) {
  if (!picks) return;
  for (const m of picks.modules || []) acc.modules.add(m);
  for (const s of picks.strategies || []) acc.strategies.add(s);
  for (const [k, v] of Object.entries(picks.settings || {})) (acc.settings[k] ||= new Set()).add(v);
  for (const [k, v] of Object.entries(picks.spec || {})) (acc.spec[k] ||= new Set()).add(v);
  for (const [k, v] of Object.entries(picks.tuning || {})) acc.tuning[k] = v;
  if (source) acc.trace.push(source);
}

/** Add each module's required modules (core.json modules[].requires), until nothing changes. */
export function withRequires(core, modules) {
  const byId = new Map((core.modules || []).map((m) => [m.id, m]));
  const out = new Set(modules);
  let grew = true;
  while (grew) {
    grew = false;
    for (const id of [...out]) for (const r of (byId.get(id) || {}).requires || []) if (!out.has(r)) { out.add(r); grew = true; }
  }
  return out;
}

const flat = (obj) => Object.fromEntries(Object.entries(obj).map(([k, set]) => { const v = [...set]; return [k, v.length === 1 ? v[0] : v]; }));

/**
 * Work out a design from answers. Returns the questions asked (in order), the effective answers (defaults filled in),
 * the model picks (settings, modules with their requirements, strategies), the spec settings, the ranked packs and the
 * chosen one, its tuning defaults and known gaps, and each design-document and spec section with the answers that fill it.
 */
export function resolve(qdata, core, answers = {}, options = {}) {
  /* options.defaults === false: a question without an answer picks nothing (the fit test answers one question at a time). */
  const useDefaults = options.defaults !== false;
  const packId = answers.pack || null;
  const acc = { modules: new Set(), strategies: new Set(), settings: {}, spec: {}, tuning: {}, trace: [] };
  const effective = {};
  const asked = [];
  const ctx = { effective, modules: acc.modules, strategies: acc.strategies, spec: acc.spec };
  const pack = (qdata.packs || []).find((p) => p.id === packId) || null;
  let packAdded = false;

  for (const q of allQuestions(qdata, packId)) {
    if (pack && !packAdded && STAGE_ORDER.indexOf(q.stage) >= STAGE_ORDER.indexOf('pack')) {
      addPicks({ modules: pack.modules, strategies: pack.strategies, settings: pack.settings }, acc, { q: 'pack', a: pack.id });
      packAdded = true;
    }
    if (!holds(q.askIf, ctx)) continue;
    let chosen = listOf(answers[q.key]);
    const known = new Set(q.answers.map((a) => a.id));
    const unknown = chosen.filter((a) => !known.has(a));
    if (unknown.length) throw new Error(`questions: "${q.key}" has no answer ${unknown.join(', ')}`);
    const defaulted = chosen.length === 0;
    if (defaulted && !useDefaults) {
      asked.push({ key: q.key, stage: q.stage, prompt: q.prompt, chosen: [], defaulted, feeds: q.feeds || [] });
      continue;
    }
    if (defaulted) chosen = q.default ? [q.default] : q.answers.length ? [q.answers[Math.floor((q.answers.length - 1) / 2)].id] : [];
    if (!q.multi && chosen.length > 1) chosen = chosen.slice(0, 1);
    if (q.max && chosen.length > q.max) chosen = chosen.slice(0, q.max);
    effective[q.key] = q.multi ? chosen : chosen[0];
    asked.push({ key: q.key, stage: q.stage, prompt: q.prompt, chosen, defaulted, feeds: q.feeds || [] });
    for (const id of chosen) {
      const ans = q.answers.find((a) => a.id === id);
      addPicks({ ...(ans.picks || {}), tuning: ans.tuning }, acc, { q: q.key, a: id });
    }
  }
  if (pack && !packAdded) addPicks({ modules: pack.modules, strategies: pack.strategies, settings: pack.settings }, acc, { q: 'pack', a: pack.id });

  const why = [];
  for (const rule of qdata.derive || []) {
    if (holds(rule.if, ctx)) { addPicks(rule.picks, acc, { derive: rule.why }); why.push(rule.why); }
  }

  const modules = withRequires(core, acc.modules);
  const sections = {};
  for (const s of qdata.sections || []) sections[s.id] = { name: s.name, doc: s.doc, answers: [] };
  for (const a of asked) {
    const q = allQuestions(qdata, packId).find((x) => x.key === a.key);
    const labels = a.chosen.map((id) => q.answers.find((x) => x.id === id).label);
    const feeds = a.feeds.length ? a.feeds : a.stage === 'feel' ? ['tuning'] : ['loop', 'systems'];
    for (const f of feeds) if (sections[f]) sections[f].answers.push({ key: a.key, prompt: a.prompt, answer: labels, defaulted: a.defaulted });
  }
  sections.systems.modules = [...modules].sort();
  sections.tuning.defaults = { ...acc.tuning };

  return {
    asked,
    effective,
    settings: flat(acc.settings),
    spec: flat(acc.spec),
    modules: [...modules].sort(),
    strategies: [...acc.strategies].sort(),
    packs: rankPacks(qdata, effective),
    pack: pack ? pack.id : null,
    tuning: acc.tuning,
    knownGaps: pack ? pack.knownGaps || [] : [],
    derived: why,
    sections,
    trace: acc.trace
  };
}

/** The next question to ask: the first visible one without an answer (null when the list is finished). */
export function nextQuestion(qdata, core, answers = {}) {
  const r = resolve(qdata, core, answers);
  const open = r.asked.find((a) => a.defaulted);
  if (!open) return null;
  return allQuestions(qdata, answers.pack).find((q) => q.key === open.key) || null;
}

/** Problems with the question data against the model: unknown modules, strategies, settings or conditions. Empty when sound. */
export function questionProblems(qdata, core) {
  const problems = [];
  const modules = new Set(core.modules.map((m) => m.id));
  const strategies = new Set(core.strategies.map((s) => s.id));
  const settings = new Map((core.gameSettings || []).map((s) => [s.id, new Set(s.options.map((o) => o.id))]));
  const spec = new Map((qdata.specSettings || []).map((s) => [s.id, new Set(s.options)]));
  const sections = new Set((qdata.sections || []).map((s) => s.id));
  const keys = new Set();
  const allQ = [...qdata.questions];
  for (const p of qdata.packs || []) for (const q of [...(p.questions || []), ...(p.feel || [])]) allQ.push({ ...q, id: `${p.id}.${q.id}` });

  const checkPicks = (where, picks) => {
    if (!picks) return;
    for (const m of picks.modules || []) if (!modules.has(m)) problems.push(`${where}: unknown module ${m}`);
    for (const s of picks.strategies || []) if (!strategies.has(s)) problems.push(`${where}: unknown strategy ${s}`);
    for (const [k, v] of Object.entries(picks.settings || {})) {
      if (!settings.has(k)) problems.push(`${where}: unknown setting ${k}`);
      else if (!settings.get(k).has(v)) problems.push(`${where}: setting ${k} has no option ${v}`);
    }
    for (const [k, v] of Object.entries(picks.spec || {})) {
      if (!spec.has(k)) problems.push(`${where}: unknown spec setting ${k}`);
      else if (!spec.get(k).has(v)) problems.push(`${where}: spec setting ${k} has no option ${v}`);
    }
  };
  const qIds = new Set(qdata.questions.map((q) => q.id));
  const checkCond = (where, c) => {
    if (!c) return;
    for (const k of ['all', 'any']) if (c[k]) c[k].forEach((x) => checkCond(where, x));
    if (c.not) checkCond(where, c.not);
    if (c.q && !qIds.has(c.q)) problems.push(`${where}: condition names unknown question ${c.q}`);
    if (c.q) {
      const q = qdata.questions.find((x) => x.id === c.q);
      const ids = new Set(q ? q.answers.map((a) => a.id) : []);
      for (const k of ['in', 'notIn', 'only', 'notOnly']) for (const a of c[k] || []) if (q && !ids.has(a)) problems.push(`${where}: ${c.q} has no answer ${a}`);
    }
    if (c.spec && !spec.has(c.spec)) problems.push(`${where}: condition names unknown spec setting ${c.spec}`);
    if (c.module && !modules.has(c.module)) problems.push(`${where}: condition names unknown module ${c.module}`);
    if (c.notModule && !modules.has(c.notModule)) problems.push(`${where}: condition names unknown module ${c.notModule}`);
  };

  for (const q of allQ) {
    if (keys.has(q.id)) problems.push(`duplicate question ${q.id}`);
    keys.add(q.id);
    const ids = new Set();
    for (const a of q.answers || []) {
      if (ids.has(a.id)) problems.push(`${q.id}: duplicate answer ${a.id}`);
      ids.add(a.id);
      checkPicks(`${q.id}.${a.id}`, a.picks);
    }
    if (q.default && !ids.has(q.default)) problems.push(`${q.id}: default ${q.default} is not an answer`);
    for (const f of q.feeds || []) if (!sections.has(f)) problems.push(`${q.id}: feeds unknown section ${f}`);
    checkCond(q.id, q.askIf);
  }
  for (const r of qdata.derive || []) { checkCond(`derive "${r.why}"`, r.if); checkPicks(`derive "${r.why}"`, r.picks); }
  for (const p of qdata.packs || []) {
    checkPicks(`pack ${p.id}`, { modules: p.modules, strategies: p.strategies, settings: p.settings });
    for (const s of p.signals || []) {
      const q = qdata.questions.find((x) => x.id === s.q);
      if (!q) problems.push(`pack ${p.id}: signal names unknown question ${s.q}`);
      else if (!q.answers.some((a) => a.id === s.a)) problems.push(`pack ${p.id}: signal ${s.q} has no answer ${s.a}`);
    }
  }
  return problems;
}
