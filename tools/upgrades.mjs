#!/usr/bin/env node
/**
 * upgrades.mjs - the build loop's upgrades log from the command line (15 Dec 2026, needs tools 1.2.0 on the server).
 *
 *   node tools/upgrades.mjs list [--status accepted] [--area testing]
 *   node tools/upgrades.mjs import [support/upgrades/seed.json]      new titles are added, known ones left alone
 *   node tools/upgrades.mjs set U-XXXXXXXX accepted "why"            change the status (proposed, accepted, in-progress, done, rejected)
 *   node tools/upgrades.mjs add '{"title":"...","area":"testing","problem":"...","solution":"..."}'
 *
 * The server address comes from public/buildloop.json, the team code from .local/buildloop.code (or BUILDLOOP_TEAM_CODE).
 * The same log is on <build loop>/upgrades.html. Zero dependencies.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = JSON.parse(fs.readFileSync(path.join(root, 'public', 'buildloop.json'), 'utf8')).url.replace(/\/+$/, '');
const codeFile = path.join(root, '.local', 'buildloop.code');
const code = (process.env.BUILDLOOP_TEAM_CODE || (fs.existsSync(codeFile) ? fs.readFileSync(codeFile, 'utf8') : '')).trim();

async function call(p, body) {
  const res = await fetch(`${base}${p}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${code}` }, body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (res.status === 404) throw new Error('the build loop has no upgrades log yet: redeploy it (tools 1.2.0) first');
  if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
  return j;
}
const flag = (name) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : ''; };

const [cmd, a1, a2, a3] = process.argv.slice(2);
try {
  if (!code) throw new Error('no team code: put it in .local/buildloop.code');
  if (cmd === 'list') {
    const q = new URLSearchParams(Object.entries({ status: flag('status'), area: flag('area') }).filter(([, v]) => v));
    const { upgrades } = await call(`/api/upgrades${q.size ? `?${q}` : ''}`);
    for (const u of upgrades) console.log(`${u.upgrade_id}  ${u.status.padEnd(11)} p${u.priority || '-'} ${u.effort || '-'}  [${u.area}] ${u.title}${u.problems.length ? `  (${u.problems.length} problems)` : ''}`);
    console.log(`${upgrades.length} upgrades.`);
  } else if (cmd === 'import') {
    const file = path.resolve(root, a1 || 'support/upgrades/seed.json');
    const { entries } = JSON.parse(fs.readFileSync(file, 'utf8'));
    const r = await call('/api/upgrades/import', { entries });
    console.log(`added ${r.added}, already there ${r.kept}${r.errors.length ? `, errors:\n  ${r.errors.join('\n  ')}` : ''}`);
  } else if (cmd === 'set' && a1 && a2) {
    const r = await call(`/api/upgrades/${a1}`, { status: a2, note: a3 || undefined, by: 'person (cli)' });
    console.log(`${r.upgrade_id} is ${r.status}${r.changed ? '' : ' (no change)'}`);
  } else if (cmd === 'add' && a1) {
    const r = await call('/api/upgrades', { ...JSON.parse(a1), by: 'person (cli)' });
    console.log(`${r.upgrade_id} ${r.merged ? 'already existed: note added' : 'added'} (${r.status})`);
  } else {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(2, 9).map((l) => l.replace(/^ \* ?/, '')).join('\n'));
  }
} catch (e) { console.error(`upgrades: ${e.message}`); process.exitCode = 1; }
