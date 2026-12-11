/**
 * architecture/view.js - the clickable map of Forge's engine-neutral game architecture (public/architecture.html), v1.1.
 *
 * At the top, the instances table: every part a game with the chosen modules would have, how many of it there are,
 * the data it holds (lifetime and authority), and where it would sit in Unreal Engine, Unity, Godot and UEFN.
 * Below, four views of the same model (public/data/architecture/core.json):
 *   - Events:   who announces what, and who reacts.
 *   - Commands: who asks which owner to change something.
 *   - Calls:    what each system uses directly (core services, contracts, ports), and the swappable rules.
 *   - Data:     which system owns (writes) each piece of data and who reads it.
 * The game type and module chips grey out the systems a smaller game does not have; the checks
 * (architecture/check.js) re-run for that game on the chosen engine. Positions never move with the filter.
 */
import { expand, check, presetModules, closeModules, activeSystems, activeStrategies, edgesFor, ownersOf, handlersOf, usesOf, sendsOf, homeOf, roleOf } from './check.js';

const W = 186;
const H = 50;
const GX = 18;
const GY = 16;
const LANE_HEAD = 34;
const LANE_PAD = 14;
const LEFT = 16;
const VIEWS = {
  events: { name: 'Events', line: 'Arrows run from the system that announces an event to every system that reacts to it.' },
  commands: { name: 'Commands', line: 'Arrows run from the system that sends a command to the one owner that handles it.' },
  calls: { name: 'Calls', line: 'Solid arrows: what a system uses directly. Dotted: the contracts it keeps. Rules (strategies) keep the swappable contracts.' },
  data: { name: 'Data', line: 'Solid arrows: the one system that writes the data. Dashed: systems that read it.' }
};
const LIFE = { content: 'Content table', match: 'Whole match', run: 'Resets each run', day: 'Resets each day', round: 'Resets each round', encounter: 'Resets each encounter', entity: 'Ends with its entity', saved: 'Saved' };
const AUTH = { server: 'server only', replicated: 'everyone sees', group: 'a group sees', owner: 'its owner sees', local: 'this screen' };
const TESTS_PAGE = 'architecture-tests' + '.html'; // a page beside architecture.html, resolved from the page, not this script
const PER = { game: 'One per game', player: 'One per player', entity: 'One per entity' };

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const state = { arch: null, view: 'events', preset: 'all', modules: new Set(), target: 'ue', selected: null, showChecks: false, showInstances: true };
let els = {};

/* ------------------------------------------------------------------ data helpers */

const engines = () => state.arch.engines;
const engineName = (id) => (engines().find((e) => e.id === id) || { name: id }).name;
const kindOf = (id) => {
  const a = state.arch;
  if (a.systems.some((s) => s.id === id)) return 'system';
  if (a.ports.some((p) => p.id === id)) return 'port';
  if (a.interfaces.some((i) => i.id === id)) return 'interface';
  if ((a.strategies || []).some((s) => s.id === id)) return 'strategy';
  if (a.data.some((d) => d.id === id)) return 'data';
  if (a.events.some((e) => e.id === id)) return 'event';
  if (a.commands.some((c) => c.id === id)) return 'command';
  if (a.modules.some((m) => m.id === id)) return 'module';
  return null;
};
const sysById = (id) => state.arch.systems.find((s) => s.id === id);
const dataById = (id) => state.arch.data.find((d) => d.id === id);
const nameOf = (id) => {
  const k = kindOf(id);
  const a = state.arch;
  if (k === 'system') return sysById(id).name;
  if (k === 'port') return a.ports.find((p) => p.id === id).name;
  if (k === 'interface') return a.interfaces.find((i) => i.id === id).name;
  if (k === 'strategy') return a.strategies.find((s) => s.id === id).name;
  if (k === 'module') return a.modules.find((m) => m.id === id).name;
  return id;
};
const mods = () => [...state.modules];

/* ------------------------------------------------------------------ layout */

function lanesFor(view) {
  const a = state.arch;
  const sys = (layer) => a.systems.filter((s) => s.layer === layer).map((s) => ({ kind: 'system', id: s.id, item: s }));
  const lanes = [
    { id: 'presentation', title: 'Presentation', nodes: sys('presentation') },
    { id: 'systems', title: 'Modules', nodes: sys('systems') },
    { id: 'core', title: 'Core (every game) and content', nodes: [...sys('core'), ...sys('data')] }
  ];
  if (view === 'calls') {
    lanes.push({ id: 'contracts', title: 'Contracts and rules', nodes: [
      ...a.interfaces.map((i) => ({ kind: 'interface', id: i.id, item: i })),
      ...(a.strategies || []).map((s) => ({ kind: 'strategy', id: s.id, item: s }))
    ] });
    lanes.push({ id: 'platform', title: `Ports (shown for ${engineName(state.target)})`, nodes: a.ports.map((p) => ({ kind: 'port', id: p.id, item: p })) });
  }
  if (view === 'data') {
    const order = { content: 0, match: 1, run: 2, day: 3, round: 4, encounter: 5, entity: 6, saved: 7 };
    lanes.push({ id: 'data', title: 'Data (content tables, then live state, then saved)', nodes: a.data.slice().sort((x, y) => order[x.lifetime] - order[y.lifetime]).map((d) => ({ kind: 'data', id: d.id, item: d })) });
  }
  return lanes;
}

