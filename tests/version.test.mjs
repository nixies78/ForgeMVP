/** The "Updated" line at the foot of every page: where its time comes from, and what the What's new list may say. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from '../server.js';
import { readBuildTime, newestChange } from '../server/version.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'forge-version-'));

async function serve(t, dir, options) {
  const server = createServer(dir, { sitePin: 'off', version: true, ...options });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }));
  return `http://127.0.0.1:${server.address().port}`;
}

test('the live time is written by the build: the Dockerfile\'s own command makes the file the server reads', () => {
  const dockerfile = read('Dockerfile');
  const line = /^RUN (node -e .*build-info\.json.*)$/m.exec(dockerfile);
  assert.ok(line, 'the Dockerfile writes server/build-info.json');
  const at = dockerfile.indexOf(line[0]);
  assert.ok(at > dockerfile.indexOf('COPY . .') && at < dockerfile.indexOf('AS runtime'), 'after the files go in (so any change writes a new time) and before the runtime stage copies server/');
  const dir = temp();
  fs.mkdirSync(path.join(dir, 'server'));
  const before = Date.now();
  execSync(line[1], { cwd: dir });
  const built = Date.parse(readBuildTime(path.join(dir, 'server/build-info.json')));
  assert.ok(built >= before && built <= Date.now());
});

test('nobody can hand in a time: the file is kept out of the repository and out of the build\'s input', () => {
  assert.match(read('.gitignore'), /^server\/build-info\.json\r?$/m);
  assert.match(read('.dockerignore'), /^server\/build-info\.json\r?$/m);
});

test('a built copy says its build time on every page, and a browser holding the last version\'s page gets the new one', async (t) => {
  const dir = temp();
  fs.writeFileSync(path.join(dir, 'index.html'), '<head></head><body><p>x</p></body>');
  const buildFile = path.join(dir, 'build-info.json');
  fs.writeFileSync(buildFile, '{"builtAt":"2026-12-27T21:24:00.000Z"}');
  const first = await serve(t, dir, { buildFile, versioned: true });
  assert.deepEqual(await (await fetch(`${first}/api/version`)).json(), { time: '2026-12-27T21:24:00.000Z', local: false });
  const page = await fetch(`${first}/`);
  const html = await page.text();
  assert.match(html, /src="\/js\/version-line\.js\?v=\w+" data-forge-version="2026-12-27T21:24:00\.000Z"><\/script><\/body>/);
  fs.writeFileSync(buildFile, '{"builtAt":"2026-12-28T09:00:00.000Z"}');
  const second = await serve(t, dir, { buildFile, versioned: true });
  const again = await fetch(`${second}/`, { headers: { 'If-None-Match': page.headers.get('etag') } });
  assert.equal(again.status, 200);
  assert.match(await again.text(), /data-forge-version="2026-12-28T09:00:00\.000Z"/);
});

test('a copy that was not built calls itself local, with the time of its last file change', async (t) => {
  const dir = temp();
  fs.writeFileSync(path.join(dir, 'index.html'), '<body></body>');
  const base = await serve(t, dir, { buildFile: path.join(dir, 'none.json') });
  const { time, local } = await (await fetch(`${base}/api/version`)).json();
  assert.equal(local, true);
  assert.ok(Math.abs(Date.parse(time) - newestChange([dir, path.join(root, 'server'), path.join(root, 'server.js')])) < 2);
  assert.match(await (await fetch(`${base}/`)).text(), /data-forge-version="[^"]+" data-local>/);
  assert.equal(readBuildTime(path.join(dir, 'none.json')), null);
});

test('What\'s new: up to a dozen changes, newest first, each saying where to look, with nothing private', () => {
  const { changes } = JSON.parse(read('public/data/whats-new.json'));
  assert.ok(changes.length >= 1 && changes.length <= 12);
  assert.deepEqual(changes.map((c) => c.date), changes.map((c) => c.date).sort().reverse());
  for (const c of changes) {
    assert.ok(Number.isFinite(Date.parse(c.date)) && c.title && c.text && c.where, c.title);
    const words = `${c.title} ${c.text} ${c.where}`;
    assert.doesNotMatch(words, /@|https?:|[A-Z]:\\|\.(?:m?js|json|html|css)\b|\b(?=[0-9a-f]*\d)[0-9a-f]{7,40}\b/i, c.title);
    if (c.link) assert.ok(fs.existsSync(path.join(root, 'public', c.link.split('#')[0])), c.link);
  }
});
