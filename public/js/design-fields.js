/**
 * design-fields.js - the one list of fields the chat, its "Your game so far" panel and the guide all fill (2026-12-07).
 *
 * Pure: no DOM, no fetch. Each field says which group it belongs to, what it is called, how its value reads in words, and
 * whether it counts towards "enough to generate". The record is the same one the guide keeps (design-record.js), so the panel
 * and the screens can be mixed freely.
 *
 * A field is "confirmed" when the creator said it or corrected it (record.sure[field], or the guide's record.confirmed[field]);
 * anything else the AI filled in is a "guess".
 */

import { VALUE_LABELS, isRealBrand, offeredIds, camerasFor, controlsFor, winsFor, typeQuestions } from './design-record.js';
import { lookLabel, lookList, hudList, familiesFor, stylesIn, familyOfStyle } from './design-looks.js';
import { RouteData } from './route/apply.js';
import { emptyBusiness, fixMoney } from './business/engine.js';

export const GROUPS = [
  { id: 'plays', title: 'How it plays' },
  { id: 'looks', title: 'How it looks' },
  { id: 'build', title: 'Who is building it' },
  { id: 'business', title: 'Business case' }
];

/** kind: how the editor asks for it. `core` fields are what "enough to generate" needs. */
export const FIELDS = [
  { id: 'desc', group: 'plays', label: 'In your words', kind: 'text', core: true },
  { id: 'gameTypeKey', group: 'plays', label: 'Game type', kind: 'choice', core: true },
  { id: 'players', group: 'plays', label: 'Who plays', kind: 'choice', core: true },
  { id: 'playerCount', group: 'plays', label: 'How many players', kind: 'choice' },
  { id: 'session', group: 'plays', label: 'Session length', kind: 'choice', core: true },
  { id: 'win', group: 'plays', label: 'How it is won', kind: 'choice' },
  { id: 'camera', group: 'plays', label: 'Camera', kind: 'choice' },
  { id: 'controls', group: 'plays', label: 'Controls', kind: 'choice' },
  { id: 'progress', group: 'plays', label: 'Progression', kind: 'multi' },
  /* The game type's own questions: a core field only when the type has questions (see panelModel). */
  { id: 'answers', group: 'plays', label: 'Game type choices', kind: 'answers' },
  { id: 'ageBand', group: 'plays', label: 'Age rating', kind: 'choice', core: true },
  { id: 'setting', group: 'looks', label: 'Setting or brand', kind: 'choice', core: true },
  { id: 'tone', group: 'looks', label: 'Tone', kind: 'choice', core: true },
  { id: 'artStyle', group: 'looks', label: 'Art style', kind: 'choice' },
  { id: 'palette', group: 'looks', label: 'Colours', kind: 'choice' },
  { id: 'menus', group: 'looks', label: 'Interface style', kind: 'choice' },
  { id: 'minimap', group: 'looks', label: 'Minimap', kind: 'choice' },
  { id: 'characters', group: 'looks', label: 'Characters and outfits', kind: 'choice' },
  { id: 'hudContents', group: 'looks', label: 'On-screen pieces', kind: 'multi' },
  { id: 'scare', group: 'looks', label: 'Scariness', kind: 'choice' },
  { id: 'violence', group: 'looks', label: 'Violence', kind: 'choice' },
  { id: 'flashing', group: 'looks', label: 'Flashing lights', kind: 'choice' },
  { id: 'experienceLevel', group: 'build', label: 'Your UEFN experience', kind: 'choice' },
  { id: 'team', group: 'build', label: 'Who is building it', kind: 'choice' },
  { id: 'timeAvailable', group: 'build', label: 'Time available', kind: 'choice' },
  { id: 'logicBy', group: 'build', label: 'Game logic', kind: 'choice' },
  { id: 'assetsBy', group: 'build', label: 'Assets', kind: 'choice' },
  { id: 'name', group: 'business', label: 'Name', kind: 'text' },
  { id: 'audience', group: 'business', label: 'Audience', kind: 'business' },
  { id: 'pitch', group: 'business', label: 'Pitch', kind: 'business' },
  { id: 'usp', group: 'business', label: 'What is different', kind: 'business' },
  { id: 'similar', group: 'business', label: 'Similar games', kind: 'business' },
  { id: 'money', group: 'business', label: 'Making money', kind: 'business' },
  { id: 'risks', group: 'business', label: 'Risks', kind: 'business' }
];

export const FIELD_IDS = FIELDS.map((f) => f.id);

/** The record field a business field lives in (business.audience etc.), or null for a top-level field. */
export const isBusinessField = (id) => (FIELDS.find((f) => f.id === id) || {}).kind === 'business';