function layout(view, width) {
  const perRow = Math.max(3, Math.floor((width - LEFT * 2 + GX) / (W + GX)));
  const pos = new Map();
  let y = 8;
  const lanes = lanesFor(view).map((lane) => {
    const top = y;
    const rows = Math.max(1, Math.ceil(lane.nodes.length / perRow));
    lane.nodes.forEach((n, i) => {
      const r = Math.floor(i / perRow);
      const c = i % perRow;
      pos.set(n.id, { x: LEFT + c * (W + GX), y: top + LANE_HEAD + r * (H + GY), node: n });
    });
    y = top + LANE_HEAD + rows * (H + GY) - GY + LANE_PAD * 2;
    return { ...lane, top, bottom: y - LANE_PAD };
  });
  return { pos, lanes, width: LEFT * 2 + perRow * (W + GX) - GX, height: y };
}

/* ------------------------------------------------------------------ what is lit */

function edgeList(active) {
  const a = state.arch;
  const e = edgesFor(a, active);
  if (state.view === 'events') return e.events.map((x) => ({ from: x.from, to: x.to, cls: 'ev', label: x.events.join(', '), events: x.events }));
  if (state.view === 'commands') return e.commands.map((x) => ({ from: x.from, to: x.to, cls: 'cmd', label: x.commands.join(', '), commands: x.commands }));
  if (state.view === 'data') return e.data.map((x) => ({ from: x.from, to: x.to, cls: x.kind === 'writes' ? 'wr' : 'rd', label: `${nameOf(x.from)} ${x.kind} ${x.to}` }));
  const out = e.calls.map((x) => ({ from: x.from, to: x.to, cls: x.optional ? 'call opt' : 'call', label: `${nameOf(x.from)} uses ${nameOf(x.to)}${x.optional ? ' (if there is one)' : ''}` }));
  active.forEach((s) => (s.implements || []).forEach((i) => out.push({ from: s.id, to: i, cls: 'impl', label: `${s.name} keeps ${nameOf(i)}` })));
  activeStrategies(a, mods()).forEach((st) => out.push({ from: st.id, to: st.implements, cls: 'impl', label: `${st.name} keeps ${nameOf(st.implements)}` }));
  return out;
}

function litBy(edges) {
  const sel = state.selected;
  if (!sel) return null;
  const nodes = new Set();
  const lit = new Set();
  if (sel.type === 'event' || sel.type === 'command') {
    const key = sel.type === 'event' ? 'events' : 'commands';
    edges.forEach((e, i) => { if (e[key] && e[key].includes(sel.id)) { lit.add(i); nodes.add(e.from); nodes.add(e.to); } });
    state.arch.systems.forEach((s) => {
      if (sel.type === 'event' && ((s.emits || []).includes(sel.id) || (s.listens || []).includes(sel.id))) nodes.add(s.id);
      if (sel.type === 'command' && ((s.handles || []).includes(sel.id) || sendsOf(s).some((c) => c.id === sel.id))) nodes.add(s.id);
    });
    return { nodes, lit };
  }
  if (sel.type === 'module') {
    state.arch.systems.forEach((s) => { if ((s.when || []).includes(sel.id)) nodes.add(s.id); });
    return { nodes, lit };
  }
  nodes.add(sel.id);
  edges.forEach((e, i) => { if (e.from === sel.id || e.to === sel.id) { lit.add(i); nodes.add(e.from); nodes.add(e.to); } });
  return { nodes, lit };
}

/* ------------------------------------------------------------------ drawing */

