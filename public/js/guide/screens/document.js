/**
 * Screen - the game design document (2026-12-08): the finished document, read on screen like a paper one.
 *
 * This replaces the old sign-off page as the end of the guide (the route is still #/signoff, so every link and saved game keeps
 * working). It shows the document built by public/js/gdd-pro.js as A4-shaped sheets: a cover that changes with the game type,
 * an executive summary, mechanics, art, levels, business model, team and timeline and assets, the technical breakdown and an
 * appendix. At the foot: Download PDF, a chat that makes edits (and can undo them), and "I'm happy, continue", which goes on
 * to the downloads page.
 *
 * The PDF (gdd-pdf.js, structure 'pro') and the print stylesheet (css/gdd-pro.css) read the same model, so what is read here is
 * what is printed.
 */

import { h, frag, svg } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle, panel } from '../render/ui.js';
import { buildProDocument } from '../../gdd-pro.js';
import { artSvg, onColour, mix } from '../../gdd-pro-art.js';
import { missingSteps } from '../../design-record.js';
import { loadKits } from '../../style/kit-loader.js';
import { paintCover } from '../../gdd-cover-art.js';
import { ensureContrast } from '../../style/palette-logic.js';
import { recordFromState } from '../state.js';
import { describeMissing, detailedPanel } from './signoff.js';

export const docOf = (ctx) => {
  const { data, state, lib } = ctx;
  const d = state.design;
  /* The screen mock-ups need the UI kit code, loaded once; until it is, the section lists its elements and the page redraws when the kit arrives. */
  const kitLib = typeof window !== 'undefined' && window.KitLib ? window.KitLib : null;
  if (!kitLib && !ctx.kitAsked) {
    ctx.kitAsked = true;
    loadKits().then(() => ctx.actions.touchDesign(true)).catch(() => {});
  }
  return buildProDocument({ dataset: data, lib, record: recordFromState(state), edits: d.edits, authored: d.authored, signoff: d.signoff, ai: d.ai ? d.ai.data : null, kitLib, coverId: d.cover });
};

export function renderDocument(ctx) {
  const { data, state, actions } = ctx;
  const record = recordFromState(state);
  const missing = missingSteps(record, data);
  if (missing.length) {
    return frag(
      eyebrow('Design document'),
      pageTitle('A few things are still to choose'),
      lead('The design document needs every choice made before it can be put together.'),
      h('ul', { class: 'g-plain-list' }, ...missing.map((m) => h('li', {}, describeMissing(m, data, record)))),
      buttonRow([button({ label: 'Carry on', variant: 'primary', iconName: 'arrow', onClick: () => actions.continueDesign() })])
    );
  }
  const doc = docOf(ctx);
  const sheets = [coverSheet(doc)];
  doc.sections.forEach((s, i) => sheets.push(sectionSheet(ctx, doc, s, i + 2, doc.sections.length + 1)));

  return frag(
    eyebrow('Design document'),
    pageTitle(doc.meta.name === 'Untitled game' ? 'Your game design document' : doc.meta.name),
    lead('Read it through like a paper document. Ask for changes at the bottom, download it, then carry on.'),
    detailedPanel(ctx, record),
    coverPicker(ctx, doc),
    h('div', { class: 'gdd-paper', 'aria-label': 'Game design document', style: `--gdd-accent:${accentOf(doc)}` }, ...sheets),
    bottomBar(ctx, doc)
  );
}

/* ------------------------------------------ the sheets ------------------------------------------ */

function art(doc, label) {
  const holder = h('div', { class: 'gdd-art', role: 'img', 'aria-label': label });
  const s = artSvg(doc.cover.art, { title: label });
  const parsed = new DOMParser().parseFromString(s, 'image/svg+xml').documentElement;
  holder.append(document.importNode(parsed, true));
  return holder;
}

/** The palette's main colour as a heading colour that is readable on white paper (contrast 4.5 or better). */
const accentOf = (doc) => ensureContrast(doc.cover.theme.colours.a, '#ffffff', 4.5, 'darker');

/** A canvas painted with the game's own colours, filled in when the picture file arrives. */
function paintedArt(doc, pic, width, label) {
  const holder = h('div', { class: 'gdd-art', role: 'img', 'aria-label': label });
  paintCover(pic.src, doc.cover.tones, width).then((canvas) => {
    if (canvas) holder.append(canvas);
    else holder.append(document.importNode(new DOMParser().parseFromString(artSvg(doc.cover.art, { title: label }), 'image/svg+xml').documentElement, true));
  });
  return holder;
}

