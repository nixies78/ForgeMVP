/**
 * architecture/expr.js - the small expression language links, rules and command effects use (v0.7, v0.8).
 *
 * One grammar for link conditions (`if.test`), computed fields (`expr`) and field maps (`map`):
 *   numbers, 'strings', true, false, null, [lists]
 *   event.<field>            a field of the event that fired the link
 *   row.<field>              the current row when the link sends once per player, team or data row (forEach)
 *   Data.<field>             a field of a piece of data with one row (game-keyed)
 *   Data[key].<field>        the row whose first field is key; Data[k1][k2] narrows by the second field too
 *   + - * / %   == != < <= > >=   and or not   x in [list]
 *   count(x) sum(x) min(..) max(..) floor(x) ceil(x) round(x) abs(x) if(cond, a, b) random() has(list, x)
 *   exists(x)  startsWith(text, prefix)  hasTag(entityId, 'Tag')   (hasTag reads the core Tags data)
 *   v0.8: default(x, d)  where(Data, 'field', value)  addTo(list, x)  removeFrom(list, x)  hasAll(list, items)
 *   v0.9: append(list, x) (keeps repeats)  removeOne(list, x)  take(list, n)  drop(list, n)  concat(a, b, ..)
 *         first(list)  mostCommon(list) (null when the top is tied)  countOf(list, x)  whereIn(Data, 'field', list)
 *         top(Data, 'field') (the row with the highest field)
 *   v1.0: '' counts as empty in default() and exists().  nextId('prefix') (a fresh id from a counter, never reused)
 *         pick(list, 'weightField', n) (n entries by weight, using random())  shuffle(list) (an order from random())
 *         repeatEach(Data, 'valueField', 'countField') (each value as many times as its count)  keys(map)  values(map)
 *         grid cells are 'x,y' strings with y = 0 the top row: shift(cells, dx, dy)  overlaps(a, b)
 *         outside(cells, width, height)  dropDistance(piece, cells, height)  fullLines(cells, width)
 *         clearLines(cells, lines) (removes those rows and moves the rows above down)  rotate(cells, 'cw' | 'ccw') (about the first cell)
 *         without(list, other) (the items not in other)  whereHas(Data, 'listField', value) (rows whose list holds value)
 *         pairs(a, b) (every [x, y]; read them as item[0] and item[1])
 *   v1.0: Data[key] matches the data's declared key fields in order (the first field when it declares none).
 *   v0.8: names given by "let" (computed in order, each may use the ones before), and in a command effect
 *         cmd.<field> (the command), old.<field> (the row before) and row.<field> (the row after).
 * There are no loops and no assignment, so an expression always finishes. parse() returns a tree; refsOf() lists
 * what it reads (for the checker); evaluate() runs it against a sample state (for the dry run).
 */

export const FUNCTIONS = ['count', 'sum', 'min', 'max', 'floor', 'ceil', 'round', 'abs', 'if', 'random', 'has', 'exists', 'startsWith', 'hasTag', 'default', 'where', 'addTo', 'removeFrom', 'hasAll',
  'append', 'removeOne', 'take', 'drop', 'concat', 'first', 'mostCommon', 'countOf', 'whereIn', 'top',
  'nextId', 'pick', 'shuffle', 'repeatEach', 'keys', 'values', 'shift', 'overlaps', 'outside', 'dropDistance', 'fullLines', 'clearLines', 'without', 'whereHas', 'pairs', 'rotate',
  'roll', 'chance', 'hasItems', 'after', 'footprintAt', 'corners'];
const WORDS = new Set(['and', 'or', 'not', 'in', 'true', 'false', 'null']);