function subtitle(n) {
  if (n.kind === 'system') return n.item.pattern;
  if (n.kind === 'port') return n.item.targets[state.target] || '';
  if (n.kind === 'interface') return n.item.methods.join(', ');
  if (n.kind === 'strategy') return nameOf(n.item.implements);
  if (n.kind === 'data') return `${LIFE[n.item.lifetime]} · ${AUTH[n.item.authority]}`;
  return '';
}
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function draw() {
  const a = state.arch;
  const active = activeSystems(a, mods());
  const on = new Set([...active.map((s) => s.id), ...activeStrategies(a, mods()).map((s) => s.id)]);
  const { pos, lanes, width, height } = layout(state.view, els.graph.clientWidth || 1100);
  const edges = edgeList(active).filter((e) => pos.has(e.from) && pos.has(e.to));
  const lit = litBy(edges);

  const laneSvg = lanes.map((l) => `<g class="ar-lane ar-lane--${l.id}"><rect x="4" y="${l.top}" width="${width + LEFT * 2 - 8}" height="${l.bottom - l.top}" rx="10"></rect><text x="${LEFT}" y="${l.top + 22}">${esc(l.title)}</text></g>`).join('');

  const edgeSvg = edges.map((e, i) => {
    const p = pos.get(e.from);
    const q = pos.get(e.to);
    let d;
    if (Math.abs(p.y - q.y) < 2) {
      const x1 = p.x + W / 2;
      const x2 = q.x + W / 2;
      const lift = 26 + Math.min(40, Math.abs(x2 - x1) / 8);
      d = `M${x1} ${p.y} C${x1} ${p.y - lift} ${x2} ${q.y - lift} ${x2} ${q.y}`;
    } else {
      const down = q.y > p.y;
      const x1 = p.x + W / 2;
      const y1 = down ? p.y + H : p.y;
      const x2 = q.x + W / 2;
      const y2 = down ? q.y : q.y + H;
      const k = Math.max(30, Math.abs(y2 - y1) / 2);
      d = `M${x1} ${y1} C${x1} ${y1 + (down ? k : -k)} ${x2} ${y2 - (down ? k : -k)} ${x2} ${y2}`;
    }
    const st = lit ? (lit.lit.has(i) ? ' is-lit' : ' is-dim') : '';
    return `<path class="ar-edge ar-edge--${e.cls.split(' ').join(' ar-edge--')}${st}" d="${d}" marker-end="url(#ar-arrow${lit && lit.lit.has(i) ? '-lit' : ''})"><title>${esc(e.label)}</title></path>`;
  }).join('');

  const nodeSvg = [...pos.values()].map(({ x, y, node: n }) => {
    const off = (n.kind === 'system' || n.kind === 'strategy') && !on.has(n.id);
    const sel = state.selected && state.selected.id === n.id;
    const cls = ['ar-node', `ar-node--${n.kind}`, n.kind === 'system' ? `ar-node--${n.item.layer}` : '', off ? 'is-off' : '', sel ? 'is-selected' : '', lit && !sel ? (lit.nodes.has(n.id) ? 'is-lit' : 'is-dim') : ''].filter(Boolean).join(' ');
    const title = n.kind === 'data' ? n.id : n.item.name;
    return `<g class="${cls}" transform="translate(${x} ${y})" data-sel="${n.kind}:${esc(n.id)}" tabindex="0" role="button" aria-label="${esc(title)}${off ? ' (not in this game)' : ''}">
      <rect width="${W}" height="${H}" rx="8"></rect><rect class="ar-node-bar" width="5" height="${H}" rx="2"></rect>
      <text class="ar-node-name" x="14" y="21">${esc(clip(title, 24))}</text>
      <text class="ar-node-sub" x="14" y="38">${esc(clip(off ? 'Not in this game' : subtitle(n), 30))}</text></g>`;
  }).join('');

  els.graph.innerHTML = `<svg class="ar-svg" width="${width + LEFT * 2}" height="${height}" viewBox="0 0 ${width + LEFT * 2} ${height}" role="group" aria-label="${esc(VIEWS[state.view].name)} map">
    <defs><marker id="ar-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ar-arrow" d="M0 0 L10 5 L0 10 z"></path></marker>
    <marker id="ar-arrow-lit" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="ar-arrow ar-arrow--lit" d="M0 0 L10 5 L0 10 z"></path></marker></defs>
    ${laneSvg}<g class="ar-edges">${edgeSvg}</g><g class="ar-nodes">${nodeSvg}</g></svg>`;
  els.viewLine.textContent = VIEWS[state.view].line;
}

/* ------------------------------------------------------------------ the instances table */

