/**
 * The shared asset library: import of the seed, the agent tools (find_asset, add_library_asset, report_library_asset) over
 * real MCP JSON-RPC, how status follows engine versions, the people's routes and page. Runs on the in-memory store and,
 * when `npm install` has been run in buildloop/, on real Postgres code through pglite.
 *
 * Run:  node buildloop/tests/library.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.mjs';
import { createMemoryStore } from '../src/memory-store.mjs';
import { createPgStore } from '../src/pg-store.mjs';
import { migrate } from '../src/migrate.mjs';
import { compareVersions } from '../src/library.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SEED = JSON.parse(fs.readFileSync(path.join(here, '..', '..', 'support', 'assets', 'fortnite-library-seed.json'), 'utf8'));
const CODE = 'test-team-code-123';
const BELL = '/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_ChurchBell_cb66d2eb';
const SHIP = '/CR_Legacy/Playsets/PID_CP_Pirates_XL_Ship_a';

let PGlite = null;
try { ({ PGlite } = await import('@electric-sql/pglite')); } catch { /* not installed */ }
const pool = (db) => ({
  async query(sql, params) { if (!params || !params.length) { const r = await db.exec(sql); return r[r.length - 1] || { rows: [] }; } return db.query(sql, params); },
  async end() { await db.close(); }
});
const STORES = [['memory', async () => createMemoryStore()]];
if (PGlite) STORES.push(['postgres', async () => { const s = await createPgStore({ pool: pool(new PGlite()) }); await migrate(s); return s; }]);

