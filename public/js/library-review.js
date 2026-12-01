/**
 * library-review.js - the review page for the GDD content library (library-review.html).
 *
 * Entries are reviewed in combination, not alone (support/gdd-content-library.md, section 8): a piece
 * that reads well by itself can clash with the piece placed next to it. So the page assembles a real
 * GDD from any combination the library can make and shows where every sentence came from.
 */

import { loadLibrary, assembleGdd, checkLibrary } from './gdd-library.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const words = (slug) => slug.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

const lib = await loadLibrary(async (file) => {
  const res = await fetch(`data/library/${file}`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return res.json();
});
const { vocab } = lib.recipes;

/* ---------- controls ---------- */

const entryOptions = (kind) => Object.values(lib[kind]).map((e) => [e.id, `${e.label}${e.status === 'reviewed' ? '' : ' (draft)'}`]);
const valueOptions = (field, label = words) => vocab[field].map((v) => [v, label(v)]);
const countLabel = (v) => (v === '1' ? 'One' : v.replace('-', '–'));
const sessionLabel = (v) => words(v).replace(/(\d+) (\d+)/, '$1–$2');

const FIELDS = {
  gameTypeKey: entryOptions('gameType'),
  setting: entryOptions('setting'),
  tone: entryOptions('tone'),
  players: entryOptions('players'),
  playerCount: valueOptions('playerCount', countLabel),
  world: entryOptions('world'),
  session: valueOptions('session', sessionLabel),
  experienceLevel: valueOptions('experienceLevel')
};
for (const [id, options] of Object.entries(FIELDS)) {
  $(id).innerHTML = options.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
  $(id).addEventListener('change', () => {
    if (id === 'gameTypeKey') applyDefaults();
    render();
  });
}

const record = () => Object.fromEntries(Object.keys(FIELDS).map((id) => [id, $(id).value]).concat([['brandKey', 'original']]));

function applyDefaults() {
  const type = lib.gameType[$('gameTypeKey').value];
  if (!type) return;
  for (const [field, value] of Object.entries(type.parts.defaults)) {
    if ($(field) && [...$(field).options].some((o) => o.value === value)) $(field).value = value;
  }
}

$('defaults').addEventListener('click', () => { applyDefaults(); render(); });
$('random').addEventListener('click', () => {
  for (const id of ['gameTypeKey', 'setting', 'tone']) {
    const opts = $(id).options;
    $(id).value = opts[Math.floor(Math.random() * opts.length)].value;
  }
  applyDefaults();
  render();
});

/* ---------- the document ---------- */

const from = (sources) => `<span class="from">from ${sources.map(esc).join(' · ')}</span>`;
const section = (title, body, sources) => `<section class="s"><h2>${esc(title)}</h2>${body}${sources ? from(sources) : ''}</section>`;

function render() {
  const r = record();
  const gdd = assembleGdd(lib, r);
  const s = gdd.sections;
  const src = gdd.sources;
  const out = [];

  if (gdd.missing.length) out.push(`<div class="notice bad">Missing from the library: ${gdd.missing.map(esc).join(', ')}</div>`);

  const facts = [r.players, r.playerCount === '1' ? 'One player' : `${countLabel(r.playerCount)} players`, r.world, r.session].map((v) => esc(words(v).replace(/(\d+) (\d+)/, '$1–$2'))).join(' · ');
  out.push(section('Strapline', `<p class="strap">${esc(gdd.strapline)}</p><p class="facts">${facts}</p>`, src.strapline));
  if (s.hook) out.push(section('The hook', `<p>${esc(s.hook)}</p>`, src.hook));
  if (s.pillars) {
    const who = ['game type', 'players', 'tone'];
    out.push(section('Pillars', `<div class="cards">${s.pillars.map((p, i) => `<div class="card"><b>${esc(p.title)}</b>${esc(p.line)}<span class="from">${who[i]}</span></div>`).join('')}</div>`, src.pillars));
  }
  if (s.art) {
    out.push(section('Art style and inspirations', `<p>${esc(s.art.lead)}</p>
      <ul class="plain">${s.art.inspirations.map((i) => `<li><b>${esc(i.title)}.</b> ${esc(i.line)}</li>`).join('')}</ul>
      <table><thead><tr><th>Default Fortnite</th><th>This game</th></tr></thead><tbody>${s.art.awayFromDefault.map((row) => `<tr><td>${esc(row.fortnite)}</td><td>${esc(row.ours)}</td></tr>`).join('')}</tbody></table>`, src.art));
  }
  if (s.typeAndColour) {
    const t = s.typeAndColour;
    out.push(section('Type and colour', `<div class="swatches">${t.palette.map((c) => `<div class="sw"><i style="background:${esc(c.hex)}"></i><b>${esc(c.name)}</b><code>${esc(c.hex)} · ${esc(c.role)}</code><br><span class="facts">${esc(c.use)}</span></div>`).join('')}</div>
      <p><b>Colour rule.</b> ${esc(t.colourRule)}</p>
      <table><thead><tr><th>Voice</th><th>Font</th><th>Why</th><th>Rule</th></tr></thead><tbody>${t.fonts.map((f) => `<tr><td>${esc(f.voice)}</td><td>${esc(f.family)}<br><span class="facts">${esc(f.licence)}</span></td><td>${esc(f.why)}</td><td>${esc(f.rule)}</td></tr>`).join('')}</tbody></table>`, src.typeAndColour));
  }
  if (s.level) {
    const l = s.level;
    out.push(section('Level design', `<p>${esc(l.layout)}</p>
      <ul class="plain">${l.rules.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <table><thead><tr><th>When</th><th>What happens</th></tr></thead><tbody>${l.pacing.map((p) => `<tr><td>${esc(p.label)}</td><td>${esc(p.text)}</td></tr>`).join('')}</tbody></table>
      <p>${esc(l.pacingNote)}</p>
      <div class="cards">${l.places.map((p) => `<div class="card"><b>${esc(p.name)}</b>${esc(p.line)}</div>`).join('')}</div>
      <p><b>Greybox first.</b> ${esc(l.greybox)}</p>`, src.level));
  }
  if (s.firstMinute) out.push(section('The first 60 seconds', `<ol class="plain">${s.firstMinute.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`, src.firstMinute));
  if (s.audio) out.push(section('Audio', `<p>${esc(s.audio)}</p>`, src.audio));
  if (s.risks) out.push(section('Risks', `<ul class="plain">${s.risks.map((x) => `<li><b>${esc(x.title)}.</b> ${esc(x.line)}</li>`).join('')}</ul>`, src.risks));
  if (gdd.scope) out.push(section('Scope', `<p>${esc(gdd.scope.label)} <span class="facts">(${gdd.scope.points} points)</span></p>`));

  $('doc').innerHTML = out.join('');
}

/* ---------- library health and the entry list ---------- */

const problems = checkLibrary(lib);
$('status').innerHTML = problems.length
  ? `<div class="notice bad"><b>${problems.length} problem${problems.length === 1 ? '' : 's'} in the library</b><ul>${problems.slice(0, 40).map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>`
  : `<div class="notice good">Every entry passes the format checks. <span class="draftnote">Drafts are shown here; creators only see reviewed entries.</span></div>`;

const KIND_LABELS = { gameType: 'Game types', setting: 'Settings', brand: 'Brands', tone: 'Tones', world: 'Worlds', players: 'Player setups' };
$('entryList').innerHTML = Object.entries(KIND_LABELS).map(([kind, label]) => {
  const list = Object.values(lib[kind]);
  if (!list.length) return `<p><b>${label}</b>: none yet</p>`;
  return `<p><b>${label}</b> (${list.length}): ${list.map((e) => `${esc(e.label)}<span class="tag ${e.status === 'reviewed' ? 'ok' : ''}">${e.status} v${e.version}</span>`).join(' · ')}</p>`;
}).join('');

applyDefaults();
render();