function drawInstances() {
  const a = state.arch;
  const active = activeSystems(a, mods()).filter((s) => s.id !== 'content');
  const content = a.data.filter((d) => d.lifetime === 'content' && active.some((s) => (s.reads || []).includes(d.id)));
  const engs = engines();
  const head = `<tr><th scope="col">Part</th><th scope="col">How many</th><th scope="col">Lifetime · who sees it</th>${engs.map((e) => `<th scope="col"${e.id === state.target ? ' class="is-target"' : ''}>${esc(e.name)}</th>`).join('')}</tr>`;
  const group = (title, list) => (list.length ? `<tr class="ar-inst-group"><th colspan="${3 + engs.length}" scope="rowgroup">${esc(title)}</th></tr>${list.join('')}` : '');
  const sysRow = (s) => {
    const owned = (s.owns || []).map(dataById).filter(Boolean);
    const rows = [`<tr class="ar-inst-sys"><th scope="row"><button type="button" class="ar-link" data-sel="system:${esc(s.id)}">${esc(s.name)}</button></th><td>${esc(PER[s.instance] || '')}</td><td>${s.layer === 'presentation' ? 'This screen' : ''}</td>${engs.map((e) => `<td${e.id === state.target ? ' class="is-target"' : ''}>${esc(roleOf(a, s, e.id))}</td>`).join('')}</tr>`];
    owned.forEach((d) => rows.push(`<tr class="ar-inst-data"><th scope="row"><button type="button" class="ar-link" data-sel="data:${esc(d.id)}">${esc(d.id)}</button></th><td>${esc(PER[d.keyedBy])}</td><td>${esc(LIFE[d.lifetime])} · ${esc(AUTH[d.authority])}</td>${engs.map((e) => `<td${e.id === state.target ? ' class="is-target"' : ''}>${esc(homeOf(a, d, e.id))}</td>`).join('')}</tr>`));
    return rows.join('');
  };
  const contentRows = content.map((d) => `<tr class="ar-inst-data"><th scope="row"><button type="button" class="ar-link" data-sel="data:${esc(d.id)}">${esc(d.id)}</button></th><td>One table</td><td>Content · read only</td>${engs.map((e) => `<td${e.id === state.target ? ' class="is-target"' : ''}>${esc(homeOf(a, d, e.id))}</td>`).join('')}</tr>`);
  const by = (layer) => active.filter((s) => s.layer === layer).map(sysRow);
  const count = active.length;
  const dataCount = active.reduce((n, s) => n + (s.owns || []).length, 0);
  els.instances.innerHTML = `<button type="button" class="ar-inst-head" aria-expanded="${state.showInstances}" data-act="instances">
      <strong>What gets instanced, and where its data lives</strong><span>${count} parts and ${dataCount} pieces of live data in this game, plus ${content.length} content tables</span><em>${state.showInstances ? 'Hide' : 'Show'}</em></button>
    ${state.showInstances ? `<div class="ar-inst-scroll"><table class="ar-inst">
      <thead>${head}</thead>
      <tbody>${group('Core: in every game', by('core'))}${group('Modules this game switches on', by('systems'))}${group('On each player\'s screen', by('presentation'))}${group('Content tables (filled in by designers)', contentRows)}</tbody>
    </table></div>
    <p class="ar-meta">Engine columns are Forge's mapping, to check against current docs, not Epic facts. Indented rows are the data the part above owns; "one per entity" data sits on each entity.</p>` : ''}`;
}

/* ------------------------------------------------------------------ the side panel */

const chip = (type, id, label) => `<button type="button" class="ar-chip ar-chip--${type}" data-sel="${type}:${esc(id)}">${esc(label || id)}</button>`;
const named = new Set(['system', 'port', 'interface', 'strategy', 'module']);
const chips = (type, ids) => (ids && ids.length ? ids.map((id) => chip(type, id, named.has(type) ? nameOf(id) : id)).join('') : '<span class="ar-none">None</span>');
const row = (label, html) => `<div class="ar-row"><h4>${esc(label)}</h4><div class="ar-chips">${html}</div></div>`;
const homes = (fn) => `<dl class="ar-targets">${engines().map((e) => `<dt>${esc(e.name)}</dt><dd>${esc(fn(e.id))}</dd>`).join('')}</dl>`;