function tokenize(src) {
  const out = [];
  let i = 0;
  const s = String(src);
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i += 1; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] || ''))) {
      let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j += 1;
      out.push({ t: 'num', v: Number(s.slice(i, j)) }); i = j; continue;
    }
    if (c === '\'' || c === '"') {
      let j = i + 1; while (j < s.length && s[j] !== c) j += 1;
      if (j >= s.length) throw new Error(`unclosed string at ${i}`);
      out.push({ t: 'str', v: s.slice(i + 1, j) }); i = j + 1; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i; while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j += 1;
      const w = s.slice(i, j);
      out.push(WORDS.has(w) ? { t: 'kw', v: w } : { t: 'id', v: w }); i = j; continue;
    }
    const two = s.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '&&', '||'].includes(two)) { out.push({ t: 'op', v: two === '&&' ? 'and' : two === '||' ? 'or' : two }); i += 2; continue; }
    if ('+-*/%<>()[],.!'.includes(c)) { out.push({ t: 'op', v: c === '!' ? 'not' : c }); i += 1; continue; }
    throw new Error(`unexpected "${c}" at ${i}`);
  }
  return out;
}

/** Parse an expression into a tree. Throws Error with a readable message on bad input. */
export function parse(src) {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const is = (v) => toks[p] && (toks[p].v === v) && (toks[p].t === 'op' || toks[p].t === 'kw');
  const take = (v) => { if (!is(v)) throw new Error(`expected "${v}"${toks[p] ? ` but found "${toks[p].v}"` : ' at the end'}`); p += 1; };
  const bin = (next, ops) => () => {
    let left = next();
    while (toks[p] && ops.includes(toks[p].v) && (toks[p].t === 'op' || toks[p].t === 'kw')) { const op = toks[p].v; p += 1; left = { k: 'bin', op, a: left, b: next() }; }
    return left;
  };
  const primary = () => {
    const t = peek();
    if (!t) throw new Error('the expression ends too early');
    if (t.t === 'num' || t.t === 'str') { p += 1; return { k: 'lit', v: t.v }; }
    if (t.t === 'kw' && ['true', 'false', 'null'].includes(t.v)) { p += 1; return { k: 'lit', v: t.v === 'null' ? null : t.v === 'true' }; }
    if (is('(')) { take('('); const e = expr(); take(')'); return e; }
    if (is('[')) { take('['); const items = []; if (!is(']')) { items.push(expr()); while (is(',')) { take(','); items.push(expr()); } } take(']'); return { k: 'list', items }; }
    if (t.t === 'id') {
      p += 1;
      if (is('(')) {
        if (!FUNCTIONS.includes(t.v)) throw new Error(`there is no function called ${t.v}`);
        take('('); const args = []; if (!is(')')) { args.push(expr()); while (is(',')) { take(','); args.push(expr()); } } take(')');
        return { k: 'call', fn: t.v, args };
      }
      return { k: 'name', v: t.v };
    }
    throw new Error(`unexpected "${t.v}"`);
  };
  const postfix = () => {
    let e = primary();
    for (;;) {
      if (is('.')) { take('.'); const f = peek(); if (!f || f.t !== 'id') throw new Error('expected a field name after "."'); p += 1; e = { k: 'field', of: e, f: f.v }; } else if (is('[')) { take('['); const key = expr(); take(']'); e = { k: 'index', of: e, key }; } else return e;
    }
  };
  const unary = () => { if (is('-')) { take('-'); return { k: 'neg', a: unary() }; } return postfix(); };
  const mul = bin(unary, ['*', '/', '%']);
  const add = bin(mul, ['+', '-']);
  const cmp = () => { const a = add(); if (toks[p] && ['==', '!=', '<', '<=', '>', '>=', 'in'].includes(toks[p].v)) { const op = toks[p].v; p += 1; return { k: 'bin', op, a, b: add() }; } return a; };
  const not = () => { if (is('not')) { take('not'); return { k: 'not', a: not() }; } return cmp(); };
  const and = bin(not, ['and']);
  const expr = bin(and, ['or']);
  const tree = expr();
  if (p < toks.length) throw new Error(`unexpected "${toks[p].v}" after the end`);
  return tree;
}

/**
 * What an expression reads: [{ head, field, indexed }], where head is 'event', 'row' or a data id, and field the
 * first field read after any [key] lookups (null when none, as in count(Data)).
 */