const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** The raw value of a field in a record ('' when not set). Business fields come out as arrays or strings. */
export function rawValue(record, id) {
  if (id === 'setting') return isRealBrand(record.brandKey) ? record.brandKey : record.setting || '';
  if (id === 'name') return record.name || '';
  if (id === 'answers') return Array.isArray(record.answers) && record.answers.length ? record.answers.map((a) => `${a.qId}=${a.optionValue}`) : '';
  if (isBusinessField(id)) {
    const b = record.business;
    if (!b) return '';
    const v = b[id];
    return Array.isArray(v) ? (v.length ? v : '') : v || '';
  }
  return record[id] || '';
}

/** A field's value in words for the panel. '' when it is not set. */
export function valueText(record, id, { lib, dataset } = {}) {
  const v = rawValue(record, id);
  if (!v || (Array.isArray(v) && !v.length)) return '';
  const label = (field) => (VALUE_LABELS[field] && VALUE_LABELS[field][v]) || v;
  switch (id) {
    case 'desc': return clip(String(v), 160);
    case 'name': return String(v);
    case 'gameTypeKey': return (lib && lib.gameType && lib.gameType[v] && lib.gameType[v].label) || (dataset && dataset.gameTypes && dataset.gameTypes[v] && dataset.gameTypes[v].label) || v;
    case 'setting': {
      if (isRealBrand(record.brandKey)) {
        const b = dataset && (dataset.brands || []).find((x) => x.id === record.brandKey);
        return `In the world of ${(b && b.label) || record.brandKey}`;
      }
      return (lib && lib.setting && lib.setting[v] && lib.setting[v].label) || v;
    }
    case 'tone': return (lib && lib.tone && lib.tone[v] && lib.tone[v].label) || v;
    case 'artStyle': case 'characters': case 'palette': case 'menus': case 'minimap': return lib ? lookLabel(lib, id, v) : v;
    case 'hudContents': return lib ? hudList(v).map((x) => lookLabel(lib, 'hudContents', x)).join(', ') : v;
    case 'progress': return String(v).split(',').map((x) => VALUE_LABELS.progress[x.trim()] || x).join(', ');
    case 'audience': return v.map((x) => ((lib && lib.business && lib.business.audiences.find((a) => a.id === x)) || {}).label || x).join(', ');
    case 'similar': case 'risks': return v.join('; ');
    case 'money': return v.map((x) => ((lib && lib.business && lib.business.money.find((m) => m.id === x)) || {}).label || x).join(', ');
    case 'pitch': case 'usp': return String(v);
    default: return label(id);
  }
}

/** 'sure' (the creator said or fixed it), 'guess' (the AI or a default filled it) or 'empty'. */
export function fieldState(record, id) {
  if (!rawValue(record, id).length) return 'empty';
  const key = id === 'setting' ? ['setting', 'brandKey'] : [id];
  const sure = record.sure || {};
  const conf = record.confirmed || {};
  if (key.some((k) => sure[k] === true || conf[k] === true)) return 'sure';
  if (isBusinessField(id) && record.business && record.business.src && record.business.src[id === 'pitch' ? 'pitch' : id] === 'you') return 'sure';
  return 'guess';
}

/** The grouped, reduced view of the record for the panel. */
export function panelModel(record, ctx = {}) {
  /* The game type's own questions count as one core field: the guide cannot make a document until they are answered. */
  const qs = ctx.dataset && record.gameTypeKey && ctx.dataset.gameTypes[record.gameTypeKey] ? typeQuestions(ctx.dataset, record) : [];
  const answered = qs.filter((q) => (record.answers || []).some((a) => a.qId === q.id)).length;
  const answersCore = qs.length > 0;
  const groups = GROUPS.map((g) => ({
    ...g,
    fields: FIELDS.filter((f) => f.group === g.id).map((f) => {
      if (f.id === 'answers') {
        const text = qs.length ? `${answered} of ${qs.length} answered` : '';
        const state = !answered ? 'empty' : answered < qs.length ? 'guess' : (record.sure || {}).answers ? 'sure' : 'guess';
        return { id: f.id, label: f.label, kind: f.kind, core: answersCore, text, state, hidden: !qs.length };
      }
      const text = valueText(record, f.id, ctx);
      return { id: f.id, label: f.label, kind: f.kind, core: Boolean(f.core), text, state: text ? fieldState(record, f.id) : 'empty' };
    })
  }));
  const core = FIELDS.filter((f) => f.core);
  const filled = core.filter((f) => rawValue(record, f.id).length).length;
  const all = FIELDS.length;
  const done = FIELDS.filter((f) => rawValue(record, f.id).length).length;
  /* A brand game does not need a setting; the `core` setting field is met by the brand. */
  const missingCore = core.filter((f) => !rawValue(record, f.id).length).map((f) => f.label);
  if (answersCore && answered < qs.length) missingCore.push('Game type choices');
  const coreTotal = core.length + (answersCore ? 1 : 0);
  return { groups, enough: missingCore.length === 0, missingCore, coreFilled: coreTotal - missingCore.length, coreTotal, filled: done, total: all };
}

