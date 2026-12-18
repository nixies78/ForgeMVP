/**
 * sample-data.mjs - made-up runs for trying the dashboard on a throwaway store (tools/dev-sample.mjs) and for the tests. Nothing here is
 * real: ten invented people, fifteen invented games, three weeks of runs, a report log for the last nine days. A seeded random
 * generator, so every run of it gives the same data.
 */
import crypto from 'node:crypto';

const PEOPLE = ['Ada', 'Ben', 'Chi', 'Dara', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivo', 'Jo'];
const GAMES = [
  ['Sky Climb', 'An obby where you climb floating islands to the top; building the islands and the checkpoints.'],
  ['Ancient Trial of Traps', 'A temple run with swinging blades and a timed finale; building trap rooms.'],
  ['Coin Rush', 'Collect coins before the timer ends; building a single arena with spawners.'],
  ['Bellreach', 'A bell tower adventure with puzzles and light combat.'],
  ['Neon Drift', 'A short racing game on a night-time city loop.'],
  ['Pirate Cove', 'Ship battles and treasure hunting around a small island.'],
  ['Frost Fort', 'Two teams build snow forts and throw snowballs.'],
  ['Hide Out', 'Prop hunt in a large mansion.'],
  ['Block Bakery', 'A tycoon: bake, sell, expand the shop.'],
  ['Mech Arena', 'Small arena shooter with three mechs.'],
  ['Maze Runner 9', 'Procedural-feeling mazes with a rising lava floor.'],
  ['Cloud Kitchen', null],
  ['Tiny Farm', 'A relaxed farming loop: plant, wait, sell.'],
  ['Zombie Dorm', 'Survive waves in a dormitory; building barricades.'],
  ['Skate Park', null]
];
const STAGES = [['setup', 'planning'], ['blockout', 'building'], ['gameplay', 'building'], ['ui', 'building'], ['audio', 'building'], ['test', 'testing'], ['fix', 'fixing'], ['polish', 'building'], ['publish', 'publishing']];
const ACTS = ['testing', 'level', 'verse', 'ui', 'assets', 'reading', 'docs', 'shell', 'editor-other'];
const ERRORS = ['Verse build failed: unknown identifier', 'Tool UEFN ApplyInput failed: timeout', 'Device not found in level', 'Asset path missing: /CR_Legacy/Playsets/PID_Pirates', 'Compile error pasted by the person', 'Session lost connection to the editor'];

export async function seedSample(store, { now = new Date('2026-12-18T10:00:00Z'), seed = 7, runs = 220 } = {}) {
  let s = seed;
  const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const id = () => crypto.randomUUID();
  const code = (p) => `${p}-${Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(rnd() * 32)]).join('')}`;
  const iso = (t) => new Date(t).toISOString();
  const end = now.getTime();
  const start = end - 21 * 86400000;
  const gameRows = GAMES.map(([name, description], i) => ({ game_id: `G-SAMPLE${String(i).padStart(2, '0')}`, name, description, owner: PEOPLE[i % PEOPLE.length] }));
  for (const g of gameRows) await store.insert('games', { game_id: g.game_id, name: g.name, engine: 'uefn', gdd: null, answers: null, description: g.description, created_at: iso(start) });
  const testGame = { game_id: 'G-SAMPLETEST', name: 'ZZ TEST sample (delete me)' };
  await store.insert('games', { game_id: testGame.game_id, name: testGame.name, engine: 'uefn', gdd: null, answers: null, description: null, created_at: iso(start) });
  const cutover = end - 9 * 86400000;
  const rows = [];
  for (let i = 0; i < runs; i++) {
    const g = (i === 3 || rnd() < 0.03) ? testGame : pick(gameRows);
    const person = g === testGame ? null : rnd() < 0.12 ? null : g.owner === undefined ? pick(PEOPLE) : rnd() < 0.8 ? g.owner : pick(PEOPLE);
    const t0 = start + rnd() ** 0.8 * (end - start - 3600000);
    const dur = Math.round((5 + rnd() ** 2 * 200) * 60000);
    const running = rnd() < 0.04 || t0 + dur > end;
    const bc = code('FB');
    const stageNames = STAGES.filter(() => rnd() < 0.7);
    await store.insert('builds', { build_code: bc, game_id: g.game_id, revision_of: null, revision_no: 0, change_reason: null, harness: 'claude-code', agent: 'Claude Code', model: pick(['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-sonnet-4']), engine: 'uefn', engine_version: '44.10', started_at: iso(t0), ended_at: running ? null : iso(t0 + dur), status: running ? 'running' : 'finished', outcome: running ? null : pick(['shipped', 'partial', 'partial', 'abandoned']), summary: null, reporter: person && t0 > cutover - 3 * 86400000 ? person : null, versions: { kit: '1.2.0', hooks: '1.2.0' } });
    const events = [{ at: t0, tool: 'start_run', detail: g.name }];
    let t = t0;
    const used = running ? Math.round(dur * rnd()) : dur;
    const share = stageNames.length ? used / stageNames.length : 0;
    for (const [name, kind] of stageNames) {
      const len = Math.round(share * (0.5 + rnd()));
      await store.insert('stages', { id: id(), build_code: bc, name, status: 'done', started_at: iso(t), ended_at: iso(t + len), note: null, kind: t0 > cutover ? kind : null });
      events.push({ at: t, tool: 'log_stage', detail: `${name} start` }, { at: t + len, tool: 'log_stage', detail: `${name} done` });
      t += len;
    }
    const nprob = Math.floor(rnd() ** 2 * 14);
    for (let k = 0; k < nprob; k++) {
      const pt = t0 + Math.round(rnd() * used);
      const follow = rnd() < 0.3;
      await store.insert('problems', { id: id(), build_code: bc, stage: pick(['setup', 'blockout', 'gameplay', 'test']), error: follow ? `Follow-up from the person: ${pick(['try again', 'that did not work', 'make it bigger', 'where is the door?'])}` : pick(ERRORS), cause: follow ? 'follow-up (recorded automatically)' : rnd() < 0.5 ? 'wrong device settings' : null, fix: !follow && rnd() < 0.4 ? 'restarted the session' : null, minutes_lost: !follow && rnd() < 0.5 ? Math.round(rnd() * 30) : null, created_at: iso(pt) });
      events.push({ at: pt, tool: 'report_problem', detail: ERRORS[0] });
    }
    if (!running) {
      const am = {}; let left = used / 60000; for (const a of ACTS) if (rnd() < 0.7) { const m = Math.round(left * rnd() * 0.5); am[a] = m; left -= m; }
      await store.insert('problems', { id: id(), build_code: bc, stage: 'metrics', error: `Automatic session metrics (claude, ${Math.round(used / 60000)} min)`, cause: JSON.stringify({ hooks: '1.2.0', activity_minutes: am, working_seconds: Math.round(used / 1000 * 0.7), waiting_seconds: Math.round(used / 1000 * 0.3) }), fix: null, minutes_lost: null, created_at: iso(t0 + used) });
      events.push({ at: t0 + used, tool: 'finish_run', detail: 'partial' });
      if (rnd() < 0.15) await store.insert('feedback', { build_code: bc, rating: 1 + Math.floor(rnd() * 5), went_wrong: rnd() < 0.5 ? 'The level was too empty.' : null, would_change: null, keep_going: true, created_at: iso(t0 + used + 60000) });
    }
    if (t0 > cutover) for (const e of events) await store.insert('reports', { id: id(), at: iso(e.at), build_code: bc, game_id: g.game_id, reporter: person && t0 > cutover - 3 * 86400000 ? person : null, tool: e.tool, harness: 'claude-code', ok: rnd() > 0.04, ms: Math.round(30 + rnd() * 250), detail: e.detail });
    rows.push(bc);
  }
  return { runs: rows.length, people: PEOPLE.length, games: GAMES.length };
}