/** The Cover picker: every picture, painted with this game's colours; the automatic choice is marked. */
function coverPicker(ctx, doc) {
  const { state, actions } = ctx;
  const chosen = doc.cover.chosen;
  const item = (id, label, node) => h('button', { type: 'button', class: `gdd-cp${chosen === id ? ' is-on' : ''}`, 'aria-pressed': String(chosen === id), title: label, on: { click: () => actions.setCover(id === doc.cover.auto && !state.design.cover ? null : id) } }, node, h('span', {}, label));
  const thumbs = doc.cover.pieces.map((p) => item(p.id, `${p.label}${p.id === doc.cover.auto ? ' (automatic)' : ''}`, paintedArt(doc, p, 120, p.label)));
  const shapesThumb = h('div', { class: 'gdd-art', role: 'img', 'aria-label': 'Drawn shapes' });
  shapesThumb.append(document.importNode(new DOMParser().parseFromString(artSvg(doc.cover.art, { title: 'Drawn shapes' }), 'image/svg+xml').documentElement, true));
  return panel({
    eyebrowText: 'Cover',
    className: 'g-signoff-panel gdd-coverpick',
    children: [
      h('p', { class: 'g-meta-line' }, `Picked for you from your art style and game type, painted in your colours. ${doc.cover.pic ? `Now showing: ${doc.cover.pic.label}.` : 'Now showing: drawn shapes.'} Choose another and the PDF follows.`),
      h('div', { class: 'gdd-cp-row' }, ...thumbs, item('shapes', 'Drawn shapes', shapesThumb))
    ]
  });
}

function coverSheet(doc) {
  const { cover, meta } = doc;
  const c = cover.theme.colours;
  const ink = onColour(c.bg);
  const style = `--gdd-bg:${c.bg};--gdd-a:${c.a};--gdd-b:${c.b};--gdd-c:${c.c};--gdd-ink:${ink};--gdd-face:${cover.theme.screen};--gdd-soft:${mix(c.bg, ink, 0.7)}`;
  return h(
    'section',
    { class: 'gdd-sheet gdd-cover', style, id: 'gdd-cover' },
    cover.pic ? paintedArt(doc, cover.pic, 0, `Cover art for ${cover.name}`) : art(doc, `Cover art for ${cover.name}`),
    h(
      'div',
      { class: 'gdd-cover-text' },
      h('p', { class: 'gdd-cover-kicker' }, cover.eyebrow),
      h('h2', { class: `gdd-cover-title${cover.theme.upper ? ' is-upper' : ''}` }, cover.name),
      h('p', { class: 'gdd-cover-doc' }, cover.title),
      h('p', { class: 'gdd-cover-tag' }, cover.tagline),
      h('p', { class: 'gdd-cover-meta' }, `${meta.date} · ${doc.completeness.overall}% complete`)
    )
  );
}

function sectionSheet(ctx, doc, section, page, total) {
  const comp = doc.completeness.sections.find((s) => s.id === section.id);
  return h(
    'section',
    { class: `gdd-sheet gdd-page gdd-s-${section.id}`, id: `sec-${section.id}`, 'data-page': String(page) },
    h('header', { class: 'gdd-run' }, h('span', {}, doc.meta.name), h('span', {}, 'Game Design Document')),
    h(
      'div',
      { class: 'gdd-head' },
      h('span', { class: 'gdd-num' }, String(section.number).padStart(2, '0')),
      h('div', {}, h('h3', { class: 'gdd-h' }, section.title), section.lead ? h('p', { class: 'gdd-lead' }, section.lead) : null),
      comp ? chip(comp) : null
    ),
    ...section.blocks.map((b) => block(ctx, doc, b)),
    h('footer', { class: 'gdd-foot' }, h('span', {}, `${doc.meta.name} · ${doc.meta.version}`), h('span', {}, `${page} / ${total}`))
  );
}

/** The little "how close is this section" badge: a three-colour bar and a number. */
function chip(comp) {
  return h('div', { class: 'gdd-chip', title: `${comp.pct}% complete: ${comp.answers} from your answers, ${comp.rules} from rules, ${comp.ai} AI-drafted, ${comp.missing} missing` }, bar(comp), h('span', {}, `${comp.pct}%`));
}
function bar(p) {
  const n = p.answers + p.rules + p.ai + p.missing || 1;
  const seg = (cls, v) => (v ? h('i', { class: cls, style: `width:${(v / n) * 100}%` }) : null);
  return h('span', { class: 'gdd-bar', 'aria-hidden': 'true' }, seg('is-answers', p.answers), seg('is-ai', p.ai), seg('is-rules', p.rules), seg('is-missing', p.missing));
}