function panelFor(sel) {
  const a = state.arch;
  const active = new Set(activeSystems(a, mods()).map((s) => s.id));
  if (!sel) {
    return `<h3>How to read it</h3>
      <p>A small core every game has, plus modules a game switches on. A game that uses a few modules is fine; it can add its own systems on top. Click any box or name to see what it owns, hears, sends and uses, and where it sits in each engine.</p>
      <h4>The rules it is checked against</h4>
      <ol class="ar-rules">${a.rules.map((r) => `<li>${esc(r.text)}</li>`).join('')}</ol>
      <h4>Each frame, in order</h4>
      <p class="ar-meta">${a.phases.map((p) => esc(p.id)).join(' → ')}</p>
      <h4>Colours</h4>
      <ul class="ar-legend"><li><i class="ar-key ar-key--presentation"></i>Presentation</li><li><i class="ar-key ar-key--systems"></i>Module</li><li><i class="ar-key ar-key--core"></i>Core and content</li><li><i class="ar-key ar-key--interface"></i>Contract or rule</li><li><i class="ar-key ar-key--data"></i>Data</li><li><i class="ar-key ar-key--port"></i>Port</li></ul>
      <p class="ar-meta">Version ${esc(a.version)}. Draft for review. <a href="${TESTS_PAGE}">See how ten real games fit it</a>.</p>`;
  }
  if (sel.type === 'system') {
    const s = sysById(sel.id);
    const emitTo = (ev) => a.systems.filter((x) => x.id !== s.id && active.has(x.id) && (x.listens || []).includes(ev)).map((x) => x.name);
    const hearFrom = (ev) => a.systems.filter((x) => x.id !== s.id && active.has(x.id) && (x.emits || []).includes(ev)).map((x) => x.name);
    const handledBy = (c) => a.systems.filter((x) => active.has(x.id) && (x.handles || []).includes(c)).map((x) => x.name);
    const evRows = (list, fn, word) => (list && list.length ? `<ul class="ar-evlist">${list.map((ev) => { const who = fn(ev); return `<li>${chip('event', ev)} <span>${who.length ? `${word} ${esc(who.join(', '))}` : '<em>nobody in this game</em>'}</span></li>`; }).join('')}</ul>` : '<span class="ar-none">None</span>');
    const sends = sendsOf(s);
    const sendRows = sends.length ? `<ul class="ar-evlist">${sends.map((c) => { const who = handledBy(c.id); return `<li>${chip('command', c.id)} <span>${who.length ? `to ${esc(who.join(', '))}` : `<em>${c.optional ? 'not in this game (optional)' : 'nobody handles it in this game'}</em>`}</span></li>`; }).join('')}</ul>` : '<span class="ar-none">None</span>';
    const uses = usesOf(s);
    const inMods = (s.when || []).map((m) => nameOf(m));
    return `<p class="ar-kicker">${esc(a.layers.find((l) => l.id === s.layer).name)} · ${esc(s.pattern)}${s.phase ? ` · ${esc(s.phase)} phase` : ''}</p><h3>${esc(s.name)}</h3>
      ${active.has(s.id) ? '' : '<p class="ar-warn">Not in this game.</p>'}
      <p>${esc(s.purpose)}</p>
      <p class="ar-meta">${inMods.length ? `In the ${esc(inMods.join(' or '))} module` : 'In every game'}. ${esc(PER[s.instance] || '')}${s.ticks ? '; steps every frame' : ''}.</p>
      ${row('Owns (only it writes)', chips('data', s.owns))}
      ${row('Reads', chips('data', (s.reads || []).filter((d) => !(s.optionalReads || []).includes(d))))}
      ${(s.optionalReads || []).length ? row('Reads if the game has it', chips('data', s.optionalReads)) : ''}
      ${(s.hears || []).length || (s.sendsAny || []).length || (s.readsAny || []).length ? `<p class="ar-meta">Open categories: ${[(s.readsAny || []).length ? `reads all data tagged <strong>${esc(s.readsAny.join(', '))}</strong>` : '', (s.hears || []).length ? `hears every event tagged <strong>${esc(s.hears.join(', '))}</strong>` : '', (s.sendsAny || []).length ? `may send every command tagged <strong>${esc(s.sendsAny.join(', '))}</strong>` : ''].filter(Boolean).join('; ')}. A game's own data, events and commands with these tags plug in.</p>` : ''}
      ${row('Handles commands', chips('command', s.handles))}
      <div class="ar-row"><h4>Sends commands</h4>${sendRows}</div>
      <div class="ar-row"><h4>Announces</h4>${evRows(s.emits, emitTo, 'heard by')}</div>
      <div class="ar-row"><h4>Reacts to</h4>${evRows(s.listens, hearFrom, 'from')}</div>
      ${(s.reacts || []).length ? row('Always does (reactions)', s.reacts.map((l) => `<p class="ar-line">On <code>${esc(l.on)}</code>${l.if && l.if.test ? ` if <code>${esc(l.if.test)}</code>` : ''}${l.forEach ? `, for each of <code>${esc(l.forEach)}</code>` : ''}, sends ${(l.sends || [{ send: l.send, map: l.map, set: l.set }]).map((x) => `<code>${esc(x.send)}</code>${Object.keys({ ...(x.map || {}), ...(x.set || {}) }).length ? ` with ${Object.entries({ ...(x.map || {}), ...(x.set || {}) }).map(([k, v]) => `<code>${esc(k)} = ${esc(String(v))}</code>`).join(' ')}` : ''}`).join(', then ')}${l.late ? ' <em>(after the picked rules, v1.1)</em>' : ''} <span class="ar-meta">(${esc(s.id)}.${esc(l.id)})</span></p>`).join('')) : ''}
      ${(s.contentTriggers || []).length ? row('Triggers it finds in content', s.contentTriggers.map((t) => `<p class="ar-line"><code>${esc(t.data)}.${esc(t.field)}</code>: ${esc(t.line)}${t.scope ? ` <span class="ar-meta">only when the event names the same ${esc(Object.keys(t.scope).join(' and '))}</span>` : ''}${t.when ? ` <span class="ar-meta">only while <code>${esc(t.when)}</code></span>` : ''}</p>`).join('')) : ''}
      ${row('Uses directly', uses.length ? uses.map((u) => chip(kindOf(u.id), u.id, nameOf(u.id) + (u.optional ? ' (if any)' : ''))).join('') : '<span class="ar-none">None</span>')}
      ${row('Keeps the contracts', chips('interface', s.implements))}
      <div class="ar-row"><h4>In each engine</h4>${homes((e) => roleOf(a, s, e))}<p class="ar-meta">Forge's mapping, to check against current docs.</p></div>`;
  }
  if (sel.type === 'event') {
    const e = a.events.find((x) => x.id === sel.id);
    return `<p class="ar-kicker">Event: something that happened</p><h3>${esc(e.id)}</h3>
      ${row('Carries', e.payload.map((f) => `<code>${esc(f)}</code>`).join('') || '<span class="ar-none">Nothing</span>')}
      ${row('Announced by', chips('system', a.systems.filter((s) => (s.emits || []).includes(e.id)).map((s) => s.id)))}
      ${row('Heard by', chips('system', a.systems.filter((s) => (s.listens || []).includes(e.id)).map((s) => s.id)))}`;
  }
  if (sel.type === 'command') {
    const c = a.commands.find((x) => x.id === sel.id);
    return `<p class="ar-kicker">Command: a request to the one owner</p><h3>${esc(c.id)}</h3>
      ${row('Carries', c.payload.map((f) => `<code>${esc(f)}</code>`).join('') || '<span class="ar-none">Nothing</span>')}
      ${row('Handled by', chips('system', handlersOf(a).get(c.id)))}
      ${row('Sent by', chips('system', a.systems.filter((s) => sendsOf(s).some((x) => x.id === c.id)).map((s) => s.id)))}
      ${c.refuse ? row('Refused when', `<code>${esc(c.refuse)}</code>`) : ''}
      ${row('What it does (dry run)', c.effect ? [].concat(c.effect).map((st) => `<p class="ar-line">${st.op === 'none' ? 'Changes no data' : `${esc(st.op)} <code>${esc(st.data)}${st.in ? `.${esc(st.in)}` : ''}</code>${Object.keys(st.set || {}).length ? `: ${Object.entries(st.set).map(([f, v]) => `<code>${esc(f)} = ${esc(v)}</code>`).join(' ')}` : ''}`}${(st.emits || []).length ? `; announces ${st.emits.map((em) => `<code>${esc(em.event)}</code>${em.forEach ? ` for each of <code>${esc(em.forEach)}</code>` : ''}${em.if ? ` if <code>${esc(em.if)}</code>` : ''}`).join(', ')}` : ''}</p>`).join('') : '<span class="ar-none">Not modelled: handled outside the dry run</span>')}`;
  }
  if (sel.type === 'data') {
    const d = dataById(sel.id);
    const owner = ownersOf(a).get(d.id) || [];
    const readers = a.systems.filter((s) => (s.reads || []).includes(d.id)).map((s) => s.id);
    const life = a.lifetimes.find((l) => l.id === d.lifetime);
    const auth = a.authorities.find((x) => x.id === d.authority);
    return `<p class="ar-kicker">Data · ${esc(LIFE[d.lifetime])} · ${esc(PER[d.keyedBy])}</p><h3>${esc(d.id)}</h3>
      <p>${esc(life ? life.line : '')} ${esc(auth ? auth.line : '')}</p>
      <div class="ar-row"><h4>Fields</h4><ul class="ar-fields">${d.fields.map((f) => `<li><code>${esc(f)}</code></li>`).join('')}</ul></div>
      ${d.key || d.holder || d.keptBy ? row('Keys (v1.0)', `<p class="ar-line">Found by <code>${esc([].concat(d.key || []).join(', ') || d.fields[0].split(' ')[0])}</code>; held by <code>${esc(d.holder || [].concat(d.key || [])[0] || d.fields[0].split(' ')[0])}</code> (whose rows they are when a scope ends or an entity goes).${d.keptBy ? ` A row stays across a scope its <code>${esc(d.keptBy.data)}.${esc(d.keptBy.field)}</code> keeps.` : ''}</p>`) : ''}
      ${row('Owner (writes it)', chips('system', owner))}
      ${row('Read by', chips('system', readers))}
      <div class="ar-row"><h4>Where it lives</h4>${homes((e) => homeOf(a, d, e))}<p class="ar-meta">Forge's mapping, to check against current docs.</p></div>`;
  }
  if (sel.type === 'interface') {
    const i = a.interfaces.find((x) => x.id === sel.id);
    const keepers = a.systems.filter((s) => (s.implements || []).includes(i.id)).map((s) => s.id);
    const rules = (a.strategies || []).filter((s) => s.implements === i.id).map((s) => s.id);
    const users = a.systems.filter((s) => usesOf(s).some((u) => u.id === i.id)).map((s) => s.id);
    return `<p class="ar-kicker">Contract</p><h3>${esc(i.name)}</h3><p>${esc(i.line)}</p>
      ${row('Methods', i.methods.map((m) => `<code>${esc(m)}</code>`).join(''))}
      ${row('Kept by', keepers.length || rules.length ? (keepers.length ? chips('system', keepers) : '') + (rules.length ? chips('strategy', rules) : '') : '<span class="ar-none">None</span>')}
      ${row('Used by', chips('system', users))}`;
  }
  if (sel.type === 'strategy') {
    const st = a.strategies.find((x) => x.id === sel.id);
    const inMods = (st.when || []).map((m) => nameOf(m));
    return `<p class="ar-kicker">Rule · keeps ${esc(nameOf(st.implements))}</p><h3>${esc(st.name)}</h3><p>${esc(st.line)}</p>
      <p class="ar-meta">Available ${inMods.length ? `with the ${esc(inMods.join(' or '))} module` : 'in every game'}. Swap it without touching the system that uses it.</p>
      ${(st.params || []).length ? `<div class="ar-row"><h4>Settings the game file gives</h4><ul class="ar-fields">${st.params.map((p) => `<li><code>${esc(p.id)}</code> ${esc(p.line || p.kind)}</li>`).join('')}</ul></div>` : ''}
      ${(st.needs || []).length ? `<p class="ar-meta">Needs from the engine: ${esc(st.needs.join(', '))}.</p>` : ''}
      ${row('Contract', chip('interface', st.implements, nameOf(st.implements)))}`;
  }
  if (sel.type === 'port') {
    const p = a.ports.find((x) => x.id === sel.id);
    const users = a.systems.filter((s) => usesOf(s).some((u) => u.id === p.id)).map((s) => s.id);
    return `<p class="ar-kicker">Port</p><h3>${esc(p.name)}</h3><p>${esc(p.purpose)}</p>
      <div class="ar-row"><h4>One adapter per engine</h4>${homes((e) => p.targets[e] || '')}
      <p class="ar-meta">Forge's mapping, to check, not Epic facts. When an engine changes (for example devices going away), only this adapter changes.</p></div>
      ${row('Used by', chips('system', users))}`;
  }
  if (sel.type === 'module') {
    const m = a.modules.find((x) => x.id === sel.id);
    const systems = a.systems.filter((s) => (s.when || []).includes(m.id)).map((s) => s.id);
    const caps = (m.needs || []).map((c) => a.capabilities.find((x) => x.id === c));
    return `<p class="ar-kicker">Module · ${esc(m.group)}</p><h3>${esc(m.name)}</h3><p>${esc(m.line)}</p>
      ${row('Systems', chips('system', systems))}
      ${row('Brings in', chips('module', m.requires))}
      ${(m.links || []).length ? `<div class="ar-row"><h4>Links it offers (a game turns them on)</h4><ul class="ar-fields">${m.links.map((l) => `<li><code>${esc(l.on)}</code> → <code>${esc(l.send)}</code> ${esc(l.line)}</li>`).join('')}</ul></div>` : ''}
      <div class="ar-row"><h4>Needs from the engine</h4>${caps.length ? caps.map((c) => `<p><strong>${esc(c.name)}</strong></p>${homes((e) => c[e])}`).join('') : '<span class="ar-none">Nothing special</span>'}</div>`;
  }
  return '';
}

