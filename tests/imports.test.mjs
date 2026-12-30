/**
 * imports.test.mjs - a function another file exports, used here and never imported, is only found when that line runs: on 30 December one such line in
 * the drawing of a character stopped the whole server. So every bare use of an exported name has to be imported or declared in the file itself.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const files = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : /\.m?js$/.test(e.name) ? [`${dir}/${e.name}`] : []));
/** Only the code: no comments, no plain strings. What stands in ${} of a template stays. */
const code = (t) => t.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[\s;{}(,])\/\/[^\n]*/g, '$1').replace(/(?<=[[(,=:&|!?]\s*)\/(?![*/])(?:\[(?:[^\]\\\n]|\\.)*\]|[^/\\\n[]|\\.)+\/[a-z]*/g, '0').replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, "''");
export function notImported(source, exported) {
  const t = code(source);
  const out = new Set();
  for (const m of t.matchAll(/(?<![\w$.'"`-])([A-Za-z_$][\w$]*)\s*\(/g)) {
    const n = m[1];
    if (!exported.has(n) || out.has(n)) continue;
    const before = t.slice(Math.max(0, m.index - 12), m.index);
    if (/\b(?:function|async|get|set|new)\s*\*?\s*$/.test(before)) continue;
    const at = n.replace(/\$/g, '\\$');
    const declared = new RegExp(`\\b(?:const|let|var|function\\*?|class)\\s+${at}\\b|\\b(?:const|let|var)\\s[^;=]*[{,\\[]\\s*(?:[\\w$]+\\s*:\\s*)?${at}\\s*[,}\\]=]|import\\b[^;]*?\\b${at}\\b[^;]*?from|[({,]\\s*(?:\\w+\\s*:\\s*)?${at}\\s*(?:=[^=>][^,)}]*)?[,)}]|\\b${at}\\s*=>|[,(]\\s*${at}\\s*=|(?:let|const|var)\\s[^;]*,\\s*${at}\\s*=|[{,]\\s*(?:async\\s+)?${at}\\s*\\([^)]*\\)\\s*\\{`);
    if (!declared.test(t)) out.add(n);
  }
  return [...out];
}

test('no file calls a function of another one without importing it', () => {
  const list = [...files('server'), ...files('public/js')].filter((f) => /^\s*(?:import|export)\b/m.test(fs.readFileSync(path.join(root, f), 'utf8')));
  const text = new Map(list.map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')]));
  const exported = new Set([...text.values()].flatMap((t) => [...t.matchAll(/^export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([\w$]+)/gm)].map((m) => m[1])).filter((n) => n.length > 3));
  assert.ok(exported.has('wordsLeft') && list.length > 100);
  assert.deepEqual(notImported("import { madeInWords } from './a.js';\nask.x = wordsLeft(1);", exported), ['wordsLeft'], 'the line that did it');
  assert.deepEqual(notImported("import { wordsLeft } from './a.js';\nask.x = wordsLeft(1);", exported), []);
  assert.deepEqual(list.map((f) => [f, notImported(text.get(f), exported)]).filter(([, x]) => x.length), []);
});