async function serve(store) {
  let t = Date.parse('2026-12-14T10:00:00Z');
  const app = createApp({ store, teamCodes: [CODE], now: () => new Date((t += 60000)) });
  const server = http.createServer((req, res) => app.handle(req, res));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (p, { method = 'GET', body, code = CODE } = {}) => {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(code ? { Authorization: `Bearer ${code}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, headers: res.headers, json: text && /json/.test(res.headers.get('content-type') || '') ? JSON.parse(text) : null, text };
  };
  const init = await call('/mcp', { method: 'POST', body: { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'claude-code', version: '1' } } } });
  const sid = init.headers.get('mcp-session-id');
  let n = 1;
  const tool = async (name, args) => {
    const res = await fetch(`${base}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${CODE}`, 'Mcp-Session-Id': sid }, body: JSON.stringify({ jsonrpc: '2.0', id: (n += 1), method: 'tools/call', params: { name, arguments: args } }) });
    const out = (await res.json()).result;
    return { error: out.isError, data: out.isError ? out.content[0].text : JSON.parse(out.content[0].text) };
  };
  return { call, tool, close: () => new Promise((r) => server.close(r)) };
}

test('engine versions compare as numbers, and a missing version is the oldest', () => {
  assert.equal(compareVersions('44.00', '44.10'), -1);
  assert.equal(compareVersions('45.0', '44.10'), 1);
  assert.equal(compareVersions('44.00', '44'), 0);
  assert.equal(compareVersions(null, '1.0'), -1);
  assert.equal(compareVersions('9.9', '10.0'), -1);
});

test('the seed file is ready to import: verified entries say where, and every entry has a zone, a genre and a size', () => {
  assert.ok(SEED.entries.length >= 37);
  assert.ok(SEED.engine_version, 'the version the verified entries were checked on');
  for (const e of SEED.entries) {
    assert.ok(e.zones && e.zones.length, `zones: ${e.path}`);
    assert.ok(e.genres && e.genres.length, `genres: ${e.path}`);
    assert.ok(e.kind === 'niagara' || ['xs', 's', 'm', 'l', 'xl'].includes(e.size), `size: ${e.path}`);
    assert.ok(['verified', 'unverified'].includes(e.status), `status: ${e.path}`);
  }
});

for (const [name, make] of STORES) {
  test(`${name}: import the seed, then agents find, add and report, and the status follows the engine version`, async () => {
    const store = await make();
    const s = await serve(store);

    /* people: import is team-gated, idempotent and never downgrades */
    assert.equal((await s.call('/api/library/import', { method: 'POST', code: null, body: { entries: [] } })).status, 401);
    const imp = (await s.call('/api/library/import', { method: 'POST', body: { entries: SEED.entries, engine_version: SEED.engine_version, note: 'seed' } })).json;
    assert.equal(imp.added, SEED.entries.length);
    assert.deepEqual(imp.skipped, []);
    const again = (await s.call('/api/library/import', { method: 'POST', body: { entries: SEED.entries, engine_version: SEED.engine_version } })).json;
    assert.equal(again.added, 0);
    assert.equal(again.unchanged, SEED.entries.length);
    const bad = (await s.call('/api/library/import', { method: 'POST', body: { entries: [{ path: 'not a path', kind: 'x' }, { path: '/A/B' }] } })).json;
    assert.equal(bad.skipped.length, 2, 'bad path and missing kind are skipped, not stored');

    /* an agent on the same version: zone and genre filters, verified first, nothing stale */
    const run = (await s.tool('start_run', { engine: 'uefn', engine_version: SEED.engine_version, model: 'm', game_name: 'Bell Test' })).data;
    const code = run.build_code;
    const bells = (await s.tool('find_asset', { build_code: code, tags: ['bell'] })).data;
    assert.equal(bells[0].from, 'library');
    assert.ok(bells.some((b) => b.path === BELL));
    assert.ok(bells.every((b) => b.stale === false), 'checked on this version');
    const goals = (await s.tool('find_asset', { build_code: code, zone: 'goal', genre: 'sky-climb' })).data;
    assert.ok(goals.length > 0 && goals.every((g) => g.zones.includes('goal') && g.genres.includes('sky-climb')));
    assert.ok((await s.tool('find_asset', { query: 'pirate ship mast' })).data.some((x) => x.path === SHIP));

    /* the agent adds something new, then adds it again: merged, verified once placed */
    const cloud = '/FNEC_Biome_Assets/SetupAssets/Meshes/Sky/SM_Cloud_Bank_A';
    const add = (await s.tool('add_library_asset', { build_code: code, path: cloud, kind: 'static-mesh', theme: 'sky', title: 'Soft cloud bank', tags: ['Cloud', 'sky'], zones: ['backdrop'], genres: ['sky-climb'], size: 'xl' })).data;
    assert.deepEqual([add.created, add.status], [true, 'unverified']);
    const again2 = (await s.tool('add_library_asset', { build_code: code, path: cloud, kind: 'static-mesh', tags: ['fog'], placed: true })).data;
    assert.deepEqual([again2.created, again2.status], [false, 'verified']);
    const cl = (await s.tool('find_asset', { tags: ['cloud'] })).data.find((x) => x.path === cloud);
    assert.deepEqual(cl.tags, ['cloud', 'fog', 'sky']);
    assert.equal(cl.uses, 1);
    assert.equal((await s.tool('add_library_asset', { build_code: code, path: 'C:\\Users\\x', kind: 'mesh' })).error, true);
    assert.equal((await s.tool('report_library_asset', { build_code: code, path: '/Nope/Nothing', outcome: 'used' })).error, true);
    assert.equal((await s.tool('report_library_asset', { build_code: code, path: BELL, outcome: 'looks', score: 9 })).error, true);

    /* used, looks, wrong-info with corrections */
    await s.tool('report_library_asset', { build_code: code, path: BELL, outcome: 'used', details: { size_m: { x: 2.4, y: 2.4, z: 3.1 }, memory_kb: 850 } });
    await s.tool('report_library_asset', { build_code: code, path: BELL, outcome: 'looks', score: 5 });
    await s.tool('report_library_asset', { build_code: code, path: BELL, outcome: 'looks', score: 4 });
    let bell = (await s.tool('find_asset', { tags: ['bell'] })).data.find((x) => x.path === BELL);
    assert.deepEqual([bell.uses, bell.score, bell.size_m.z, bell.memory_kb], [1, 4.5, 3.1, 850]);
    const wrong = (await s.tool('report_library_asset', { build_code: code, path: SHIP, outcome: 'wrong-info', note: 'it is a wreck, not a ship', details: { tags: ['wreck'] } })).data;
    assert.equal(wrong.status, 'flagged');
    assert.ok((await s.tool('find_asset', { tags: ['wreck'] })).data.some((x) => x.path === SHIP && x.status === 'flagged'), 'flagged stays findable');

    /* a newer editor: entries are stale until checked; missing hides one; a later works brings it back */
    const run2 = (await s.tool('start_run', { engine: 'uefn', engine_version: '45.00', model: 'm', game_name: 'Bell Test' })).data;
    const later = (await s.tool('find_asset', { build_code: run2.build_code, tags: ['bell'] })).data;
    assert.ok(later.filter((x) => x.from === 'library').every((x) => x.stale), 'not yet checked on 45.00');
    const gone = (await s.tool('report_library_asset', { build_code: run2.build_code, path: BELL, outcome: 'missing', note: 'path not found' })).data;
    assert.equal(gone.status, 'broken');
    assert.ok(!(await s.tool('find_asset', { tags: ['bell'] })).data.some((x) => x.path === BELL), 'broken is hidden by default');
    assert.ok((await s.tool('find_asset', { tags: ['bell'], include: 'all' })).data.some((x) => x.path === BELL && x.status === 'broken'));
    const old = (await s.tool('start_run', { engine: 'uefn', engine_version: '44.00', model: 'm', game_name: 'Bell Test' })).data;
    assert.equal((await s.tool('report_library_asset', { build_code: old.build_code, path: BELL, outcome: 'works' })).data.status, 'broken', 'an older editor cannot clear a newer problem');
    const back = (await s.tool('report_library_asset', { build_code: run2.build_code, path: BELL, outcome: 'works', note: 'path restored in 45.00 hotfix' })).data;
    assert.deepEqual([back.status, back.checked_on], ['verified', '45.00']);
    const ship2 = (await s.tool('report_library_asset', { build_code: run2.build_code, path: SHIP, outcome: 'missing' })).data;
    assert.equal(ship2.status, 'broken');
    const oldMiss = (await s.tool('report_library_asset', { build_code: old.build_code, path: BELL, outcome: 'missing' })).data;
    assert.equal(oldMiss.status, 'verified', 'a missing report from an older editor than the last check changes nothing');

    /* people: the page data, stale marks, history, review (retire with a replacement) */
    const all = (await s.call('/api/library?stale_for=45.00')).json;
    assert.equal(all.entries.length, SEED.entries.length + 1);
    assert.ok(all.entries.find((x) => x.path === SHIP).flags >= 2);
    assert.equal(all.entries.find((x) => x.path === BELL).stale, false);
    assert.ok(all.entries.filter((x) => x.stale).length > 20, 'most seed entries still need a check on 45.00');
    const hist = (await s.call(`/api/library/history?path=${encodeURIComponent(BELL)}`)).json.events.map((e) => e.event);
    assert.deepEqual(hist.slice(0, 2), ['imported', 'used']);
    assert.ok(hist.includes('missing') && hist.includes('works'));
    const rev = (await s.call('/api/library/review', { method: 'POST', body: { path: SHIP, status: 'retired', replaced_by: '/CR_Legacy/Playsets/PlaysetProps/PPID_CR_Legacy_PirateShip_Mast_M', note: 'gone in 45.00' } })).json;
    assert.equal(rev.status, 'retired');
    assert.equal((await s.tool('report_library_asset', { build_code: run2.build_code, path: SHIP, outcome: 'works' })).data.status, 'retired', 'only a person brings back a retired entry');
    assert.equal((await s.call('/api/library/review', { method: 'POST', body: { path: SHIP, status: 'great' } })).status, 400);
    assert.equal((await s.call('/library.html', { code: null })).status, 200);
    assert.equal((await s.call('/api/library', { code: null })).status, 401);

    /* requests and the library side by side: a plain tag search still finds approved requested assets */
    const req = (await s.tool('request_asset', { build_code: code, kind: 'model', description: 'a bell rope', tags: ['bell', 'rope'] })).data;
    await store.update('assets', req.asset_id, { status: 'approved' });
    const mixed = (await s.tool('find_asset', { tags: ['bell'] })).data;
    assert.ok(mixed.some((x) => x.from === 'requests' && x.asset_id === req.asset_id));
    assert.ok(!(await s.tool('find_asset', { tags: ['bell'], zone: 'goal' })).data.some((x) => x.from === 'requests'));
    await s.close();
    await store.close();
  });
}