/* ------------------------------------------------------------------ checks strip */

function drawChecks() {
  const r = check(state.arch, mods(), { target: state.target });
  const total = r.errors.length + r.warnings.length + r.notes.length;
  const status = r.errors.length ? 'is-bad' : r.warnings.length ? 'is-warn' : 'is-good';
  const label = r.errors.length ? `${r.errors.length} rule${r.errors.length === 1 ? '' : 's'} broken` : r.warnings.length ? 'Rules hold, with warnings' : 'All rules hold';
  const items = (list, cls) => list.map((x) => { const k = x.ids.length ? kindOf(x.ids[0]) : null; return `<li class="${cls}">${k ? `<button type="button" class="ar-link" data-sel="${k}:${esc(x.ids[0])}">${esc(x.text)}</button>` : esc(x.text)}</li>`; }).join('');
  els.checks.className = `ar-checks ${status}`;
  els.checks.innerHTML = `<button type="button" class="ar-checks-head" aria-expanded="${state.showChecks}" data-act="checks">
      <strong>${esc(label)}</strong><span>${r.modules.length} modules, ${r.active.length} systems on ${esc(engineName(state.target))} · ${r.errors.length} errors · ${r.warnings.length} warnings · ${r.notes.length} notes</span>${total ? `<em>${state.showChecks ? 'Hide' : 'Show'} details</em>` : ''}</button>
    ${state.showChecks && total ? `<ul class="ar-checklist">${items(r.errors, 'is-bad')}${items(r.warnings, 'is-warn')}${items(r.notes, 'is-note')}</ul>` : ''}`;
}