/** Fields whose value differs between two records, for "what just changed" highlights. */
export function changedFields(before, after) {
  const out = [];
  for (const id of FIELD_IDS) {
    const a = JSON.stringify(rawValue(before || {}, id));
    const b = JSON.stringify(rawValue(after || {}, id));
    if (a !== b) out.push(id);
  }
  return out;
}

/** The fields still worth asking about, most useful first: core gaps, then the rest of how it plays/looks. Business is last. */
export function askOrder(record) {
  const rank = (f) => (f.core ? 0 : f.group === 'plays' ? 1 : f.group === 'looks' ? 2 : 3);
  return FIELDS.filter((f) => fieldState(record, f.id) !== 'sure').sort((a, b) => rank(a) - rank(b)).map((f) => f.id);
}

/* ------------------------------------------------------------------------------------------------ */
/* Editing a field by hand (the panel's click-to-correct)                                            */
/* ------------------------------------------------------------------------------------------------ */

/** The game types the chat and the panel may set: the reviewed ones plus every type the guide's route can reach. */
export function chatGameTypeIds(dataset, offered) {
  const ids = new Set(offered.gameTypes);
  for (const list of Object.values(RouteData.TYPES)) for (const t of list) for (const id of t.maps || []) if (dataset.gameTypes[id]) ids.add(id);
  return ids;
}

const vocabOptions = (field, lib) => {
  const vocab = (lib && lib.recipes && lib.recipes.vocab && lib.recipes.vocab[field]) || null;
  return Object.entries(VALUE_LABELS[field] || {}).filter(([id]) => !vocab || vocab.includes(id)).map(([id, label]) => ({ id, label }));
};

/** What a field can be set to, for the editor: [{ id, label }], or null for a free-text field. */
export function optionsFor(record, id, { lib, dataset, devMode = false } = {}) {
  if (!lib || !dataset) return null;
  const offered = offeredIds(lib, { devMode, dataset });
  const key = record.gameTypeKey;
  switch (id) {
    case 'gameTypeKey': return [...chatGameTypeIds(dataset, offered)].map((x) => ({ id: x, label: lib.gameType[x] ? lib.gameType[x].label : x }));
    case 'setting': return [
      ...[...offered.settingChoices].filter((x) => x !== 'your-own').map((x) => ({ id: `setting:${x}`, label: lib.setting[x].label })),
      ...[...offered.brands].map((x) => ({ id: `brand:${x}`, label: `A world: ${((dataset.brands || []).find((b) => b.id === x) || {}).label || x}` }))
    ];
    case 'tone': return [...offered.toneChoices].map((x) => ({ id: x, label: lib.tone[x].label }));
    case 'players': case 'playerCount': case 'session': return vocabOptions(id, lib);
    case 'ageBand': case 'scare': case 'violence': case 'flashing': case 'progress': case 'experienceLevel': case 'team': case 'timeAvailable': case 'logicBy': case 'assetsBy': return vocabOptions(id, lib);
    case 'palette': case 'menus': case 'minimap': return lookList(lib, id).filter((e) => e.id !== 'own').map((e) => ({ id: e.id, label: e.label }));
    case 'win': return key ? winsFor(lib, key, record).map((x) => ({ id: x, label: VALUE_LABELS.win[x] })) : vocabOptions('win', lib);
    case 'camera': return camerasFor(lib, key).map((x) => ({ id: x, label: VALUE_LABELS.camera[x] }));
    case 'controls': return controlsFor(record.camera, lib, key).map((x) => ({ id: x, label: VALUE_LABELS.controls[x] }));
    case 'artStyle': return familiesFor(lib, record.camera).flatMap((f) => stylesIn(lib, f, record.camera)).map((x) => ({ id: x, label: lookLabel(lib, 'artStyle', x) }));
    case 'characters': return lookList(lib, 'characters').map((e) => ({ id: e.id, label: e.label }));
    case 'hudContents': return lookList(lib, 'hudContents').map((e) => ({ id: e.id, label: e.label }));
    case 'audience': return lib.business ? lib.business.audiences.map((a) => ({ id: a.id, label: a.label })) : null;
    case 'money': return lib.business ? lib.business.money.filter((m) => m.id !== 'custom_outfits').map((m) => ({ id: m.id, label: m.label })) : null;
    default: return null;
  }
}