export function refsOf(tree) {
  const out = [];
  const chain = (n) => { // unwind field/index chains down to a name
    const steps = [];
    let x = n;
    while (x.k === 'field' || x.k === 'index') { steps.unshift(x); x = x.of; }
    return { root: x, steps };
  };
  const walk = (n) => {
    if (!n || typeof n !== 'object') return;
    if (n.k === 'field' || n.k === 'index' || n.k === 'name') {
      const { root, steps } = chain(n);
      if (root.k === 'name') {
        const firstField = steps.find((s) => s.k === 'field');
        out.push({ head: root.v, field: firstField ? firstField.f : null, indexed: steps.some((s) => s.k === 'index') });
      } else walk(root);
      steps.filter((s) => s.k === 'index').forEach((s) => walk(s.key));
      return;
    }
    ['a', 'b', 'key'].forEach((k) => walk(n[k]));
    (n.args || []).forEach(walk);
    (n.items || []).forEach(walk);
  };
  walk(tree);
  return out;
}

/* ------------------------------------------------------------------ evaluation (the dry run) */

const firstField = (row) => Object.keys(row || {})[0];
class Rows { constructor(rows, id) { this.rows = rows; this.id = id; } }
const isEmpty = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
const cellOf = (c) => String(c).split(',').map(Number);
const cellText = (x, y) => `${x},${y}`;
/** v1.0: a number from 0 to 1 for the i-th draw, spread from one random() value. */
const drawAt = (r, i) => ((Number(r) || 0) + i * 0.6180339887) % 1;

/**
 * Evaluate a tree. ctx = { event: {...}, row: {...}, vars: { name: value }, state: { DataId: [rows] or {row} }, random: 0..1 }.
 * vars hold let names and, in a command effect, cmd and old; they win over data of the same name. ctx.dataIds names
 * the data the model has: one the sample leaves out reads as empty instead of failing.
 * Data rows are matched by [key] against their first field, then their second field, and so on.
 * v1.0: ctx.keys(dataId) gives a data's declared key fields; [key] matches those in order. ctx.nextId(prefix) makes ids.
 */
