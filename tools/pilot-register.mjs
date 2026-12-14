#!/usr/bin/env node
/**
 * pilot-register.mjs - register pilot games (and the engine pack version) with the live build loop, then rebuild their
 * kits with the game IDs it returns (2026-12-14).
 *
 *   node tools/pilot-register.mjs support/pilot/coin-rush.json [more.json ...] [--pack-change]
 *
 * Reads the team code from the git-ignored .local/buildloop.code (or BUILDLOOP_TEAM_CODE) and never prints it.
 * A game that already has an ID in .local/pilot/<id>/game.json keeps it (the call updates the stored document).
 * --pack-change also records the UEFN pack version in the build loop's change log.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeKit } from './pilot-kit.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = JSON.parse(fs.readFileSync(path.join(root, 'public', 'buildloop.json'), 'utf8')).url.replace(/\/+$/, '');
const codeFile = path.join(root, '.local', 'buildloop.code');
const code = (process.env.BUILDLOOP_TEAM_CODE || (fs.existsSync(codeFile) ? fs.readFileSync(codeFile, 'utf8') : '')).trim();
if (!code) { console.error('No team code: put it in .local/buildloop.code (git-ignored) or BUILDLOOP_TEAM_CODE.'); process.exit(2); }

async function post(route, body) {
  const res = await fetch(`${base}${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${code}` }, body: JSON.stringify(body) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${route} answered ${res.status}: ${out.error || ''}`);
  return out;
}

const args = process.argv.slice(2);
const files = args.filter((x) => !x.startsWith('--'));
if (args.includes('--pack-change')) {
  const pack = JSON.parse(fs.readFileSync(path.join(root, 'buildloop', 'kit', 'packs', 'uefn', 'pack.json'), 'utf8'));
  await post('/api/changes', { component: 'uefn-pack', version: pack.version, summary: `UEFN engine pack ${pack.version}: Verse on Scene Graph. ${pack.checkedAgainst}. Templates not yet compiled.` });
  console.log(`Recorded uefn-pack ${pack.version} in the change log.`);
}
for (const file of files) {
  const pilot = JSON.parse(fs.readFileSync(file, 'utf8'));
  const prev = path.join(root, '.local', 'pilot', pilot.id, 'game.json');
  const known = fs.existsSync(prev) ? JSON.parse(fs.readFileSync(prev, 'utf8')).game_id : null;
  const draft = await makeKit(path.resolve(file), { gameId: known });
  const gdd = { markdown: fs.readFileSync(path.join(draft.dir, 'GDD.md'), 'utf8'), techSpec: fs.readFileSync(path.join(draft.dir, 'TECH-SPEC.md'), 'utf8'), pilot: pilot.id };
  const saved = await post('/api/games', { game_id: known || undefined, name: pilot.name, engine: 'uefn', gdd, answers: { route: draft.record.route, walked: draft.walked, defaults: draft.defaults } });
  const kit = await makeKit(path.resolve(file), { gameId: saved.game_id });
  console.log(`${pilot.name}: ${saved.game_id} (${saved.created ? 'new' : 'updated'}); kit in ${kit.dir}`);
}