/* ------------------------------------------------------------------ controls */

function drawControls() {
  const a = state.arch;
  const closed = new Set(closeModules(a, mods()).modules);
  els.views.innerHTML = Object.entries(VIEWS).map(([id, v]) => `<button type="button" class="ar-tab${state.view === id ? ' is-on' : ''}" aria-pressed="${state.view === id}" data-view="${id}">${esc(v.name)}</button>`).join('');
  els.category.innerHTML = `<option value="all">Every module</option><option value="none">Core only</option>${a.presets.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}<option value="custom">Custom</option>`;
  els.category.value = state.preset;
  const groups = [...new Set(a.modules.map((m) => m.group))];
  els.features.innerHTML = groups.map((g) => `<div class="ar-modgroup"><span>${esc(g)}</span>${a.modules.filter((m) => m.group === g).map((m) => {
    const onNow = state.modules.has(m.id);
    const pulled = !onNow && closed.has(m.id);
    return `<button type="button" class="ar-feature${onNow ? ' is-on' : ''}${pulled ? ' is-pulled' : ''}" aria-pressed="${onNow}" data-feature="${m.id}" title="${esc(m.line)}${pulled ? ' (brought in by another module)' : ''}">${esc(m.name)}</button>`;
  }).join('')}</div>`).join('');
  els.target.innerHTML = engines().map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('');
  els.target.value = state.target;
}