/* ------------------------------------------ blocks ------------------------------------------ */

function block(ctx, doc, b) {
  switch (b.type) {
    case 'para': return paraBlock(ctx, b);
    case 'facts': return h('div', { class: 'gdd-blk' }, titleOf(b), h('dl', { class: 'gdd-facts' }, ...(b.items || []).map((f) => h('div', {}, h('dt', {}, f.label), h('dd', {}, f.value || 'Not chosen')))));
    case 'titled': return h('div', { class: 'gdd-blk' }, titleOf(b), h('dl', { class: 'gdd-titled' }, ...(b.items || []).map((i) => h('div', {}, h('dt', {}, i.title), h('dd', {}, i.line)))));
    case 'cards': return h('div', { class: 'gdd-blk' }, titleOf(b), h('div', { class: 'gdd-cards' }, ...(b.items || []).map((i) => h('div', { class: 'gdd-card' }, h('strong', {}, i.title), h('span', {}, i.line)))));
    case 'list': return h('div', { class: 'gdd-blk' }, titleOf(b), h(b.ordered ? 'ol' : 'ul', { class: 'gdd-list' }, ...(b.items || []).map((i) => h('li', {}, typeof i === 'string' ? i : `${i.title || ''} ${i.line || ''}`))));
    case 'table': return tableBlock(b);
    case 'swatches': return h('div', { class: 'gdd-blk' }, titleOf({ title: 'Palette' }), h('div', { class: 'gdd-swatches' }, ...(b.items || []).map((s) => h('div', { class: 'gdd-swatch' }, h('span', { class: 'gdd-chipcolour', style: `background:${s.hex};color:${onColour(s.hex)}` }, s.hex), h('strong', {}, s.name), h('small', {}, s.use)))), b.rule ? h('p', { class: 'gdd-note' }, b.rule) : null);
    case 'fonts': return h('div', { class: 'gdd-blk' }, titleOf({ title: 'Type' }), h('div', { class: 'gdd-cards' }, ...(b.items || []).map((f) => h('div', { class: 'gdd-card' }, h('strong', {}, `${f.family} · ${f.voice}`), h('span', {}, `${f.why} ${f.rule}`)))));
    case 'loop': return loopBlock(b);
    case 'meter': return meterBlock(doc, b);
    case 'timeline': return timelineBlock(b);
    case 'classes': return classesBlock(b);
    case 'callout': return h('p', { class: 'gdd-callout' }, b.text);
    case 'mockups': return mockupsBlock(b);
    default: return null;
  }
}