/** The current value of a field as the editor shows it: an id, an array of ids, or text. */
export function editValue(record, id) {
  if (id === 'setting') return isRealBrand(record.brandKey) ? `brand:${record.brandKey}` : record.setting ? `setting:${record.setting}` : '';
  const v = rawValue(record, id);
  if (id === 'progress' || id === 'hudContents') return String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (id === 'similar' || id === 'risks') return (Array.isArray(v) ? v : []).join('\n');
  return v;
}

/**
 * Apply a creator's correction and mark it confirmed. Returns a new record. Only values from optionsFor (or free text) are
 * accepted; a field that no longer suits the game type (camera, controls, how it is won) is cleared.
 */
export function applyEdit(record, id, value, ctx = {}) {
  const { lib } = ctx;
  const r = { ...record, sure: { ...(record.sure || {}) }, confirmed: { ...(record.confirmed || {}) }, answers: [...(record.answers || [])] };
  const mark = (...keys) => { for (const k of keys) r.sure[k] = true; };
  const unmark = (...keys) => { for (const k of keys) delete r.sure[k]; };
  const text = (v, n) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const allowed = (field) => { const o = optionsFor(r, field, ctx); return o ? o.map((x) => x.id) : null; };
  if (isBusinessField(id)) {
    const old = r.business || emptyBusiness();
    const b = { ...old, src: { ...(old.src || {}) }, accepted: { ...(old.accepted || {}) } };
    const lines = (v, n, len) => String(v || '').split(/\n|;/).map((x) => text(x, len)).filter(Boolean).slice(0, n);
    if (id === 'audience') { const ok = allowed('audience') || []; b.audience = [].concat(value).filter((x) => ok.includes(x)).slice(0, 3); }
    else if (id === 'money') { const ok = allowed('money') || []; b.money = [].concat(value).filter((x) => ok.includes(x)); if (lib) b.money = fixMoney(b.money, lib, r.outfit === 'custom-everyone'); }
    else if (id === 'similar') b.similar = lines(value, 4, 40);
    else if (id === 'risks') b.risks = lines(value, 3, 240);
    else b[id] = text(value, id === 'pitch' ? 240 : 200);
    b.src[id] = 'you';
    r.business = b;
    return r;
  }
  if (id === 'setting') {
    const [kind, ...rest] = String(value || '').split(':');
    const v = rest.join(':');
    if (!(allowed('setting') || []).includes(value)) return r;
    if (kind === 'brand') { r.brandKey = v; r.setting = null; r.brandRulesAccepted = false; mark('brandKey'); unmark('setting'); }
    else { r.setting = v; r.brandKey = 'original'; mark('setting', 'brandKey'); }
    return r;
  }
  if (id === 'answers') {
    const questions = typeQuestions(ctx.dataset, r);
    for (const [qId, optionValue] of Object.entries(value || {})) {
      const q = questions.find((x) => x.id === qId);
      if (q && q.options.some((o) => o.value === optionValue)) r.answers = r.answers.filter((a) => a.qId !== qId).concat({ qId, optionValue });
    }
    mark('answers');
    return r;
  }
  if (id === 'desc' || id === 'name') { r[id] = text(value, id === 'desc' ? 1200 : 60); r.sure[id] = true; return r; }
  if (id === 'progress' || id === 'hudContents') {
    const ok = allowed(id) || [];
    const list = [].concat(value).filter((x) => ok.includes(x));
    r[id] = list.join(',') || null;
    mark(id);
    return r;
  }
  if (!(allowed(id) || []).includes(value)) return r;
  r[id] = value;
  mark(id);
  if (id === 'gameTypeKey') {
    r.answers = [];
    delete r.sure.answers;
    if (r.camera && !camerasFor(lib, value).includes(r.camera)) { r.camera = null; unmark('camera'); }
  }
  if (r.camera && r.controls && !controlsFor(r.camera, lib, r.gameTypeKey).includes(r.controls)) { r.controls = null; unmark('controls'); }
  if (r.win && r.gameTypeKey && !winsFor(lib, r.gameTypeKey, r).includes(r.win)) { r.win = null; unmark('win'); }
  if (id === 'artStyle') r.artFamily = familyOfStyle(lib, value);
  return r;
}
