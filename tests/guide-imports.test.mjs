/**
 * Every browser module under public/js must load: each relative import resolves to a file that exists, and each
 * named import is a name that file exports. One bad import stops the whole guide ("The guide's scripts did not
 * load"), so this fails npm test before it can ship.
 *
 * Run:  node tests/guide-imports.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, readdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const JS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'js');

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
const cache = new Map();
async function exportsOf(file) {
  if (cache.has(file)) return cache.get(file);
  const src = strip(await readFile(file, 'utf8'));
  const names = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z0-9_$]+)/g)) names.add(m[1]);
  for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) for (const part of m[1].split(',')) { const n = part.trim().split(/\s+as\s+/).pop(); if (n) names.add(n); }
  if (/export\s+default/.test(src)) names.add('default');
  const star = [...src.matchAll(/export\s*\*\s*from\s*['"]([^'"]+)['"]/g)].map((m) => path.resolve(path.dirname(file), m[1]));
  const info = { names, star };
  cache.set(file, info);
  return info;
}
async function has(file, name, seen = new Set()) {
  if (seen.has(file)) return false;
  seen.add(file);
  const info = await exportsOf(file);
  if (info.names.has(name)) return true;
  for (const f of info.star) if (await has(f, name, seen)) return true;
  return false;
}

test('every relative import in public/js resolves to a file, and every named import is exported there', async () => {
  const files = await walk(JS);
  assert.ok(files.length > 50, 'found the browser modules');
  const problems = [];
  for (const file of files) {
    const src = strip(await readFile(file, 'utf8'));
    const re = /(?:^|\n)\s*(?:import\s+([\s\S]*?)\s+from\s+|import\s+|export\s*(?:\{[^}]*\}|\*)\s*from\s+)['"](\.{1,2}\/[^'"]+)['"]/g;
    for (const m of src.matchAll(re)) {
      const target = path.resolve(path.dirname(file), m[2]);
      const rel = path.relative(JS, file);
      const ok = await stat(target).then((s) => s.isFile(), () => false);
      if (!ok) { problems.push(`${rel}: imports ${m[2]}, which does not exist`); continue; }
      const clause = m[1];
      const named = clause && clause.match(/\{([^}]*)\}/);
      if (named) {
        for (const part of named[1].split(',')) {
          const n = part.trim().split(/\s+as\s+/)[0].trim();
          if (n && !(await has(target, n))) problems.push(`${rel}: imports { ${n} } from ${m[2]}, which does not export it`);
        }
      }
    }
  }
  assert.deepEqual(problems, []);
});

test('the "scripts did not load" notice waits long enough for a slow link and clears itself when the guide starts late', async () => {
  const html = await readFile(path.resolve(JS, '..', 'index.html'), 'utf8');
  const m = html.match(/\}, (\d+)\);\s*<\/script>\s*<!-- Plain script/);
  assert.ok(m && Number(m[1]) >= 5000, 'the watchdog waits at least 5 seconds');
  assert.match(html, /box\.hidden = true; clearInterval/, 'the notice hides again once appReady is set');
});

test('every browser script under public/ parses as a module (one typo anywhere stops the whole guide)', async () => {
  const { spawnSync } = await import('node:child_process');
  const root = path.resolve(JS, '..');
  const code = `import vm from 'node:vm'; import fs from 'node:fs'; import path from 'node:path';
const bad = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name);
  if (e.isDirectory()) { if (!['node_modules', '_media'].includes(e.name)) walk(p); } else if (/\\.m?js$/.test(e.name)) { try { new vm.SourceTextModule(fs.readFileSync(p, 'utf8'), { identifier: p }); } catch (x) { bad.push(path.relative(process.argv[1], p) + ': ' + x.message); } } } };
walk(process.argv[1]); console.log(JSON.stringify(bad));`;
  const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '--input-type=module', '-e', code, root], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout.trim().split('\n').pop()), []);
});

test('the "scripts did not load" notice never sends a visitor to localhost, and offers a retry', async () => {
  const html = await readFile(path.resolve(JS, '..', 'index.html'), 'utf8');
  const box = html.match(/id="scriptFailure"[\s\S]*?<div class="status err" id="bootError"/)[0];
  assert.doesNotMatch(box, /localhost/i);
  assert.match(box, /id="scriptRetry"/);
});

test('one dropped script file does not leave an empty page: it loads itself again, twice at most', async () => {
  const html = await readFile(path.resolve(JS, '..', 'index.html'), 'utf8');
  assert.match(html, /<script type="module" src="js\/guide\/app\.js" onerror="guideDropped\(\)">/);
  const source = html.match(/function guideDropped\(\) \{[\s\S]*?\n    \}/)[0];
  const kept = new Map(), notice = { hidden: true };
  let reloads = 0;
  const run = new Function('sessionStorage', 'document', 'location', 'setTimeout', `${source}; guideDropped();`);
  const go = (storage) => run(storage, { getElementById: () => notice }, { reload: () => { reloads += 1; } }, (f) => f());
  const storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  go(storage); go(storage);
  assert.deepEqual([reloads, notice.hidden], [2, true]);
  go(storage);
  assert.deepEqual([reloads, notice.hidden], [2, false], 'then it says so');
  notice.hidden = true;
  go({ getItem() { throw new Error('blocked'); } });
  assert.deepEqual([reloads, notice.hidden], [2, false], 'with no storage it never loops');
});
