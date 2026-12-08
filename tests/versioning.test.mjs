import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../server.js';
import { versionScript, versionHtml, moduleGraph, pageModules, computeBuildId } from '../server/versioning.mjs';
import { buildManifest } from '../tools/icon-manifest.mjs';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('a script\'s import lines and quoted .json addresses get the build id; other strings and outside addresses do not', () => {
  const out = versionScript(
    "import { a } from './a.js';\nexport * from '../b/c.js';\nimport './side.js';\nconst m = await import('./lazy.js');\nimport x from 'https://cdn/x.js';\nfetch('data/x.json', { cache: 'no-cache' });\nfetch(`data/library/${file}`, { cache: 'no-cache' });\nconst t = 'not a path.json';\nconst e = '.json';",
    'abc123'
  );
  assert.match(out, /from '\.\/a\.js\?v=abc123'/);
  assert.match(out, /from '\.\.\/b\/c\.js\?v=abc123'/);
  assert.match(out, /import '\.\/side\.js\?v=abc123'/);
  assert.match(out, /import\('\.\/lazy\.js\?v=abc123'\)/);
  assert.match(out, /https:\/\/cdn\/x\.js'/);
  assert.match(out, /fetch\('data\/x\.json\?v=abc123'\)/, 'and the re-check option is dropped, which would defeat the cache');
  assert.match(out, /`data\/library\/\$\{file\}\?v=abc123`\)/);
  assert.match(out, /'not a path\.json'/);
  assert.match(out, /const e = '\.json'/);
});

test('a page gets versioned script and style addresses, modulepreload links and font preloads, and outside links are left alone', () => {
  const out = versionHtml('<head><link rel="stylesheet" href="css/a.css"><link href="https://fonts.x/y.css" rel="stylesheet"></head><script type="module" src="js/app.js"></script>', 'abc123', { preloads: ['/js/app.js', '/js/b.js'], fonts: ['/assets/fonts/f.woff2'] });
  assert.match(out, /href="css\/a\.css\?v=abc123"/);
  assert.match(out, /src="js\/app\.js\?v=abc123"/);
  assert.match(out, /href="https:\/\/fonts\.x\/y\.css"/);
  assert.match(out, /<link rel="modulepreload" href="\/js\/b\.js\?v=abc123">/);
  assert.match(out, /rel="preload" as="font"[^>]*f\.woff2/);
});

test('the module graph follows static imports (not dynamic ones) and the page lists its module scripts', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-ver-'));
  fs.mkdirSync(path.join(dir, 'js/sub'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'js/app.js'), "import { b } from './sub/b.js';\nexport { c } from './c.js';\nimport('./lazy.js');\n");
  fs.writeFileSync(path.join(dir, 'js/sub/b.js'), "import '../d.js';\n");
  for (const f of ['c.js', 'd.js', 'lazy.js']) fs.writeFileSync(path.join(dir, 'js', f), 'export const x = 1;\n');
  const html = '<script type="module" src="js/app.js"></script>';
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  assert.deepEqual(pageModules(dir, path.join(dir, 'index.html'), html), ['js/app.js']);
  assert.deepEqual(moduleGraph(dir, 'js/app.js').sort(), ['js/app.js', 'js/c.js', 'js/d.js', 'js/sub/b.js']);
  assert.equal(computeBuildId(dir), computeBuildId(dir), 'the build id is stable');
});

test('a versioned server keeps ?v= files for a year, keeps pages fresh, and an old address still works', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-ver2-'));
  fs.mkdirSync(path.join(dir, 'js'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<head></head><script type="module" src="js/app.js"></script>');
  fs.writeFileSync(path.join(dir, 'js/app.js'), "import './b.js';\nfetch('data/x.json');\n");
  fs.writeFileSync(path.join(dir, 'js/b.js'), 'export {};\n');
  const server = createServer(dir, { versioned: true, sitePin: 'off' });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const page = await fetch(`${base}/index.html`);
    const html = await page.text();
    const v = html.match(/js\/app\.js\?v=([0-9a-f]+)/)?.[1];
    assert.ok(v, 'the page names the build id');
    assert.equal(page.headers.get('cache-control'), 'no-cache');
    assert.match(html, /rel="modulepreload" href="\/js\/b\.js\?v=/);
    const js = await fetch(`${base}/js/app.js?v=${v}`);
    assert.equal(js.headers.get('cache-control'), 'public, max-age=31536000, immutable');
    assert.match(await js.text(), /import '\.\/b\.js\?v=/);
    assert.equal((await fetch(`${base}/js/app.js`)).headers.get('cache-control'), 'no-cache');
    assert.equal((await fetch(`${base}/js/b.js?v=${v}`)).status, 200);
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('a server that is not asked to version leaves files exactly as they are', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-ver3-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<script type="module" src="a.js"></script>');
  fs.writeFileSync(path.join(dir, 'a.js'), "import './b.js';\n");
  const server = createServer(dir, { sitePin: 'off' });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    assert.equal(await (await fetch(`${base}/a.js`)).text(), "import './b.js';\n");
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('the reel icon manifest lists exactly the icons that have all three masks, and is up to date', () => {
  const live = JSON.parse(fs.readFileSync(path.join(root, 'public/concepts/_media/randomiser/icons.json'), 'utf8'));
  const fresh = buildManifest();
  assert.deepEqual(live, fresh, 'run: node tools/icon-manifest.mjs');
  assert.ok(live.icons.length >= 60);
});

test('the Randomiser no longer fetches Inter Tight from Google: it is self-hosted', () => {
  assert.ok(fs.existsSync(path.join(root, 'public/assets/fonts/inter-tight-latin-variable.woff2')));
  const tokens = fs.readFileSync(path.join(root, 'public/css/tokens.css'), 'utf8');
  assert.match(tokens, /font-family: "Inter Tight"/);
  for (const page of ['index.html', 'randomise.html', 'design-chat.html', 'course.html']) {
    assert.doesNotMatch(fs.readFileSync(path.join(root, 'public', page), 'utf8'), /fonts\.googleapis\.com\/css2\?family=Inter\+Tight/, page);
  }
});