function mockupsBlock(b) {
  return h('div', { class: 'gdd-blk gdd-mocks' }, ...(b.screens || []).map((s, i) => {
    const pic = h('div', { class: 'gdd-mock-pic', role: 'img', 'aria-label': `${s.title}: a mock-up with ${(s.callouts || []).length} numbered elements` });
    if (s.svg) pic.append(h('img', { src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s.svg)}`, alt: `${s.title} mock-up`, width: 1280, height: 720 })); else pic.append(h('p', { class: 'g-meta-line' }, 'The picture appears once the look has loaded.'));
    return h('figure', { class: 'gdd-mock' }, h('h4', { class: 'gdd-bt' }, `${i + 1}. ${s.title}`), pic, h('figcaption', {}, s.caption),
      h('ol', { class: 'gdd-mock-list' }, ...(s.callouts || []).map((c) => h('li', { value: c.n }, h('strong', {}, c.label), ` (${c.widget}): ${c.note}`))));
  }));
}

const titleOf = (b) => (b.title ? h('h4', { class: 'gdd-bt' }, b.title) : null);

function paraBlock(ctx, b) {
  const { state, actions } = ctx;
  const editing = b.editId && state.editingSection === b.editId;
  if (editing) {
    const area = h('textarea', { class: 'g-input gdd-edit', rows: '6', 'aria-label': `Rewrite ${b.title || 'this text'}` }, b.text);
    return h('div', { class: 'gdd-blk' }, titleOf(b), area, buttonRow([
      button({ label: 'Keep my text', variant: 'primary', onClick: () => actions.editSection(b.editId, area.value) }),
      button({ label: "Use Forge's text", variant: 'quiet', onClick: () => actions.editSection(b.editId, null) }),
      button({ label: 'Cancel', variant: 'quiet', onClick: () => actions.setEditing(null) })
    ]));
  }
  return h(
    'div',
    { class: `gdd-blk gdd-para${b.edited ? ' is-edited' : ''}` },
    titleOf(b),
    h('p', {}, b.text),
    h(
      'div',
      { class: 'gdd-tags' },
      b.aiDraft ? h('span', { class: 'gdd-tag is-ai', title: 'Written by an AI from your answers; not checked' }, 'AI draft') : null,
      b.edited ? h('span', { class: 'gdd-tag' }, 'Edited') : null,
      b.editId ? h('button', { class: 'gdd-editbtn', type: 'button', on: { click: () => actions.setEditing(b.editId) } }, 'Edit') : null
    )
  );
}

function tableBlock(b) {
  return h(
    'div',
    { class: 'gdd-blk' },
    titleOf(b),
    h('div', { class: 'gdd-tablewrap' }, h('table', { class: 'gdd-table' }, h('thead', {}, h('tr', {}, ...(b.head || []).map((c) => h('th', { scope: 'col' }, c)))), h('tbody', {}, ...(b.rows || []).map((r) => h('tr', {}, ...r.map((c, i) => h(i === 0 ? 'th' : 'td', i === 0 ? { scope: 'row' } : {}, String(c))))))))
  );
}

/** The loop as a diagram: the entry, a ring of steps with arrows, and the ways it ends. */
function loopBlock(b) {
  const steps = [b.entry, ...(b.steps || [])].filter(Boolean);
  const W = 640, cy = 70;
  const gap = (W - 40) / Math.max(1, steps.length);
  const node = (label, i) => {
    const x = 20 + gap * i + gap / 2;
    return svg('g', {}, svg('rect', { x: x - gap / 2 + 8, y: cy - 28, width: gap - 16, height: 56, rx: 12, class: 'gdd-ln' }), svg('text', { x, y: cy + 4, 'text-anchor': 'middle', class: 'gdd-lt' }, ...wrapSvg(label, gap - 28, x, cy + 4)));
  };
  const arrows = steps.slice(1).map((_, i) => { const x = 20 + gap * (i + 1); return svg('path', { d: `M ${x - 8} ${cy} h 16 m -5 -5 l 5 5 l -5 5`, class: 'gdd-la' }); });
  const back = svg('path', { d: `M ${20 + gap * steps.length - gap / 2} ${cy + 30} v 28 H ${20 + gap / 2} v -28`, class: 'gdd-la gdd-lb' });
  return h(
    'div',
    { class: 'gdd-blk' },
    titleOf(b),
    svg('svg', { viewBox: `0 0 ${W} 150`, class: 'gdd-loop', role: 'img', 'aria-label': `Core loop: ${steps.join(', then ')}` }, ...steps.map(node), ...arrows, back, svg('text', { x: W / 2, y: 128, 'text-anchor': 'middle', class: 'gdd-lt gdd-lsmall' }, 'then it starts again')),
    h('div', { class: 'gdd-outcomes' }, ...(b.outcomes || []).map((o) => h('div', {}, h('strong', {}, o.label), h('span', {}, o.detail))))
  );
}
function wrapSvg(label, width, x, y) {
  const words = String(label).split(/\s+/);
  const per = Math.max(8, Math.floor(width / 7));
  const lines = [];
  let cur = '';
  words.forEach((w) => { if ((cur + ' ' + w).trim().length > per && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); });
  if (cur) lines.push(cur);
  return lines.slice(0, 3).map((l, i, all) => svg('tspan', { x, dy: i === 0 ? `${-(all.length - 1) * 0.55}em` : '1.1em' }, l));
}

function meterBlock(doc, b) {
  const comp = doc.completeness;
  if (b.summary) {
    const s = (b.data && b.data.sum) || {};
    return h('div', { class: 'gdd-blk gdd-meter' }, titleOf(b), h('div', { class: 'gdd-bigbar' }, bar({ answers: s.answers, ai: s.ai, rules: s.rules, missing: s.missing })), h('p', { class: 'gdd-note' }, comp.line), legend());
  }
  return h('div', { class: 'gdd-blk gdd-meter' }, titleOf(b), ...comp.sections.map((s) => h('div', { class: 'gdd-mrow' }, h('span', {}, s.title), bar(s), h('b', {}, `${s.pct}%`))), legend());
}
const legend = () => h('p', { class: 'gdd-legend' }, h('i', { class: 'is-answers' }), ' your answers ', h('i', { class: 'is-ai' }), ' AI-drafted ', h('i', { class: 'is-rules' }), " Forge's rules ", h('i', { class: 'is-missing' }), ' missing');

function timelineBlock(b) {
  return h(
    'div',
    { class: 'gdd-blk' },
    titleOf(b),
    h('div', { class: 'gdd-timeline' }, ...b.items.map((p) => h('div', { class: 'gdd-trow' }, h('div', { class: 'gdd-tlabel' }, h('strong', {}, p.label), h('small', {}, p.when)), h('div', { class: 'gdd-track' }, h('i', { style: `left:${p.from * 100}%;width:${(p.to - p.from) * 100}%` })), h('p', { class: 'gdd-tdetail' }, p.detail))))
  );
}

const TIERS = [['core', 'Core: one of each'], ['systems', 'Systems'], ['factory', 'Factories (make the "many of")'], ['pool', 'Pools (reuse spawned things)'], ['data', 'Data and interfaces']];
function classesBlock(b) {
  return h(
    'div',
    { class: 'gdd-blk' },
    titleOf(b),
    h('div', { class: 'gdd-classes' }, ...TIERS.map(([id, label]) => {
      const items = b.classes.filter((c) => c.tier === id);
      return items.length ? h('div', { class: `gdd-tier is-${id}` }, h('span', { class: 'gdd-tierlabel' }, label), h('div', { class: 'gdd-nodes' }, ...items.map((c) => h('div', { class: 'gdd-node' }, h('strong', {}, c.name), h('small', {}, c.pattern))))) : null;
    })),
    h('p', { class: 'gdd-note' }, 'Read top to bottom: the manager owns the state, systems listen to it through events, factories make the content and pools reuse what is spawned.')
  );
}

/* ------------------------------------------ the foot of the page ------------------------------------------ */

function bottomBar(ctx, doc) {
  const { state, actions } = ctx;
  return h(
    'div',
    { class: 'gdd-bottom' },
    panel({
      eyebrowText: 'Download',
      className: 'g-signoff-panel',
      children: [
        h('p', { class: 'g-meta-line' }, 'The PDF is A4, with the cover, running header and page numbers. Print gives the same pages from your browser.'),
        buttonRow([
          button({ iconName: 'document', label: 'Download PDF', variant: 'secondary', onClick: () => actions.downloadPdf('pro') }),
          button({ iconName: 'document', label: 'Print or save from the browser', variant: 'quiet', onClick: () => window.print() })
        ])
      ]
    }),
    chatPanel(ctx, doc),
    panel({
      eyebrowText: 'All done?',
      className: 'g-signoff-panel g-signoff-final',
      children: [
        h('p', { class: 'g-meta-line' }, 'Happy with it? Carry on to the downloads.'),
        buttonRow([
          button({ label: "I'm happy, continue", variant: 'primary', iconName: 'check', isFinal: true, onClick: () => actions.approveDocument() })
        ])
      ]
    })
  );
}

function chatPanel(ctx, doc) {
  const { state, actions } = ctx;
  const chat = state.docChat || { messages: [], busy: false, log: [] };
  const input = h('textarea', { class: 'g-input gdd-chat-input', rows: '2', placeholder: 'Ask for a change, e.g. "make the pitch shorter" or "add a risk about scope"', 'aria-label': 'Ask for a change to the document' });
  const send = () => { const v = input.value.trim(); if (v && !chat.busy) actions.askDocEdit(v); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  return panel({
    eyebrowText: 'Ask for changes',
    className: 'g-signoff-panel gdd-chat',
    children: [
      h('p', { class: 'g-meta-line' }, 'Tell the AI what to change in the text. It shows what it changed, and you can undo it.'),
      h('div', { class: 'gdd-chat-log', role: 'log', 'aria-live': 'polite' }, ...chat.messages.map((m) => h('div', { class: `gdd-msg is-${m.role}` }, h('p', {}, m.text), ...(m.changes || []).map((c) => h('div', { class: 'gdd-diff' }, h('strong', {}, c.label), h('del', {}, c.before), h('ins', {}, c.after)))))),
      chat.busy ? h('p', { class: 'g-meta-line' }, 'Working on it…') : null,
      input,
      buttonRow([
        button({ label: chat.busy ? 'Working…' : 'Send', variant: 'secondary', disabled: chat.busy, onClick: send }),
        button({ label: 'Undo the last change', variant: 'quiet', disabled: !(chat.log || []).length, onClick: () => actions.undoDocEdit() })
      ])
    ]
  });
}