export function evaluate(tree, ctx) {
  const state = ctx.state || {};
  const rowsOf = (id) => { const v = state[id]; return new Rows(Array.isArray(v) ? v : v ? [v] : [], id); };
  const val = (x) => (x instanceof Rows ? (x.rows.length === 1 ? x.rows[0] : x.rows) : x);
  const ev = (n) => {
    switch (n.k) {
      case 'lit': return n.v;
      case 'list': return n.items.map((i) => val(ev(i)));
      case 'name':
        if (n.v === 'event') return ctx.event || {};
        if (n.v === 'row') return ctx.row || {};
        if (ctx.vars && n.v in ctx.vars) return ctx.vars[n.v];
        if (n.v in state) return rowsOf(n.v);
        if (n.v === 'cmd' || n.v === 'old') return {};
        if (ctx.dataIds && ctx.dataIds.has(n.v)) return new Rows([], n.v); // known data the sample leaves out is empty
        throw new Error(`${n.v} is not event, row, a let name or data in this sample`);
      case 'index': {
        const of = ev(n.of);
        const key = val(ev(n.key));
        if (!(of instanceof Rows)) { if (Array.isArray(of)) return of[key]; return of == null ? undefined : of[key]; }
        const depth = of.depth || 0;
        const declared = of.id && ctx.keys ? ctx.keys(of.id) : null;
        const rows = declared && depth < declared.length ? of.rows.filter((r) => r[declared[depth]] === key)
          : of.rows.filter((r) => Object.values(r)[depth] === key || (depth === 0 && r[firstField(r)] === key));
        const out = new Rows(rows, of.id); out.depth = depth + 1; return out;
      }
      case 'field': {
        const of = ev(n.of);
        if (of instanceof Rows) {
          if (of.rows.length === 0) return undefined;
          if (of.rows.length === 1) return of.rows[0][n.f];
          return of.rows.map((r) => r[n.f]);
        }
        if (Array.isArray(of)) return of.map((r) => (r == null ? undefined : r[n.f]));
        return of == null ? undefined : of[n.f];
      }
      case 'neg': return -val(ev(n.a));
      case 'not': return !val(ev(n.a));
      case 'bin': {
        if (n.op === 'and') return val(ev(n.a)) && val(ev(n.b));
        if (n.op === 'or') return val(ev(n.a)) || val(ev(n.b));
        const a = val(ev(n.a));
        const b = val(ev(n.b));
        switch (n.op) {
          case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return a / b; case '%': return a % b;
          case '==': return a === b; case '!=': return a !== b; case '<': return a < b; case '<=': return a <= b; case '>': return a > b; case '>=': return a >= b;
          case 'in': return Array.isArray(b) && b.includes(a);
          default: throw new Error(`unknown operator ${n.op}`);
        }
      }
      case 'call': {
        if (n.fn === 'if') return val(ev(n.args[0])) ? val(ev(n.args[1])) : val(ev(n.args[2]));
        if (n.fn === 'random') return ctx.random ?? 0.5;
        if (n.fn === 'default') { const v = val(ev(n.args[0])); return isEmpty(v) ? val(ev(n.args[1])) : v; }
        const args = n.args.map((x) => ev(x));
        const list = (x) => (x instanceof Rows ? x.rows : Array.isArray(x) ? x : x == null ? [] : [x]);
        switch (n.fn) {
          case 'count': return list(args[0]).length;
          case 'sum': return list(args[0]).reduce((s, x) => s + Number(x || 0), 0);
          case 'min': return Math.min(...args.flatMap((x) => list(val(x))));
          case 'max': return Math.max(...args.flatMap((x) => list(val(x))));
          case 'floor': return Math.floor(val(args[0])); case 'ceil': return Math.ceil(val(args[0]));
          case 'round': return Math.round(val(args[0])); case 'abs': return Math.abs(val(args[0]));
          case 'has': return list(val(args[0])).includes(val(args[1]));
          case 'exists': { const v = args[0]; if (v instanceof Rows) return v.rows.length > 0; if (Array.isArray(v)) return v.length > 0; return v != null && v !== ''; }
          case 'startsWith': return String(val(args[0]) ?? '').startsWith(String(val(args[1])));
          case 'hasTag': { const id = val(args[0]); const t = val(args[1]); return [].concat(state.Tags || []).some((r) => (r.entityId === id) && [].concat(r.tags || r.tag || []).includes(t)); }
          case 'where': { const f = val(args[1]); const want = val(args[2]); const rows = list(args[0]).filter((r) => r && r[f] === want); return new Rows(rows); }
          case 'addTo': { const l = list(val(args[0])); const x = val(args[1]); return l.includes(x) ? l : [...l, x]; }
          case 'hasAll': { const have = list(val(args[0])); return list(val(args[1])).every((x) => have.includes(x)); }
          case 'removeFrom': { const x = val(args[1]); return list(val(args[0])).filter((y) => y !== x); }
          case 'append': return [...list(val(args[0])), val(args[1])];
          case 'removeOne': { const l = [...list(val(args[0]))]; const i = l.indexOf(val(args[1])); if (i >= 0) l.splice(i, 1); return l; }
          case 'take': return list(val(args[0])).slice(0, Math.max(0, Number(val(args[1])) || 0));
          case 'drop': return list(val(args[0])).slice(Math.max(0, Number(val(args[1])) || 0));
          case 'concat': return args.flatMap((x) => list(val(x)));
          case 'first': return list(val(args[0]))[0];
          case 'countOf': { const x = val(args[1]); return list(val(args[0])).filter((y) => y === x).length; }
          case 'mostCommon': {
            const counts = new Map();
            list(val(args[0])).forEach((x) => counts.set(x, (counts.get(x) || 0) + 1));
            const best = Math.max(0, ...counts.values());
            const tops = [...counts].filter(([, n]) => n === best);
            return tops.length === 1 ? tops[0][0] : null;
          }
          case 'whereIn': { const f = val(args[1]); const want = list(val(args[2])); return new Rows(list(args[0]).filter((r) => r && want.includes(r[f]))); }
          case 'top': { const f = val(args[1]); const rows = list(args[0]).filter((r) => r && typeof r[f] === 'number'); if (!rows.length) return undefined; return rows.reduce((b, r) => (r[f] > b[f] ? r : b)); }
          case 'nextId': { const p = String(val(args[0]) ?? 'id'); return ctx.nextId ? ctx.nextId(p) : `${p}#1`; }
          case 'pick': {
            const pool = [...list(val(args[0]))];
            const wf = val(args[1]);
            const n = Math.max(0, Number(val(args[2])) || 0);
            const out = [];
            for (let i = 0; i < n && pool.length; i += 1) {
              const w = pool.map((x) => (x && typeof x === 'object' && wf ? Math.max(0, Number(x[wf] ?? 1)) : 1));
              const total = w.reduce((s2, x) => s2 + x, 0);
              let at = drawAt(ctx.random ?? 0.5, i) * total;
              let k = 0;
              while (k < pool.length - 1 && at >= w[k]) { at -= w[k]; k += 1; }
              out.push(pool.splice(k, 1)[0]);
            }
            return out;
          }
          case 'shuffle': {
            const pool = [...list(val(args[0]))];
            const out = [];
            for (let i = 0; pool.length; i += 1) out.push(pool.splice(Math.floor(drawAt(ctx.random ?? 0.5, i) * pool.length), 1)[0]);
            return out;
          }
          case 'repeatEach': { const vf = val(args[1]); const cf = val(args[2]); return list(args[0]).flatMap((r) => Array.from({ length: Math.max(0, Number(r && r[cf]) || 0) }, () => r[vf])); }
          case 'keys': { const m = val(args[0]); return m && typeof m === 'object' && !Array.isArray(m) ? Object.keys(m) : []; }
          case 'values': { const m = val(args[0]); return m && typeof m === 'object' && !Array.isArray(m) ? Object.values(m) : []; }
          case 'shift': { const dx = Number(val(args[1])) || 0; const dy = Number(val(args[2])) || 0; return list(val(args[0])).map((c) => { const [x, y] = cellOf(c); return cellText(x + dx, y + dy); }); }
          case 'overlaps': { const flat = (v) => list(v).flatMap((x) => (Array.isArray(x) ? x : [x])); const b = new Set(flat(val(args[1]))); return flat(val(args[0])).some((c) => b.has(c)); } // v1.1: lists of lists too
          case 'outside': { const w = Number(val(args[1])); const h = Number(val(args[2])); return list(val(args[0])).some((c) => { const [x, y] = cellOf(c); return x < 0 || x >= w || y >= h; }); }
          case 'dropDistance': {
            const piece = list(val(args[0])); const board = new Set(list(val(args[1]))); const h = Number(val(args[2]));
            let d = 0;
            const fits = (k) => piece.every((c) => { const [x, y] = cellOf(c); return y + k < h && !board.has(cellText(x, y + k)); });
            while (piece.length && d < 1000 && fits(d + 1)) d += 1;
            return d;
          }
          case 'fullLines': {
            const w = Number(val(args[1])); const counts = new Map();
            list(val(args[0])).forEach((c) => { const y = cellOf(c)[1]; counts.set(y, (counts.get(y) || 0) + 1); });
            return [...counts].filter(([, n2]) => n2 >= w).map(([y]) => y).sort((p, q) => p - q);
          }
          case 'clearLines': {
            const gone = list(val(args[1])).map(Number);
            return list(val(args[0])).filter((c) => !gone.includes(cellOf(c)[1])).map((c) => { const [x, y] = cellOf(c); return cellText(x, y + gone.filter((g) => g > y).length); });
          }
          case 'without': { const b = list(val(args[1])); return list(val(args[0])).filter((x) => !b.includes(x)); }
          case 'whereHas': { const fld = val(args[1]); const want = val(args[2]); return new Rows(list(args[0]).filter((r) => r && [].concat(r[fld] ?? []).includes(want))); }
          case 'pairs': { const b = list(val(args[1])); return list(val(args[0])).flatMap((x) => b.map((y) => [x, y])); }
          case 'rotate': {
            const cells = list(val(args[0])); if (!cells.length) return cells;
            const [px, py] = cellOf(cells[0]); const cw = val(args[1]) !== 'ccw';
            return cells.map((c) => { const [x, y] = cellOf(c); return cw ? cellText(px - (y - py), py + (x - px)) : cellText(px + (y - py), py - (x - px)); });
          }
          // v1.1: a whole number from a to b (the scenario's random decides; 0.5 when it gives none), and a chance.
          case 'roll': { const lo = Number(val(args[0])) || 0; const hi = args.length > 1 && val(args[1]) != null && val(args[1]) !== '' ? Number(val(args[1])) : lo; return lo + Math.floor((ctx.random ?? 0.5) * (Math.max(hi, lo) - lo + 1 - 1e-9)); }
          case 'chance': { const p = Number(val(args[0])); return Number.isFinite(p) ? (ctx.random ?? 0.5) < p : false; }
          // v1.1: do these slots hold every need ([{ itemId, count }]) at once?
          case 'hasItems': { const slots = list(val(args[0])); return list(val(args[1])).every((need) => !need || slots.filter((x) => x && x.itemId === need.itemId).reduce((t, x) => t + (Number(x.count) || 0), 0) >= (Number(need.count) || 1)); }
          // v1.1: the entry after x in a list, going round to the first.
          case 'after': { const l = list(val(args[0])); const i = l.indexOf(val(args[1])); return l.length ? l[(i + 1) % l.length] : undefined; }
          // v1.1: a footprint (cells such as '0,0', '1,0') placed at a cell ('x,y'); an empty footprint is the cell alone.
          case 'footprintAt': {
            let fp = list(val(args[0]));
            const size = fp.length === 1 && /^(\d+)x(\d+)$/.exec(String(fp[0])); // a size ('3x3') covers that many cells from the anchor
            if (size) fp = Array.from({ length: Number(size[1]) * Number(size[2]) }, (_, i) => cellText(i % Number(size[1]), Math.floor(i / Number(size[1]))));
            const [ax, ay] = cellOf(val(args[1])); return (fp.length ? fp : ['0,0']).map((c) => { const [x, y] = cellOf(c); return cellText(ax + x, ay + y); }); }
          // v1.1: how many of a cell's four diagonal corners are filled or off the board (a T-spin needs 3).
          case 'corners': { const [x, y] = cellOf(val(args[0])); const filled = new Set(list(val(args[1]))); const w = Number(val(args[2])) || 10; const h = Number(val(args[3])) || 20; return [[-1, -1], [1, -1], [-1, 1], [1, 1]].filter(([dx, dy]) => { const cx = x + dx; const cy = y + dy; return cx < 0 || cx >= w || cy >= h || filled.has(cellText(cx, cy)); }).length; }
          default: throw new Error(`there is no function called ${n.fn}`);
        }
      }
      default: throw new Error(`cannot evaluate ${n.k}`);
    }
  };
  return val(ev(tree));
}

/** Parse and evaluate in one step. */
export const run = (src, ctx) => evaluate(parse(src), ctx);

/**
 * Compute let names in order: { name: expression }. Each may use the names before it. Returns the vars object
 * (extending ctx.vars), so later expressions can read them.
 */
export function runLets(lets, ctx) {
  const vars = { ...(ctx.vars || {}) };
  Object.entries(lets || {}).forEach(([k, src]) => { vars[k] = run(src, { ...ctx, vars }); });
  return vars;
}
