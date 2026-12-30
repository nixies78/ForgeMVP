/**
 * gdd-pdf.js - the game design document as a PDF, in the browser and in Node.
 *
 * Reads the document model from gdd-document.js (`buildGddDocument`) and nothing else, so what the
 * sign-off page shows and what the PDF prints cannot disagree. Two structures:
 *
 *   full   a cover, one chapter per `doc.sections` entry (each on a new page), then a sign-off page
 *   brief  exactly one A4 page from `doc.cover` and `doc.brief`; it shrinks type and trims lists in fixed
 *          steps until it fits, and never overflows
 *
 * The writer is public/js/pdf-writer.js (the same one tools/gdds uses), so the rules in
 * support/gdd-export.md sections 5 and 6 hold here too: base-14 Helvetica only, WinAnsi encoding, one
 * operator per line, every block measured before it is drawn. Layout is done here first, page by page,
 * as a list of drawing calls; the writer then only paints. That is what lets the footer say "3 / 9" in a
 * single pass and lets a table repeat its head when it runs onto a new page.
 *
 * Text goes through `pdfText` once, on the way in: dashes, curly quotes, '›', the ellipsis and the
 * bullet become their WinAnsi bytes (0x96, 0x97, 0x91-0x94, 0x9B, 0x85, 0x95), '→' becomes '->', and
 * anything else outside WinAnsi is decomposed to its base letter or printed as '?', never as a control
 * character. Measuring and drawing then see the same string.
 *
 * No DOM, no network, no Node imports. Content streams use the writer's stored (uncompressed) deflate
 * unless a `deflate` function is passed in.
 */

import { buildPdf, measure, wrap } from './pdf-writer.js';

/* ------------------------------------ page geometry ------------------------------------ */

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const ML = 56;
const MR = 56;
const CW = PAGE_W - ML - MR;
const RIGHT = PAGE_W - MR;
const TOP = 56; /* first content line of a chapter's opening page */
const CONT_TOP = 72; /* first content line of a continuation page, below the running head */
const BOTTOM = 760; /* body copy stops here */
const FOOTER_RULE = 773;
const FOOTER_Y = 779;
const LIMIT = 800; /* the writer's own page-boundary check: the bottom of the footer band */

const C = {
  ink: '0.07 0.08 0.1',
  body: '0.2 0.22 0.25',
  muted: '0.42 0.45 0.49',
  faint: '0.64 0.67 0.7',
  rule: '0.84 0.86 0.88',
  panel: '0.955 0.96 0.967',
  panelEdge: '0.86 0.88 0.9',
  accent: '0.82 0.13 0.22', /* --fn-accent, darkened for ink */
  accentSoft: '0.988 0.925 0.93',
  tint: '1 0.95 0.8', /* a setting your answers changed */
  tintMark: '0.9 0.62 0.08',
  tintText: '0.6 0.38 0.02',
  dark: '0.09 0.1 0.12',
  onDark: '1 1 1',
  onDarkMuted: '0.7 0.73 0.77',
  highlight: '0.96 0.78 0.25'
};

const GAP = 18; /* between blocks */
const LABEL = { face: 'bold', size: 7.2, cs: 1, lead: 1.3, after: 6 };

/* ------------------------------------ text encoding ------------------------------------ */

const WINANSI = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87,
  0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91,
  0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98,
  0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f
};
/* Bytes 0x80-0x9F that WinAnsi defines. Text already encoded passes through unchanged, so encoding is
 * idempotent; the five undefined bytes (0x81, 0x8D, 0x8F, 0x90, 0x9D) are dropped. */
const WINANSI_BYTES = new Set(Object.values(WINANSI));
const FALLBACK = {
  0x2192: '->', 0x2190: '<-', 0x2194: '<->', 0x21d2: '=>', 0x2212: '-', 0x2010: '-', 0x2011: '-',
  0x2012: '-', 0x2015: '\u0097', 0x2043: '-', 0x2264: '<=', 0x2265: '>=', 0x2260: '!=', 0x2248: '~',
  0x2032: "'", 0x2033: '"', 0x2713: 'v', 0x2714: 'v', 0x2717: 'x', 0x2718: 'x', 0x25cf: '\u0095',
  0x2023: '\u0095', 0x25aa: '\u0095', 0x00a0: ' ', 0x202f: ' ', 0x2007: ' ', 0x2009: ' ', 0x200a: ' ',
  0x2002: ' ', 0x2003: ' ', 0x200b: '', 0x200c: '', 0x200d: '', 0xfeff: '', 0x2060: ''
};

/**
 * Text to the one-byte-per-character WinAnsi string the writer draws and measures.
 * Exported so tests (and the sign-off page, if it wants to) can see exactly what will print.
 */
export function pdfText(value) {
  let out = '';
  for (const ch of String(value === null || value === undefined ? '' : value)) {
    const code = ch.codePointAt(0);
    if (code === 0x0a) out += '\n';
    else if (code < 0x20 || code === 0x7f) out += code === 0x09 ? ' ' : '';
    else if (code >= 0x80 && code <= 0x9f) out += WINANSI_BYTES.has(code) ? ch : '';
    else if (code <= 0xff) out += ch;
    else if (WINANSI[code] !== undefined) out += String.fromCharCode(WINANSI[code]);
    else if (FALLBACK[code] !== undefined) out += FALLBACK[code];
    else {
      const base = ch.normalize('NFKD').replace(/\p{M}/gu, '');
      out += base && base !== ch && [...base].every((c) => c.codePointAt(0) <= 0xff || WINANSI[c.codePointAt(0)] !== undefined) ? pdfText(base) : '?';
    }
  }
  return out;
}

const cl = (s) => pdfText(s);
const caps = (s) => pdfText(String(s === null || s === undefined ? '' : s).toUpperCase());

/* ------------------------------------ drawing calls ------------------------------------ */

function newPage(kind, name) {
  return { kind, name, ops: [], runs: 0 };
}

/** One line of already-encoded text, top-anchored at `y`. */
function T(page, x, y, s, st) {
  if (!page || !s) return;
  page.runs += 1;
  const opts = { face: st.face || 'regular', size: st.size, colour: st.colour || C.body, charSpace: st.cs || 0, align: st.align || 'left' };
  if (st.right !== undefined) opts.right = st.right;
  page.ops.push((ctx) => ctx.text(x, y, s, opts));
}
const R = (page, x, y, w, h, colour) => page && page.ops.push((ctx) => ctx.rect(x, y, w, h, colour));
const SR = (page, x, y, w, h, colour, lw = 0.6) => page && page.ops.push((ctx) => ctx.stroke(x, y, w, h, colour, lw));
const IM = (page, key, x, y, w, h) => page && page.ops.push((ctx) => ctx.image(key, x, y, w, h));
const L = (page, x1, y1, x2, y2, colour, lw = 0.6) => page && page.ops.push((ctx) => ctx.line(x1, y1, x2, y2, colour, lw));
const RR = (page, x, y, w, h, r, o) => page && page.ops.push((ctx) => ctx.roundRect(x, y, w, h, r, o));

/**
 * Wrap styled segments into line objects: { text, face, size, colour, cs, h }. `h` is the line's
 * advance, so a block's height is the sum of its lines and a block can be split between any two.
 */
function lines(segs, width) {
  const out = [];
  for (const sg of segs) {
    if (!sg || sg.text === null || sg.text === undefined || sg.text === '') continue;
    const face = sg.face || 'regular';
    const cs = sg.cs || 0;
    const txt = sg.upper ? caps(sg.text) : cl(sg.text);
    const ls = wrap(txt, face, sg.size, width, cs);
    ls.forEach((t, i) => {
      out.push({ text: t, face, size: sg.size, colour: sg.colour, cs, h: sg.size * (sg.lead || 1.4) + (i === ls.length - 1 ? sg.after || 0 : 0) });
    });
  }
  return out;
}
const hOf = (ls) => ls.reduce((n, l) => n + l.h, 0);
function drawLines(page, x, y, ls, align = 'left', right) {
  let yy = y;
  for (const l of ls) {
    T(page, align === 'right' ? right : x, yy, l.text, { ...l, align, right: align === 'center' ? right : undefined });
    yy += l.h;
  }
  return yy;
}

