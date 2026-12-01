/**
 * feedback.mjs - the team's feedback to-do list, from the command line. This is the file to point Claude at.
 *
 *   node tools/feedback.mjs todo                 write the to-do list to .local/feedback/TODO.md and print its path
 *   node tools/feedback.mjs list [status]        one line per item (status: review | todo | fixed | rejected)
 *   node tools/feedback.mjs show FB-0007         everything recorded about one item
 *   node tools/feedback.mjs fix FB-0007 "what was done" [--commit abc1234]
 *                                                tick it off as fixed, saying what was done
 *   node tools/feedback.mjs reopen FB-0007       put it back on the to-do list
 *
 * It talks to the shared list on the live site (server/feedback.mjs), so what it reads is what the team
 * sent, and what it ticks off shows on the review page (feedback.html) straight away. The team code comes
 * from .local/feedback.code (git-ignored) or FEEDBACK_TEAM_CODE; the list's address from FEEDBACK_UPSTREAM.
 * Changes are recorded as made by "Claude" unless FEEDBACK_BY says otherwise.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_UPSTREAM, resolveTeamCode } from '../server/feedback.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = (process.env.FEEDBACK_UPSTREAM || DEFAULT_UPSTREAM).replace(/\/$/, '');
const BY = process.env.FEEDBACK_BY || 'Claude';
const code = resolveTeamCode();

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function call(rel, options = {}) {
  if (!code) fail('No team code: put it in .local/feedback.code (or set FEEDBACK_TEAM_CODE).');
  const res = await fetch(`${BASE}/api/feedback${rel}`, { ...options, headers: { 'Content-Type': 'application/json', 'X-Forge-Team-Code': code } });
  const isText = (res.headers.get('content-type') || '').startsWith('text/');
  const body = isText ? await res.text() : await res.json().catch(() => ({}));
  if (!res.ok) fail(`${res.status}: ${(body && body.error) || body}`);
  return body;
}

const [command = 'todo', ...args] = process.argv.slice(2);

switch (command) {
  case 'todo': {
    const md = await call('/todo.md');
    const dir = path.join(ROOT, '.local', 'feedback');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'TODO.md');
    fs.writeFileSync(file, md);
    const count = (md.match(/^## FB-/gm) || []).length;
    console.log(`${count} open item${count === 1 ? '' : 's'} written to ${path.relative(ROOT, file)}`);
    break;
  }
  case 'list': {
    const status = args[0] ? `?status=${encodeURIComponent(args[0])}` : '';
    const { items, counts } = await call(status);
    for (const x of items) console.log(`${x.id}  ${x.status.padEnd(8)}  ${x.createdAt.slice(0, 10)}  ${x.author.padEnd(12)}  ${(x.instruction || x.text).split('\n')[0].slice(0, 70)}`);
    console.log(Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' · '));
    break;
  }
  case 'show': {
    const { items } = await call('');
    const item = items.find((x) => x.id === args[0]);
    if (!item) fail(`No item ${args[0]}.`);
    console.log(JSON.stringify(item, null, 2));
    break;
  }
  case 'fix':
  case 'reopen': {
    const [id, note = ''] = args;
    if (!/^FB-\d{4,}$/.test(id || '')) fail(`Usage: node tools/feedback.mjs ${command} FB-0007${command === 'fix' ? ' "what was done"' : ''}`);
    if (command === 'fix' && !note.trim()) fail('Say what was done: node tools/feedback.mjs fix FB-0007 "what was done"');
    const at = args.indexOf('--commit');
    const commit = at > -1 ? args[at + 1] : '';
    const { item } = await call(`/${id}`, { method: 'POST', body: JSON.stringify({ action: command, by: BY, note, commit }) });
    console.log(`${item.id} is now ${item.status}.`);
    break;
  }
  default:
    fail('Commands: todo | list [status] | show <id> | fix <id> "what was done" [--commit sha] | reopen <id>');
}