function render() {
  drawControls();
  drawInstances();
  drawChecks();
  draw();
  els.panel.innerHTML = panelFor(state.selected);
}

function select(spec) {
  if (!spec) { state.selected = null; render(); return; }
  const i = spec.indexOf(':');
  const type = spec.slice(0, i);
  const id = spec.slice(i + 1);
  if (state.selected && state.selected.type === type && state.selected.id === id) { state.selected = null; render(); return; }
  state.selected = { type, id };
  if (type === 'event') state.view = 'events';
  if (type === 'command') state.view = 'commands';
  if (type === 'data') state.view = 'data';
  if (type === 'interface' || type === 'strategy' || type === 'port') state.view = 'calls';
  render();
}

function presetFor(set) {
  const a = state.arch;
  const ids = ['all', 'none', ...a.presets.map((p) => p.id)];
  return ids.find((p) => { const ms = p === 'none' ? [] : presetModules(a, p); return ms.length === set.size && ms.every((x) => set.has(x)); }) || 'custom';
}

function wire() {
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-sel],[data-view],[data-feature],[data-act]');
    if (!t) {
      if (ev.target.closest('.ar-svg')) select(null);
      return;
    }
    if (t.dataset.sel) select(t.dataset.sel);
    else if (t.dataset.view) { state.view = t.dataset.view; render(); }
    else if (t.dataset.feature) {
      const f = t.dataset.feature;
      if (state.modules.has(f)) state.modules.delete(f); else state.modules.add(f);
      state.preset = presetFor(state.modules);
      render();
    } else if (t.dataset.act === 'checks') { state.showChecks = !state.showChecks; drawChecks(); }
    else if (t.dataset.act === 'instances') { state.showInstances = !state.showInstances; drawInstances(); }
  });
  els.graph.addEventListener('keydown', (ev) => {
    const g = ev.target.closest('[data-sel]');
    if (g && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); select(g.dataset.sel); }
  });
  els.category.addEventListener('change', () => {
    if (els.category.value === 'custom') return;
    state.preset = els.category.value;
    state.modules = new Set(state.preset === 'none' ? [] : presetModules(state.arch, state.preset));
    render();
  });
  els.target.addEventListener('change', () => { state.target = els.target.value; render(); });
  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(draw, 120); });
}

async function start() {
  els = {
    graph: document.getElementById('arGraph'), panel: document.getElementById('arPanel'), checks: document.getElementById('arChecks'),
    views: document.getElementById('arViews'), category: document.getElementById('arCategory'), features: document.getElementById('arFeatures'),
    target: document.getElementById('arTarget'), viewLine: document.getElementById('arViewLine'), instances: document.getElementById('arInstances')
  };
  try {
    const res = await fetch('data/architecture/core.json', { cache: 'no-cache' });
    state.arch = expand(await res.json());
  } catch (e) {
    els.graph.innerHTML = '<p class="ar-warn">Could not load the architecture data.</p>';
    return;
  }
  const q = new URLSearchParams(location.search);
  if (q.get('target') && state.arch.engines.some((e) => e.id === q.get('target'))) state.target = q.get('target');
  const qm = q.get('modules');
  state.modules = new Set(qm ? qm.split(',').filter((m) => state.arch.modules.some((x) => x.id === m)) : presetModules(state.arch, 'all'));
  state.preset = presetFor(state.modules);
  wire();
  render();
}

start();