function rgbOfHex(hex) {
  const m = String(hex || '').trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = Number.parseInt(h, 16);
  const f = (v) => Math.round((v / 255) * 1000) / 1000;
  return `${f((n >> 16) & 255)} ${f((n >> 8) & 255)} ${f(n & 255)}`;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function fmtDate(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(iso || '');
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] || m[2]} ${m[1]}`;
}
const pad2 = (n) => String(n).padStart(2, '0');

/* ------------------------------------ unit drawers ------------------------------------ */
/* Each takes `page` (or null to measure only), a position and a width, and returns its height. */

function labelLines(text, colour = C.accent, k = 1) {
  return lines([{ ...LABEL, size: LABEL.size * k, after: LABEL.after * k, text, upper: true, colour }], CW);
}

function factsStrip(page, x, y, width, items, k = 1) {
  if (!items || !items.length) return 0;
  let perRow = Math.min(5, items.length);
  while (perRow > 1 && width / perRow < 86) perRow -= 1;
  const cellW = width / perRow;
  let h = 0;
  for (let r = 0; r < items.length; r += perRow) {
    const row = items.slice(r, r + perRow).map((it) => ({
      label: lines([{ text: it.label, face: 'bold', size: 6.4 * k, cs: 0.8, upper: true, colour: C.muted, lead: 1.3, after: 3 * k }], cellW - 16),
      value: lines([{ text: it.value || '-', face: 'bold', size: 9.6 * k, colour: C.ink, lead: 1.3 }], cellW - 16)
    }));
    const cellH = 9 * k + Math.max(...row.map((c) => hOf(c.label) + hOf(c.value))) + 7 * k;
    row.forEach((c, i) => {
      const cx = x + i * cellW;
      R(page, cx, y + h, cellW, cellH, C.panel);
      SR(page, cx, y + h, cellW, cellH, C.panelEdge, 0.6);
      const yy = drawLines(page, cx + 8, y + h + 9 * k, c.label);
      drawLines(page, cx + 8, yy, c.value);
    });
    h += cellH;
  }
  return h;
}

function arrow(page, x1, x2, y, colour = C.muted) {
  L(page, x1, y, x2, y, colour, 0.9);
  L(page, x2 - 3.5, y - 3, x2, y, colour, 0.9);
  L(page, x2 - 3.5, y + 3, x2, y, colour, 0.9);
}

function loopChain(page, x, y, width, loop, k = 1) {
  const items = [{ start: true, label: 'Start', text: loop.entry }, ...(loop.steps || []).map((s, i) => ({ label: `Step ${i + 1}`, text: s }))].filter((it) => it.text);
  if (!items.length) return 0;
  const gap = 22;
  let perRow = items.length;
  while (perRow > 1 && (width - gap * (perRow - 1)) / perRow < 82) perRow -= 1;
  const boxW = (width - gap * (perRow - 1)) / perRow;
  let h = 0;
  for (let r = 0; r < items.length; r += perRow) {
    if (r) h += 10 * k;
    const row = items.slice(r, r + perRow).map((it) => ({
      it,
      ls: lines([
        { text: it.label, face: 'bold', size: 6.2 * k, cs: 1, upper: true, colour: it.start ? C.highlight : C.muted, lead: 1.3, after: 2 * k },
        { text: it.text, face: 'bold', size: 8.8 * k, colour: it.start ? C.onDark : C.ink, lead: 1.28 }
      ], boxW - 16)
    }));
    const boxH = 8 * k + Math.max(...row.map((b) => hOf(b.ls))) + 7 * k;
    row.forEach((b, i) => {
      const bx = x + i * (boxW + gap);
      if (b.it.start) R(page, bx, y + h, boxW, boxH, C.dark);
      else {
        R(page, bx, y + h, boxW, boxH, C.panel);
        SR(page, bx, y + h, boxW, boxH, C.panelEdge, 0.6);
      }
      drawLines(page, bx + 8, y + h + 8 * k, b.ls);
      if (i < row.length - 1) arrow(page, bx + boxW + 4, bx + boxW + gap - 4, y + h + boxH / 2);
    });
    h += boxH;
  }
  if ((loop.steps || []).length > 1) {
    const note = lines([{ text: `Then back to step 1: the steps repeat until the game is won or lost.`, face: 'italic', size: 8 * k, colour: C.muted, lead: 1.35 }], width);
    drawLines(page, x, y + h + 5 * k, note);
    h += 5 * k + hOf(note);
  }
  return h;
}

function outcomesRow(page, x, y, width, outcomes, k = 1) {
  if (!outcomes || !outcomes.length) return 0;
  const perRow = Math.min(3, outcomes.length);
  const gap = 10;
  const w = (width - gap * (perRow - 1)) / perRow;
  let h = 0;
  for (let r = 0; r < outcomes.length; r += perRow) {
    if (r) h += gap;
    const row = outcomes.slice(r, r + perRow).map((o) => ({
      win: /win|complete|endless|ongoing/i.test(o.label || ''),
      ls: lines([
        { text: o.label, face: 'bold', size: 7.4 * k, cs: 1, upper: true, colour: /win|complete|endless|ongoing/i.test(o.label || '') ? C.accent : C.ink, lead: 1.3, after: 2 * k },
        { text: o.detail, size: 9 * k, colour: C.body, lead: 1.35 }
      ], w - 22)
    }));
    const ch = 8 * k + Math.max(...row.map((c) => hOf(c.ls))) + 7 * k;
    row.forEach((c, i) => {
      const cx = x + i * (w + gap);
      R(page, cx, y + h, w, ch, c.win ? C.accentSoft : C.panel);
      R(page, cx, y + h, 3, ch, c.win ? C.accent : C.dark);
      drawLines(page, cx + 12, y + h + 8 * k, c.ls);
    });
    h += ch;
  }
  return h;
}

function cardsRow(page, x, y, width, items, cols, k = 1) {
  const gap = 10;
  const w = (width - gap * (cols - 1)) / cols;
  const cards = items.map((it) =>
    lines([
      { text: it.title, face: 'bold', size: 10 * k, colour: C.ink, lead: 1.25, after: 3 * k },
      { text: it.line, size: 8.8 * k, colour: C.body, lead: 1.4 }
    ], w - 20)
  );
  const ch = 12 * k + Math.max(...cards.map(hOf)) + 9 * k;
  cards.forEach((ls, i) => {
    const cx = x + i * (w + gap);
    R(page, cx, y, w, ch, C.panel);
    R(page, cx, y, w, 2.5, C.accent);
    drawLines(page, cx + 10, y + 12 * k, ls);
  });
  return ch;
}

function swatchRow(page, x, y, width, items, cols) {
  const gap = 12;
  const w = (width - gap * (cols - 1)) / cols;
  const chip = 54;
  const cells = items.map((it) => ({
    rgb: rgbOfHex(it.hex),
    ls: lines([
      { text: it.role, face: 'bold', size: 6.4, cs: 0.9, upper: true, colour: C.muted, lead: 1.3, after: 2 },
      { text: it.name, face: 'bold', size: 10, colour: C.ink, lead: 1.25 },
      { text: String(it.hex || '').toUpperCase(), face: 'mono', size: 8.2, colour: C.muted, lead: 1.35, after: 2 },
      { text: it.use, size: 8.6, colour: C.body, lead: 1.35 }
    ], w)
  }));
  const h = chip + 8 + Math.max(...cells.map((c) => hOf(c.ls)));
  cells.forEach((c, i) => {
    const cx = x + i * (w + gap);
    R(page, cx, y, w, chip, c.rgb || C.panel);
    SR(page, cx, y, w, chip, C.panelEdge, 0.5);
    drawLines(page, cx, y + chip + 8, c.ls);
  });
  return h;
}

function listItem(page, x, y, width, text, index, ordered) {
  const ls = lines([{ text, size: 9.6, colour: C.body, lead: 1.45 }], width - 20);
  if (ordered) T(page, x + 12, y, cl(`${index + 1}.`), { face: 'bold', size: 9.6, colour: C.accent, align: 'right', right: x + 12 });
  else R(page, x + 4, y + 3.6, 3.4, 3.4, C.accent);
  drawLines(page, x + 20, y, ls);
  return hOf(ls) + 4;
}

/* ------------------------------------ the flow ------------------------------------ */

/**
 * A chapter laid out down the page, breaking to continuation pages. `bottom` can be raised by the
 * caller so a chapter that would leave a nearly empty last page is re-laid with more on that page.
 */
class Flow {
  constructor(section, bottom, draft) {
    this.section = section;
    this.bottom = bottom;
    this.pages = [];
    this.open(true);
  }

  open(first) {
    const p = newPage(first ? 'chapter' : 'continued', `${pad2(this.section.number)} ${this.section.title}${first ? '' : ' (continued)'}`);
    this.pages.push(p);
    this.page = p;
    if (first) {
      this.y = TOP;
    } else {
      T(p, ML, 44, caps(`${pad2(this.section.number)}   ${this.section.title}`), { face: 'bold', size: 7, cs: 1, colour: C.muted });
      T(p, RIGHT, 44, caps('continued'), { face: 'regular', size: 7, cs: 1, colour: C.faint, align: 'right' });
      L(p, ML, 56, RIGHT, 56, C.rule, 0.6);
      this.y = CONT_TOP;
    }
    this.top = this.y;
  }

  get atTop() {
    return this.y <= this.top + 0.01;
  }

  get capacity() {
    return this.bottom - CONT_TOP;
  }

  fits(h) {
    return this.y + h <= this.bottom + 0.01;
  }

  /** Start a new page unless `h` fits here (or nothing has been placed on this page yet). */
  ensure(h) {
    if (!this.fits(h) && !this.atTop) this.open(false);
  }

  gap(n) {
    if (!this.atTop) this.y += n;
  }

  /** A unit that cannot split: measured, placed on this page or the next, drawn. */
  unit(drawer) {
    const h = drawer(null, this.y);
    this.ensure(h);
    drawer(this.page, this.y);
    this.y += h;
  }

  label(text, colour) {
    const ls = labelLines(text, colour);
    drawLines(this.page, ML, this.y, ls);
    this.y += hOf(ls);
  }

  /** A paragraph of line objects, split between lines, never leaving one line alone at either end. */
  para(ls, x = ML) {
    let i = 0;
    while (i < ls.length) {
      let h = 0;
      let k = i;
      while (k < ls.length && this.fits(h + ls[k].h)) {
        h += ls[k].h;
        k += 1;
      }
      if (k === ls.length) {
        drawLines(this.page, x, this.y, ls.slice(i));
        this.y += h;
        return;
      }
      if (k - i < 2 && !this.atTop) {
        this.open(false);
        continue;
      }
      if (ls.length - k === 1 && k - i >= 3) k -= 1;
      const part = ls.slice(i, k);
      drawLines(this.page, x, this.y, part);
      this.y += hOf(part);
      i = k;
      this.open(false);
    }
  }

  /**
   * Rows of cells (each cell a list of line objects), with an optional head repeated on every page the
   * rows reach and an optional label repeated as "... (continued)". A row taller than a page is split
   * between lines rather than cropped.
   */
  rows({ label, head, cols, rows, x0 = ML, width = CW, contLabel = label, keepWithLabel = 0 }) {
    const PT = 5.5;
    const PB = 5.5;
    const rowH = (row) => PT + Math.max(0, ...row.cells.map(hOf)) + PB;
    const headH = head ? PT + Math.max(...head.map(hOf)) + PB : 0;
    const labelH = label ? hOf(labelLines(label)) : 0;
    const drawHead = () => {
      if (!head) return;
      head.forEach((cell, i) => drawLines(this.page, x0 + cols[i].x + 6, this.y + PT, cell));
      this.y += headH;
      L(this.page, x0, this.y, x0 + width, this.y, C.ink, 0.9);
    };
    const drawRow = (row, cells) => {
      const h = PT + Math.max(0, ...cells.map(hOf)) + PB;
      if (row.tint) R(this.page, x0, this.y, width, h, row.tint);
      if (row.mark) R(this.page, x0, this.y, 2.5, h, row.mark);
      cells.forEach((cell, i) => drawLines(this.page, x0 + cols[i].x + 6, this.y + PT, cell));
      this.y += h;
      L(this.page, x0, this.y, x0 + width, this.y, C.rule, 0.5);
    };
    const breakPage = () => {
      this.open(false);
      if (contLabel) this.label(`${contLabel} (continued)`, C.muted);
      drawHead();
    };
    const first = rows.length ? Math.min(rowH(rows[0]), 80) : 0;
    this.ensure(keepWithLabel + labelH + headH + first);
    if (label) this.label(label);
    drawHead();
    for (const row of rows) {
      const h = rowH(row);
      if (this.fits(h)) {
        drawRow(row, row.cells);
        continue;
      }
      if (h <= this.capacity - headH - labelH) {
        breakPage();
        drawRow(row, row.cells);
        continue;
      }
      /* Taller than a page: split it between lines. */
      let rest = row.cells.map((c) => c.slice());
      while (rest.some((c) => c.length)) {
        const avail = this.bottom - this.y - PT - PB;
        const take = rest.map((c) => {
          let hh = 0;
          let n = 0;
          while (n < c.length && hh + c[n].h <= avail) hh += c[n++].h;
          return n;
        });
        const done = take.every((n, i) => n === rest[i].length);
        if (!done && Math.max(...take) < 2 && !this.atTop) {
          breakPage();
          continue;
        }
        drawRow(row, rest.map((c, i) => c.slice(0, take[i])));
        rest = rest.map((c, i) => c.slice(take[i]));
        if (rest.some((c) => c.length)) breakPage();
      }
    }
  }
}

/** Column positions for a table, from what is in each column. */
function tableCols(head, rows, width, size, weights = null) {
  const n = head.length || (rows[0] || []).length || 1;
  if (weights && weights.length === n) {
    let wx = 0;
    return weights.map((w) => { const col = { x: wx, w: w * width }; wx += w * width; return col; });
  }
  const natural = [];
  for (let i = 0; i < n; i += 1) {
    let w = measure(caps(head[i] || ''), 'bold', 6.8, 0.8);
    for (const r of rows) w = Math.max(w, measure(cl(r[i] || ''), i === 0 ? 'bold' : 'regular', size));
    natural.push(Math.max(60, Math.min(w + 14, width * 0.6)));
  }
  let ws;
  const sum = natural.reduce((a, b) => a + b, 0);
  if (sum <= width) {
    ws = natural.slice();
    ws[n - 1] += width - sum;
  } else {
    const share = width / n;
    const small = natural.filter((w) => w <= share).reduce((a, b) => a + b, 0);
    const big = natural.filter((w) => w > share).reduce((a, b) => a + b, 0);
    ws = natural.map((w) => (w <= share ? w : (w / big) * (width - small)));
  }
  let x = 0;
  return ws.map((w) => {
    const col = { x, w };
    x += w;
    return col;
  });
}

function headCells(head, cols) {
  return head.map((h, i) => lines([{ text: h, face: 'bold', size: 6.8, cs: 0.8, upper: true, colour: C.muted, lead: 1.3 }], cols[i].w - 12));
}

/* ------------------------------------ blocks ------------------------------------ */

/* Paragraphs the model leaves untitled but that read better with a label in print. */
const PARA_LABELS = { hook: 'The hook', audio: 'Audio' };

function renderBlock(flow, b) {
  const title = b.title || (b.type === 'para' && PARA_LABELS[b.editId]) || '';
  switch (b.type) {
    case 'para': {
      const ls = lines([{ text: b.text, size: 9.6, colour: C.body, lead: 1.45 }], CW);
      if (b.edited) ls.push(...lines([{ text: 'Rewritten by the creator on the sign-off page.', face: 'italic', size: 7.8, colour: C.muted, lead: 1.6 }], CW));
      else if (b.aiDraft) ls.push(...lines([{ text: 'AI draft. Check it before relying on it.', face: 'italic', size: 7.8, colour: C.muted, lead: 1.6 }], CW));
      if (title) {
        flow.ensure(hOf(labelLines(title)) + hOf(ls.slice(0, 2)));
        flow.label(title);
      } else flow.ensure(hOf(ls.slice(0, 2)));
      flow.para(ls);
      return;
    }
    case 'facts': {
      if (title) flow.ensure(hOf(labelLines(title)) + factsStrip(null, ML, 0, CW, b.items));
      if (title) flow.label(title);
      flow.unit((p, y) => factsStrip(p, ML, y, CW, b.items));
      return;
    }
    case 'loop': {
      const chainH = loopChain(null, ML, 0, CW, b);
      flow.ensure(hOf(labelLines('x')) + chainH);
      flow.label(title || 'Core loop');
      flow.unit((p, y) => loopChain(p, ML, y, CW, b));
      if ((b.outcomes || []).length) {
        flow.y += 10;
        flow.unit((p, y) => outcomesRow(p, ML, y, CW, b.outcomes));
      }
      return;
    }
    case 'cards': {
      const items = b.items || [];
      if (!items.length) return;
      const cols = items.length === 4 ? 2 : Math.min(3, items.length);
      const rows = [];
      for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
      flow.ensure((title ? hOf(labelLines(title)) : 0) + cardsRow(null, ML, 0, CW, rows[0], cols));
      if (title) flow.label(title);
      rows.forEach((row, i) => {
        if (i) flow.y += 10;
        flow.unit((p, y) => cardsRow(p, ML, y, CW, row, cols));
      });
      return;
    }
    case 'list': {
      const items = b.items || [];
      if (!items.length) return;
      flow.ensure((title ? hOf(labelLines(title)) : 0) + listItem(null, ML, 0, CW, items[0], 0, b.ordered));
      if (title) flow.label(title);
      items.forEach((it, i) => flow.unit((p, y) => listItem(p, ML, y, CW, it, i, b.ordered)));
      return;
    }
    case 'titled': {
      const items = b.items || [];
      if (!items.length) return;
      const cols = [{ x: 0, w: 150 }, { x: 150, w: CW - 150 }];
      flow.rows({
        label: title,
        cols,
        rows: items.map((it) => ({
          cells: [
            lines([{ text: it.title, face: 'bold', size: 9.4, colour: C.ink, lead: 1.35 }], cols[0].w - 12),
            lines([{ text: it.line, size: 9.4, colour: C.body, lead: 1.4 }], cols[1].w - 12)
          ]
        }))
      });
      return;
    }
    case 'table': {
      const head = b.head || [];
      const rows = b.rows || [];
      if (!rows.length) return;
      const cols = tableCols(head, rows, CW, 9.2, b.weights);
      flow.rows({
        label: title || 'Table',
        head: head.length ? headCells(head, cols) : null,
        cols,
        rows: rows.map((r) => ({
          cells: cols.map((c, i) => lines([{ text: r[i] === undefined ? '' : r[i], face: i === 0 ? (b.monoFirst ? 'monoBold' : 'bold') : 'regular', size: i === 0 && b.monoFirst ? 7.8 : 9.2, colour: i === 0 ? C.ink : C.body, lead: 1.4 }], c.w - 12))
        }))
      });
      return;
    }
    case 'swatches': {
      const items = b.items || [];
      if (!items.length) return;
      const cols = 3;
      const rows = [];
      for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
      flow.ensure(hOf(labelLines('x')) + swatchRow(null, ML, 0, CW, rows[0], cols));
      flow.label(title || 'Palette');
      rows.forEach((row, i) => {
        if (i) flow.y += 14;
        flow.unit((p, y) => swatchRow(p, ML, y, CW, row, cols));
      });
      if (b.rule) {
        flow.y += 10;
        flow.para(lines([{ text: b.rule, size: 9.6, colour: C.body, lead: 1.45 }], CW));
      }
      return;
    }
    case 'fonts': {
      const items = b.items || [];
      if (!items.length) return;
      const cols = [{ x: 0, w: 150 }, { x: 150, w: CW - 150 }];
      flow.rows({
        label: title || 'Type',
        cols,
        rows: items.map((it) => ({
          cells: [
            lines([
              { text: it.voice, face: 'bold', size: 6.6, cs: 0.9, upper: true, colour: C.muted, lead: 1.3, after: 2 },
              { text: it.family, face: 'bold', size: 12, colour: C.ink, lead: 1.25, after: 1 },
              { text: it.licence ? `Licence: ${it.licence}` : '', size: 7.6, colour: C.muted, lead: 1.35 }
            ], cols[0].w - 12),
            lines([
              { text: it.why, size: 9.4, colour: C.body, lead: 1.4, after: 2 },
              { text: it.rule ? `Use: ${it.rule}` : '', face: 'italic', size: 9, colour: C.muted, lead: 1.4 }
            ], cols[1].w - 12)
          ]
        }))
      });
      return;
    }
    case 'meter': {
      const data = b.data || {};
      if (b.summary) {
        const sum = data.sum || {};
        flow.ensure(hOf(labelLines('x')) + 40);
        flow.label(title || 'How complete is it');
        flow.unit((p, y) => {
          meterBar(p, ML, y, CW, 9, sum);
          const note = lines([{ text: data.line || '', size: 8.6, colour: C.body, lead: 1.4 }], CW);
          drawLines(p, ML, y + 14, note);
          return 14 + hOf(note);
        });
        return;
      }
      flow.ensure(hOf(labelLines('x')) + 30);
      flow.label(title || 'How complete is each section');
      (data.items || []).forEach((it) => {
        flow.unit((p, y) => {
          T(p, ML, y, cl(it.title), { size: 8.6, colour: C.ink });
          meterBar(p, ML + 230, y + 1, CW - 230 - 34, 7, it);
          T(p, RIGHT, y, cl(`${it.pct}%`), { face: 'bold', size: 8.6, colour: C.ink, align: 'right' });
          return 17;
        });
      });
      flow.unit((p, y) => {
        legendRow(p, ML, y + 4);
        return 20;
      });
      return;
    }
    case 'timeline': {
      flow.ensure(hOf(labelLines('x')) + 60);
      flow.label(title || 'Timeline');
      const trackX = ML + 170;
      const trackW = CW - 170;
      (b.items || []).forEach((it) => {
        const detail = lines([{ text: it.detail, face: 'italic', size: 8, colour: C.muted, lead: 1.35 }], CW - 170);
        const head = lines([{ text: it.label, face: 'bold', size: 9, colour: C.ink, lead: 1.3 }, { text: it.when, size: 7.6, colour: C.muted, lead: 1.3 }], 160);
        const h = Math.max(hOf(head), 18 + hOf(detail)) + 8;
        flow.unit((p, y) => {
          drawLines(p, ML, y, head);
          R(p, trackX, y + 2, trackW, 9, C.panel);
          R(p, trackX + it.from * trackW, y + 2, Math.max(4, (it.to - it.from) * trackW), 9, C.accent);
          drawLines(p, trackX, y + 16, detail);
          return h;
        });
      });
      return;
    }
    case 'classes': {
      const TIERS = [['core', 'Core: one of each'], ['systems', 'Systems'], ['factory', 'Factories (make the "many of")'], ['pool', 'Pools (reuse spawned things)'], ['data', 'Data and interfaces']];
      flow.ensure(hOf(labelLines('x')) + 90);
      flow.label(title || 'System diagram');
      TIERS.forEach(([id, label], ti) => {
        const items = (b.classes || []).filter((c) => c.tier === id);
        if (!items.length) return;
        const cols = Math.min(3, items.length);
        const gap = 8;
        const w = (CW - gap * (cols - 1)) / cols;
        const rows = [];
        for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
        flow.unit((p, y) => {
          T(p, ML, y, caps(label), { face: 'bold', size: 6.6, cs: 1, colour: C.muted });
          let yy = y + 11;
          rows.forEach((row) => {
            const boxes = row.map((c) => ({ c, ls: lines([{ text: c.name, face: 'monoBold', size: 7.6, colour: C.ink, lead: 1.3 }, { text: c.pattern, size: 7.2, colour: C.muted, lead: 1.3 }], w - 12) }));
            const bh = Math.max(...boxes.map((x) => hOf(x.ls))) + 10;
            boxes.forEach((x, i) => {
              const bx = ML + i * (w + gap);
              R(p, bx, yy, w, bh, id === 'core' ? C.dark : C.panel);
              SR(p, bx, yy, w, bh, id === 'core' ? C.dark : C.panelEdge, 0.6);
              if (id === 'core') x.ls.forEach((l) => { l.colour = l.face === 'monoBold' ? C.onDark : C.onDarkMuted; });
              drawLines(p, bx + 6, yy + 5, x.ls);
            });
            yy += bh + 6;
          });
          if (TIERS.slice(ti + 1).some(([nid]) => (b.classes || []).some((c) => c.tier === nid))) {
            L(p, ML + CW / 2, yy - 4, ML + CW / 2, yy + 5, C.muted, 0.9);
            L(p, ML + CW / 2 - 3, yy + 2, ML + CW / 2, yy + 5.5, C.muted, 0.9);
            L(p, ML + CW / 2 + 3, yy + 2, ML + CW / 2, yy + 5.5, C.muted, 0.9);
            yy += 8;
          }
          return yy - y;
        });
      });
      return;
    }
    case 'mockups': {
      const imgH = Math.round((CW * 9) / 16);
      (b.screens || []).forEach((sc, si) => {
        const cap = lines([{ text: sc.caption || '', face: 'italic', size: 8.4, colour: C.body, lead: 1.4 }], CW);
        flow.ensure(imgH + hOf(cap) + 60);
        flow.label(`${si + 1}. ${sc.title}`);
        flow.unit((p, y) => {
          const key = `Mock${sc.id}`;
          if (IMAGES[key]) {
            IM(p, key, ML, y, CW, imgH);
            SR(p, ML, y, CW, imgH, C.panelEdge, 0.6);
          } else {
            R(p, ML, y, CW, imgH, C.panel);
            SR(p, ML, y, CW, imgH, C.panelEdge, 0.6);
            const t1 = cl(sc.title);
            const t2 = cl('Picture not drawn here. The numbered elements are listed below.');
            T(p, ML + (CW - measure(t1, 'bold', 12)) / 2, y + imgH / 2 - 8, t1, { face: 'bold', size: 12, colour: C.muted });
            T(p, ML + (CW - measure(t2, 'italic', 8)) / 2, y + imgH / 2 + 8, t2, { face: 'italic', size: 8, colour: C.muted });
          }
          return imgH + 6;
        });
        flow.para(cap);
        (sc.callouts || []).forEach((c) => {
          const ls = lines([{ text: `${c.n}.  ${c.label}`, face: 'bold', size: 8.8, colour: C.ink, lead: 1.35 }, { text: `${c.widget}. ${c.note}`, size: 8.2, colour: C.body, lead: 1.35 }], CW - 14);
          flow.unit((p, y) => { drawLines(p, ML + 14, y, ls); return hOf(ls) + 3; });
        });
        flow.gap(GAP);
      });
      return;
    }
    case 'pictures': {
      /* Up to three across, each its own shape, its name under it. */
      const items = b.items || [];
      const n = Math.max(b.plain && !b.wide ? 2 : 1, Math.min(3, items.length));
      const w = (CW - 10 * (n - 1)) / n;
      const pic = (x) => { const im = IMAGES[x.key]; return im ? Math.round((w * im.height) / im.width) : 40; };
      const cap = (x) => lines([{ text: x.label, face: 'bold', size: 8.8, colour: C.ink, lead: 1.4 }, ...(x.line ? [{ text: x.line, size: 7.8, colour: C.body, lead: 1.35 }] : [])], w);
      const tall = Math.max(...items.map((x) => pic(x) + hOf(cap(x)))) + 8;
      flow.ensure((title ? hOf(labelLines(title)) : 0) + tall);
      if (title) flow.label(title);
      flow.unit((p, y) => {
        items.forEach((x, i) => {
          const left = ML + i * (w + 10);
          const high = pic(x);
          if (IMAGES[x.key]) IM(p, x.key, left, y, w, high);
          SR(p, left, y, w, high, C.panelEdge, 0.6);
          drawLines(p, left, y + high + 5, cap(x));
        });
        return tall;
      });
      if (b.note) flow.para(lines([{ text: b.note, face: 'italic', size: 8.2, colour: C.muted, lead: 1.4 }], CW));
      return;
    }
    case 'callout': {
      const ls = lines([{ text: b.text, face: 'italic', size: 8.6, colour: C.body, lead: 1.45 }], CW - 20);
      flow.unit((p, y) => {
        R(p, ML, y, CW, hOf(ls) + 14, C.panel);
        R(p, ML, y, 3, hOf(ls) + 14, C.accent);
        drawLines(p, ML + 12, y + 7, ls);
        return hOf(ls) + 14;
      });
      return;
    }
    case 'devices':
      renderDevices(flow, b);
      return;
    case 'question':
      renderQuestion(flow, b);
      return;
    default: {
      /* A block type this renderer does not know yet: print its text rather than drop it. */
      const text = b.text || (b.items || []).map((it) => (typeof it === 'string' ? it : it.title || it.name || '')).join(' / ');
      if (!text) return;
      if (title) flow.label(title);
      flow.para(lines([{ text, size: 9.6, colour: C.body, lead: 1.45 }], CW));
    }
  }
}

function renderDevices(flow, b) {
  const phases = b.phases || [];
  const anyChanged = phases.some((ph) => ph.devices.some((d) => (d.settings || []).some((s) => s.changed)));
  const legend = lines([{ text: anyChanged ? 'Highlighted settings are the ones your answers changed. The rest are the catalogue\'s advice for this game type.' : 'None of your answers changed a setting, so every value here is the catalogue\'s advice for this game type.', size: 8.4, colour: C.muted, lead: 1.4 }], CW - 22);
  flow.unit((p, y) => {
    if (anyChanged) {
      R(p, ML, y + 1, 14, 9, C.tint);
      R(p, ML, y + 1, 2.5, 9, C.tintMark);
    } else R(p, ML + 4, y + 3, 4, 4, C.faint);
    drawLines(p, ML + 22, y, legend);
    return hOf(legend);
  });
  const SX = ML + 12;
  const SW = CW - 12;
  const cols = [{ x: 0, w: 148 }, { x: 148, w: SW - 148 }];
  const settingRows = (d) =>
    (d.settings || []).map((s) => ({
      tint: s.changed ? C.tint : null,
      mark: s.changed ? C.tintMark : null,
      cells: [
        lines([
          { text: s.name, face: 'bold', size: 8.4, colour: C.ink, lead: 1.35 },
          s.changed ? { text: 'Changed by your answers', face: 'bold', size: 5.8, cs: 0.7, upper: true, colour: C.tintText, lead: 1.5 } : null
        ], cols[0].w - 12),
        lines([{ text: s.text || '-', size: 8.4, colour: C.body, lead: 1.4 }], cols[1].w - 12)
      ]
    }));
  const devHead = (d) => lines([
    { text: d.name, face: 'bold', size: 10.5, colour: C.ink, lead: 1.3 },
    { text: d.purpose, size: 8.8, colour: C.body, lead: 1.4 }
  ], CW);
  phases.forEach((ph, pi) => {
    flow.gap(pi ? 26 : 16);
    const head = lines([
      { text: `Phase ${pi + 1}`, face: 'bold', size: 7, cs: 1, upper: true, colour: C.accent, lead: 1.3, after: 1 },
      { text: ph.label, face: 'bold', size: 14, colour: C.ink, lead: 1.2, after: 1 },
      { text: ph.blurb, face: 'italic', size: 8.8, colour: C.muted, lead: 1.4, after: 2 }
    ], CW);
    const first = ph.devices[0];
    const firstH = first ? 10 + hOf(devHead(first)) + 4 + (first.settings && first.settings.length ? 5.5 + hOf(settingRows(first)[0].cells[1]) + 5.5 : 0) : 0;
    flow.ensure(hOf(head) + 4 + firstH);
    drawLines(flow.page, ML, flow.y, head);
    L(flow.page, ML, flow.y + hOf(head) + 2, RIGHT, flow.y + hOf(head) + 2, C.ink, 0.9);
    flow.y += hOf(head) + 4;
    ph.devices.forEach((d) => {
      flow.gap(10);
      const dh = devHead(d);
      const rows = settingRows(d);
      flow.ensure(hOf(dh) + 4 + (rows.length ? 11 + hOf(rows[0].cells[1]) : 0));
      drawLines(flow.page, ML, flow.y, dh);
      flow.y += hOf(dh) + 3;
      if (rows.length) flow.rows({ cols, rows, x0: SX, width: SW, contLabel: d.name });
    });
  });
}

function renderQuestion(flow, b) {
  const answered = Boolean(b.text);
  const lab = labelLines(answered ? "The creator's answer" : 'For the creator to answer');
  const prompt = lines([{ text: b.prompt, face: 'bold', size: 11, colour: C.ink, lead: 1.35 }], CW - 14);
  if (!answered) {
    const RULES = 4;
    const STEP = 24;
    const hint = lines([{ text: 'Answer in your own words before signing off.', face: 'italic', size: 7.8, colour: C.muted, lead: 1.4 }], CW);
    flow.unit((p, y) => {
      drawLines(p, ML, y, lab);
      const py = y + hOf(lab);
      R(p, ML, py, 2.5, hOf(prompt) - 3, C.accent);
      drawLines(p, ML + 12, py, prompt);
      let yy = py + hOf(prompt) + 2;
      for (let i = 1; i <= RULES; i += 1) L(p, ML, yy + i * STEP, RIGHT, yy + i * STEP, C.faint, 0.5);
      yy += RULES * STEP + 6;
      drawLines(p, ML, yy, hint);
      return yy + hOf(hint) - y;
    });
    return;
  }
  const answer = lines([{ text: b.text, size: 9.6, colour: C.body, lead: 1.45 }], CW - 12);
  flow.ensure(hOf(lab) + hOf(prompt) + 4 + hOf(answer.slice(0, 2)));
  drawLines(flow.page, ML, flow.y, lab);
  flow.y += hOf(lab);
  R(flow.page, ML, flow.y, 2.5, hOf(prompt) - 3, C.accent);
  drawLines(flow.page, ML + 12, flow.y, prompt);
  flow.y += hOf(prompt) + 4;
  flow.para(answer, ML + 12);
}

/* ------------------------------------ pages ------------------------------------ */

function chapterOpener(flow, section) {
  const p = flow.page;
  let y = TOP;
  T(p, ML, y, cl(pad2(section.number)), { face: 'bold', size: 34, colour: C.accent });
  y += 44;
  const title = lines([{ text: section.title, face: 'bold', size: 26, colour: C.ink, lead: 1.15 }], CW);
  y = drawLines(p, ML, y, title) + 6;
  L(p, ML, y, RIGHT, y, C.ink, 1.4);
  y += 16;
  if (section.lead) {
    const lead = lines([{ text: section.lead, size: 12, colour: C.body, lead: 1.42 }], CW * 0.92);
    y = drawLines(p, ML, y, lead) + 8;
  }
  flow.y = y;
  flow.top = y; /* a block placed straight after the opener needs no gap above it */
}

function layoutSection(section, bottom) {
  const flow = new Flow(section, bottom);
  chapterOpener(flow, section);
  const blocks = section.blocks || [];
  if (!blocks.length) {
    flow.para(lines([{ text: 'Nothing for this chapter yet: the content library has no material for the choices in this design.', face: 'italic', size: 9.6, colour: C.muted, lead: 1.45 }], CW));
  }
  blocks.forEach((b) => {
    flow.gap(GAP);
    renderBlock(flow, b);
  });
  return flow.pages;
}

/** Lay a chapter out; if its last page would be nearly empty, re-lay it with shorter pages before it. */
function layoutSectionBalanced(section) {
  let best = null;
  for (let cut = 0; cut <= 300; cut += 40) {
    const pages = layoutSection(section, BOTTOM - cut);
    if (!best) best = pages;
    if (pages.length === 1 || pages[pages.length - 1].runs >= 10) return pages;
  }
  return best;
}

function titleLines(name, width, sizes, colour, maxLines) {
  for (const size of sizes) {
    const ls = lines([{ text: name, face: 'bold', size, colour, lead: 1.06 }], width);
    const words = cl(name).split(/\s+/).filter(Boolean);
    const unbroken = words.every((w) => measure(w, 'bold', size) <= width);
    if (ls.length <= maxLines && unbroken) return ls;
  }
  return lines([{ text: name, face: 'bold', size: sizes[sizes.length - 1], colour, lead: 1.06 }], width);
}

function coverPage(doc) {
  const p = newPage('cover', 'Cover');
  const { meta, cover } = doc;
  const PANEL = 520;
  R(p, 0, 0, PAGE_W, PANEL, C.dark);
  T(p, ML, 60, caps('Game Design Document'), { face: 'bold', size: 7.6, cs: 1.4, colour: C.onDarkMuted });
  T(p, RIGHT, 60, caps(`${meta.version}  ·  ${fmtDate(meta.date)}`), { face: 'regular', size: 7.6, cs: 1.2, colour: C.onDarkMuted, align: 'right' });
  R(p, ML, 80, 28, 3, C.accent);
  const title = titleLines(cover.name || meta.name, CW, [56, 48, 42, 36, 30, 26], C.onDark, 3);
  const titleY = PANEL - 52 - hOf(title);
  drawLines(p, ML, titleY, title);
  if (cover.eyebrow) {
    const eb = lines([{ text: cover.eyebrow, face: 'bold', size: 8.4, cs: 1.4, upper: true, colour: C.highlight, lead: 1.4 }], CW);
    drawLines(p, ML, titleY - 14 - hOf(eb), eb);
  }
  factsStrip(p, ML, PANEL + 30, CW, cover.facts || []);
  const strap = lines([{ text: cover.strapline, size: 20, colour: C.ink, lead: 1.25 }], CW * 0.88);
  const status = meta.status === 'signed'
    ? `Signed off by ${meta.signedBy || 'the creator'}${meta.signedOn ? ` on ${fmtDate(meta.signedOn)}` : ''}`
    : 'Draft — not yet signed off';
  const st = lines([{ text: status, face: 'bold', size: 7.4, cs: 1, upper: true, colour: meta.status === 'signed' ? C.muted : C.accent, lead: 1.3 }], CW);
  const stY = BOTTOM - hOf(st);
  const strapY = stY - 22 - hOf(strap);
  R(p, ML, strapY - 18, 32, 3, C.accent);
  drawLines(p, ML, strapY, strap);
  drawLines(p, ML, stY, st);
  return p;
}

let IMAGES = {};

function signoffPage(doc, contents) {
  const { meta } = doc;
  const signed = meta.status === 'signed';
  const section = { number: contents.length + 1, title: 'Sign-off' };
  const flow = new Flow(section, BOTTOM);
  const p = flow.page;
  let y = TOP;
  T(p, ML, y, caps(signed ? 'Signed' : 'Not yet signed'), { face: 'bold', size: 9, cs: 1.4, colour: C.accent });
  y += 20;
  y = drawLines(p, ML, y, lines([{ text: 'Sign-off', face: 'bold', size: 26, colour: C.ink, lead: 1.15 }], CW)) + 6;
  L(p, ML, y, RIGHT, y, C.ink, 1.4);
  y += 16;
  const intro = signed
    ? `${meta.signedBy || 'The creator'} signed this document off as the plan to build. Anything that changes after this point belongs in a new version, so the copy in hand always matches what was agreed.`
    : 'This is a draft. Nobody has signed it off yet, so any of it may still change. Sign below once every chapter reads as the plan you mean to build.';
  y = drawLines(p, ML, y, lines([{ text: intro, size: 11, colour: C.body, lead: 1.45 }], CW * 0.92)) + 18;

  /* the sign-off box */
  const cells = [
    { label: 'Signed off by', value: meta.signedBy, w: CW * 0.5 },
    { label: 'Date', value: meta.signedOn ? fmtDate(meta.signedOn) : '', w: CW * 0.28 },
    { label: 'Version', value: signed ? meta.version : '', w: CW * 0.22 }
  ];
  const BOX = 78;
  R(p, ML, y, CW, BOX, signed ? C.panel : '1 1 1');
  SR(p, ML, y, CW, BOX, C.ink, 0.9);
  let cx = ML;
  cells.forEach((c, i) => {
    if (i) L(p, cx, y, cx, y + BOX, C.ink, 0.6);
    T(p, cx + 12, y + 12, caps(c.label), { face: 'bold', size: 7, cs: 1, colour: C.muted });
    if (signed && c.value) {
      const v = lines([{ text: c.value, face: 'bold', size: 14, colour: C.ink, lead: 1.2 }], c.w - 24);
      drawLines(p, cx + 12, y + 32, v.slice(0, 2));
    } else {
      L(p, cx + 12, y + BOX - 18, cx + c.w - 12, y + BOX - 18, C.muted, 0.6);
    }
    cx += c.w;
  });
  y += BOX + 8;
  if (!signed) {
    T(p, ML, y, cl('Sign with your name, the date, and the version you are agreeing to (v1 for the first).'), { face: 'italic', size: 8, colour: C.muted });
    y += 14;
  }
  if (meta.editedCount) {
    T(p, ML, y, cl(`${meta.editedCount} ${meta.editedCount === 1 ? 'paragraph was' : 'paragraphs were'} rewritten by the creator before sign-off.`), { face: 'italic', size: 8, colour: C.muted });
    y += 14;
  }
  flow.y = y + 22;
  flow.top = flow.y;

  /* what this version contains */
  const cols = [{ x: 0, w: 44 }, { x: 44, w: CW - 44 - 70 }, { x: CW - 70, w: 70 }];
  flow.rows({
    label: 'In this version',
    head: headCells(['No.', 'Chapter', 'Page'], cols),
    cols,
    rows: contents.map((c) => ({
      cells: [
        lines([{ text: pad2(c.number), face: 'bold', size: 9.4, colour: C.accent, lead: 1.4 }], cols[0].w - 12),
        lines([{ text: c.title, size: 9.4, colour: C.ink, lead: 1.4 }], cols[1].w - 12),
        lines([{ text: String(c.page), size: 9.4, colour: C.body, lead: 1.4 }], cols[2].w - 12)
      ]
    }))
  });
  const missing = (meta.missing || []).map((m) => (typeof m === 'string' ? m : m.title || m.label || m.id || '')).filter(Boolean);
  if (missing.length) {
    flow.gap(GAP);
    flow.ensure(40);
    flow.label('Still to write');
    missing.forEach((m, i) => flow.unit((pg, yy) => listItem(pg, ML, yy, CW, m, i, false)));
  }
  return flow.pages;
}

/* ------------------------------------ the brief ------------------------------------ */

const BRIEF_LEVELS = [
  { k: 1, devices: 8 },
  { k: 0.95, devices: 8 },
  { k: 0.9, devices: 8 },
  { k: 0.85, devices: 6 },
  { k: 0.8, devices: 6 },
  { k: 0.75, devices: 4 },
  { k: 0.7, devices: 4, sentences: 3 },
  { k: 0.66, devices: 3, sentences: 2 }
];

function sentences(text, n) {
  if (!n) return text;
  const parts = String(text || '').match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [];
  if (parts.length <= n) return text;
  return `${parts.slice(0, n).join('').trim()} …`;
}

function briefPage(doc, level) {
  const { k } = level;
  const p = newPage('brief', 'Brief');
  const { meta, cover, brief } = doc;

  /* masthead: measured first, so the band is painted before the text on it */
  let y = 46;
  const top = y;
  y += 22;
  const eb = cover.eyebrow ? lines([{ text: cover.eyebrow, face: 'bold', size: 7.8, cs: 1.3, upper: true, colour: C.highlight, lead: 1.4, after: 4 }], CW) : [];
  const title = titleLines(cover.name || meta.name, CW, [34, 30, 26, 22].map((s) => s * Math.max(k, 0.85)), C.onDark, 2);
  const strap = lines([{ text: cover.strapline, size: 12 * k, colour: C.onDarkMuted, lead: 1.35 }], CW);
  const bandH = y + hOf(eb) + hOf(title) + 6 + hOf(strap) + 20;
  R(p, 0, 0, PAGE_W, bandH, C.dark);
  R(p, 0, bandH, PAGE_W, 3, C.accent);
  T(p, ML, top, caps('One-page brief'), { face: 'bold', size: 7.4, cs: 1.4, colour: C.onDarkMuted });
  T(p, RIGHT, top, caps(`${meta.version}  ·  ${fmtDate(meta.date)}`), { face: 'regular', size: 7.4, cs: 1.2, colour: C.onDarkMuted, align: 'right' });
  y = drawLines(p, ML, y, eb);
  y = drawLines(p, ML, y, title) + 6;
  drawLines(p, ML, y, strap);
  y = bandH + 22 * k;

  y += factsStrip(p, ML, y, CW, cover.facts || [], k) + 16 * k;

  const section = (label, h) => {
    const ls = labelLines(label, C.accent, k);
    drawLines(p, ML, y, ls);
    y += hOf(ls);
    return h;
  };
  const para = (text) => {
    const ls = lines([{ text, size: 9.8 * k, colour: C.body, lead: 1.45 }], CW);
    y = drawLines(p, ML, y, ls) + 14 * k;
  };
  if (brief.whatItIs) {
    section('What it is');
    para(sentences(brief.whatItIs, level.sentences && level.sentences + 1));
  }
  if (brief.hook) {
    section('The hook');
    para(sentences(brief.hook, level.sentences));
  }
  if (brief.loop) {
    section('The core loop');
    y += loopChain(p, ML, y, CW, brief.loop, k);
    if ((brief.loop.outcomes || []).length) y += 8 * k + outcomesRow(p, ML, y + 8 * k, CW, brief.loop.outcomes, k);
    y += 16 * k;
  }
  const pillars = brief.pillars || [];
  if (pillars.length) {
    section(pillars.length === 3 ? 'The three pillars' : 'The pillars');
    const cols = Math.min(3, pillars.length);
    for (let i = 0; i < pillars.length; i += cols) {
      if (i) y += 8 * k;
      y += cardsRow(p, ML, y, CW, pillars.slice(i, i + cols), cols, k);
    }
    y += 16 * k;
  }

  /* the build and its size */
  const gap = 12;
  const leftW = (CW - gap) * 0.68;
  const rightW = CW - gap - leftW;
  const shown = (brief.firstDevices || []).slice(0, level.devices);
  const more = Math.max(0, (brief.deviceCount || 0) - shown.length);
  const names = shown.join('  ·  ') + (more ? `  ·  and ${more} more` : '');
  const left = lines([
    { text: 'The build', face: 'bold', size: 6.6 * k, cs: 1, upper: true, colour: C.muted, lead: 1.3, after: 3 * k },
    { text: `${brief.deviceCount || 0} devices`, face: 'bold', size: 18 * k, colour: C.accent, lead: 1.15, after: 2 * k },
    { text: shown.length ? `Starting with ${names}` : '', size: 8.8 * k, colour: C.body, lead: 1.4 }
  ], leftW - 20);
  const right = lines([
    { text: 'Rough size', face: 'bold', size: 6.6 * k, cs: 1, upper: true, colour: C.muted, lead: 1.3, after: 3 * k },
    { text: brief.scope || 'Not estimated', face: 'bold', size: 18 * k, colour: C.ink, lead: 1.15, after: 2 * k },
    { text: meta.status === 'signed' ? `Signed off by ${meta.signedBy}` : 'Draft, not yet signed off', size: 8.8 * k, colour: C.body, lead: 1.4 }
  ], rightW - 20);
  const boxH = 10 * k + Math.max(hOf(left), hOf(right)) + 8 * k;
  R(p, ML, y, leftW, boxH, C.panel);
  SR(p, ML, y, leftW, boxH, C.panelEdge, 0.6);
  R(p, ML + leftW + gap, y, rightW, boxH, C.panel);
  SR(p, ML + leftW + gap, y, rightW, boxH, C.panelEdge, 0.6);
  drawLines(p, ML + 10, y + 10 * k, left);
  drawLines(p, ML + leftW + gap + 10, y + 10 * k, right);
  y += boxH;
  p.bottomY = y;
  return p;
}

/* ------------------------------------ furniture ------------------------------------ */

/* ------------------------------------ the finished document (structure 'pro') ------------------------------------ */

const METER = { answers: '0.1 0.1 0.12', ai: '0.93 0.62 0.1', rules: '0.62 0.65 0.7', missing: '0.93 0.94 0.95' };

/** A segmented bar: your answers, AI draft, Forge's rules, missing. `parts` counts or shares, any scale. */
function meterBar(page, x, y, width, height, parts) {
  const total = (parts.answers || 0) + (parts.ai || 0) + (parts.rules || 0) + (parts.missing || 0) || 1;
  let cx = x;
  ['answers', 'ai', 'rules', 'missing'].forEach((k) => {
    const w = ((parts[k] || 0) / total) * width;
    if (w > 0) R(page, cx, y, w, height, METER[k]);
    cx += w;
  });
  SR(page, x, y, width, height, C.panelEdge, 0.5);
}

function legendRow(page, x, y) {
  let cx = x;
  [['answers', 'Your answers'], ['ai', 'AI-drafted'], ['rules', "Forge's rules"], ['missing', 'Missing']].forEach(([k, label]) => {
    R(page, cx, y + 1, 7, 7, METER[k]);
    SR(page, cx, y + 1, 7, 7, C.panelEdge, 0.4);
    T(page, cx + 10, y, cl(label), { size: 7.4, colour: C.muted });
    cx += 14 + measure(cl(label), 'regular', 7.4) + 10;
  });
}

const darkenForInk = (hex) => {
  const rgb = rgbOfHex(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb.split(' ').map(Number);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const k = lum > 0.5 ? 0.55 : 1;
  return [r, g, b].map((v) => Math.round(v * k * 1000) / 1000).join(' ');
};

/** The cover: the game's own picture, its name in the middle, "Game Design Document" under it, in the category's type face. */
function proCover(doc) {
  const p = newPage('cover', 'Cover');
  const { cover, meta } = doc;
  const th = cover.theme;
  const col = th.colours;
  const bg = rgbOfHex(col.bg) || C.dark;
  const lum = (hex) => { const [r, g, b] = (rgbOfHex(hex) || '0 0 0').split(' ').map(Number); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ink = lum(col.bg) > 0.55 ? '0.08 0.09 0.1' : '1 1 1';
  const soft = lum(col.bg) > 0.55 ? '0.3 0.32 0.36' : '0.78 0.8 0.84';
  R(p, 0, 0, PAGE_W, PAGE_H, bg);
  /* the picture: the generated artwork painted in the game's colours (a JPEG handed in), else a square slice of drawn shapes, cut at 470pt */
  const size = PAGE_W;
  const oy = 40;
  p.ops.push((ctx) => ctx.clipStart(0, 0, PAGE_W, PAGE_H));
  if (IMAGES.Cover) IM(p, 'Cover', 0, 0, PAGE_W, Math.round((PAGE_W * IMAGES.Cover.height) / IMAGES.Cover.width));
  else (cover.art || []).forEach((sh) => {
    const c = rgbOfHex(sh.c);
    if (!c) return;
    if (sh.k === 'rect') R(p, sh.x * size, oy + sh.y * size, sh.w * size, sh.h * size, c);
    else if (sh.k === 'disc') p.ops.push((ctx) => ctx.disc(sh.x * size, oy + sh.y * size, sh.r * size, c));
    else if (sh.k === 'poly') p.ops.push((ctx) => ctx.poly(sh.pts.map(([x, y]) => [x * size, oy + y * size]), c));
  });
  p.ops.push((ctx) => ctx.clipEnd());
  /* the lower part is a solid field so the title always reads */
  R(p, 0, 470, PAGE_W, PAGE_H - 470, bg);
  const face = th.pdf || 'bold';
  const sub = face.startsWith('serif') ? 'serifItalic' : face.startsWith('mono') ? 'mono' : 'italic';
  const centre = (text, y, st) => { const w = measure(text, st.face, st.size, st.cs || 0); T(p, (PAGE_W - w) / 2, y, text, st); };
  const name = th.upper ? caps(cover.name || meta.name) : cl(cover.name || meta.name);
  let size1 = 46;
  let ls = [];
  for (const sz of [50, 44, 38, 32, 26, 22]) {
    size1 = sz;
    ls = wrap(name, face, sz, CW, 0);
    if (ls.length <= 2 && ls.every((l) => measure(l, face, sz) <= CW)) break;
  }
  let y = 512;
  R(p, PAGE_W / 2 - 24, y - 20, 48, 3, darkenForInk(col.a) ? rgbOfHex(col.a) : C.accent);
  if (IMAGES.CoverLogo) {
    const k = Math.min(300 / IMAGES.CoverLogo.width, 106 / IMAGES.CoverLogo.height), w = IMAGES.CoverLogo.width * k, h = IMAGES.CoverLogo.height * k;
    IM(p, 'CoverLogo', (PAGE_W - w) / 2, y - 6, w, h);
    y += h + 8;
  } else ls.slice(0, 2).forEach((l) => { centre(l, y, { face, size: size1, colour: ink }); y += size1 * 1.12; });
  y += 14;
  centre(caps(cover.title), y, { face: 'bold', size: 11, cs: 3, colour: rgbOfHex(col.c) || ink });
  y += 28;
  centre(cl(cover.tagline), y, { face: sub, size: 13, colour: soft });
  y += 44;
  const strap = wrap(cl(cover.strapline || ''), 'regular', 10, CW * 0.8, 0);
  strap.slice(0, 2).forEach((l) => { centre(l, y, { size: 10, colour: soft }); y += 14; });
  centre(caps(cover.eyebrow || ''), 770, { face: 'bold', size: 7.4, cs: 1.4, colour: soft });
  centre(cl(fmtDate(meta.date)), 786, { size: 7.4, colour: soft });
  return p;
}

function footer(page, doc, label, n, total) {
  const { meta } = doc;
  L(page, ML, FOOTER_RULE, RIGHT, FOOTER_RULE, C.rule, 0.6);
  const num = cl(`${n} / ${total}`);
  const avail = CW - measure(num, 'bold', 7.4) - 24;
  let name = cl(meta.name);
  const tail = cl(` · ${label} · ${meta.version}`);
  while (name.length > 1 && measure(name + tail, 'regular', 7.4) > avail) name = `${name.slice(0, -2).trimEnd()}\u0085`;
  T(page, ML, FOOTER_Y, name + tail, { size: 7.4, colour: C.muted });
  T(page, RIGHT, FOOTER_Y, num, { face: 'bold', size: 7.4, colour: C.muted, align: 'right' });
}

function draftLabel(page) {
  const text = caps('Draft · not signed off');
  const size = 6.6;
  const cs = 1;
  const w = measure(text, 'bold', size, cs) + 16;
  RR(page, RIGHT - w, 20, w, 15, 3, { fill: C.accent });
  T(page, RIGHT - 8, 24.2, text, { face: 'bold', size, cs, colour: '1 1 1', align: 'right' });
}

/* ------------------------------------ entry points ------------------------------------ */

/**
 * Lay out and write the PDF. Returns the writer's result: { bytes (Uint8Array), pageCount, overflow,
 * notes }. `overflow` is empty unless something could not be placed, which the tests assert never
 * happens for the sample designs.
 */
export function buildGddPdf(doc, { structure = 'full', deflate, images = {} } = {}) {
  IMAGES = images || {};
  if (!doc || !doc.meta || !doc.cover) throw new Error('renderGddPdf: expected a document from buildGddDocument');
  const draft = doc.meta.status !== 'signed' && structure !== 'pro';
  let pages;
  let label;
  if (structure === 'brief') {
    label = 'One-page brief';
    let page = null;
    for (const level of BRIEF_LEVELS) {
      page = briefPage(doc, level);
      if (page.bottomY <= BOTTOM) break;
    }
    pages = [page];
  } else if (structure === 'full') {
    label = 'Game Design Document';
    pages = [coverPage(doc)];
    const contents = [];
    for (const section of doc.sections || []) {
      contents.push({ number: section.number, title: section.title, page: pages.length + 1 });
      pages.push(...layoutSectionBalanced(section));
    }
    pages.push(...signoffPage(doc, contents));
  } else if (structure === 'pro') {
    label = 'Game Design Document';
    pages = [proCover(doc)];
    const contents = [];
    const savedAccent = C.accent;
    const accent = darkenForInk(doc.cover.theme && doc.cover.theme.colours && doc.cover.theme.colours.a);
    if (accent) C.accent = accent;
    try {
      for (const section of doc.sections || []) {
        contents.push({ number: section.number, title: section.title, page: pages.length + 1 });
        pages.push(...layoutSectionBalanced(section));
      }
    } finally {
      C.accent = savedAccent;
    }
  } else {
    throw new Error(`renderGddPdf: unknown structure "${structure}" (expected "full", "pro" or "brief")`);
  }

  const total = pages.length;
  pages.forEach((p, i) => {
    if (p.kind === 'cover' && structure === 'pro') return;
    footer(p, doc, label, i + 1, total);
    if (draft) draftLabel(p);
  });

  const date = /^\d{4}-\d{2}-\d{2}/.test(String(doc.meta.date || '')) ? new Date(`${String(doc.meta.date).slice(0, 10)}T00:00:00Z`) : new Date();
  return buildPdf({
    title: cl(`${doc.meta.name} - ${label}`),
    author: cl(doc.meta.signedBy || ''),
    subject: cl(doc.cover.strapline || ''),
    keywords: cl([doc.meta.typeLabel, doc.meta.categoryLabel, doc.meta.version].filter(Boolean).join(', ')),
    creator: 'Forge',
    creationDate: date,
    ...(deflate ? { deflate } : {}),
    images: IMAGES,
    pages: pages.map((p) => ({
      name: p.name,
      width: PAGE_W,
      height: PAGE_H,
      limit: LIMIT,
      draw: (ctx) => p.ops.forEach((op) => op(ctx))
    }))
  });
}

/** How many pages each chapter of a 'pro' document takes: { exec: 1, ... } (the executive summary must stay one page). */
export function proPageMap(doc) {
  const out = {};
  const savedAccent = C.accent;
  try {
    for (const section of doc.sections || []) out[section.id] = layoutSectionBalanced(section).length;
  } finally {
    C.accent = savedAccent;
  }
  return out;
}

/** The PDF bytes for a document: `structure` is 'full' (the whole GDD) or 'brief' (one page). */
export function renderGddPdf(doc, { structure = 'full', deflate, images = {} } = {}) {
  return buildGddPdf(doc, { structure, deflate, images }).bytes;
}

/** "Dust-Sheets-GDD-v1.pdf", "Dust-Sheets-brief-v1.pdf", or "-Draft" before sign-off. */
export function pdfFileName(doc, structure = 'full') {
  const slug = (s) =>
    String(s || '')
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  const meta = (doc && doc.meta) || {};
  const name = slug(meta.name) || 'Untitled-game';
  const version = slug(meta.version) || 'Draft';
  return `${name}-${structure === 'brief' ? 'brief' : 'GDD'}-${version}.pdf`;
}
