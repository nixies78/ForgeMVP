#!/usr/bin/env node
/**
 * asset-library.mjs - look after the shared asset library on the live build loop (14 Dec 2026).
 *
 *   node tools/asset-library.mjs import [file]         load or refresh entries (default: the seed file). Safe to repeat:
 *                                                      it adds new paths, adds tags, raises checked versions, never downgrades.
 *   node tools/asset-library.mjs export [file]         write every entry to a file (default: support/assets/fortnite-library.json),
 *                                                      the copy kept in git so the library survives a lost database
 *   node tools/asset-library.mjs stats                 counts by status, theme and source; what builds flagged
 *   node tools/asset-library.mjs recheck <version>     after a UEFN update: write .local/asset-recheck-<version>.md, the list of
 *                                                      entries not yet checked on that version, as a prompt for an agent with
 *                                                      the UEFN editor tools (see support/assets/README.md)
 *
 * Options: --server <url> (default: public/buildloop.json), --engine uefn.
 * Reads the team code from the git-ignored .local/buildloop.code (or BUILDLOOP_TEAM_CODE) and never prints it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); if (i < 0) return dflt; const v = args[i + 1]; args.splice(i, 2); return v; };
const server = (opt('server', null) || JSON.parse(fs.readFileSync(path.join(root, 'public', 'buildloop.json'), 'utf8')).url).replace(/\/+$/, '');
const engine = opt('engine', 'uefn');
const [cmd, arg] = args;
const SEED = path.join(root, 'support', 'assets', 'fortnite-library-seed.json');

const codeFile = path.join(root, '.local', 'buildloop.code');
const code = (process.env.BUILDLOOP_TEAM_CODE || (fs.existsSync(codeFile) ? fs.readFileSync(codeFile, 'utf8') : '')).trim();

async function api(route, body) {
  if (!code) throw new Error('No team code: put it in .local/buildloop.code (git-ignored) or BUILDLOOP_TEAM_CODE.');
  const sep = route.includes('?') ? '&' : '?';
  const res = await fetch(`${server}${route}${sep}engine=${engine}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${code}` },
    body: body ? JSON.stringify(body) : undefined
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${route} answered ${res.status}: ${out.error || '(no message)'}${res.status === 404 ? ' (is the library on this server yet? It needs the redeploy in support/assets/README.md)' : ''}`);
  return out;
}

const count = (rows, key) => Object.entries(rows.reduce((m, r) => ({ ...m, [r[key] || '-']: (m[r[key] || '-'] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ');

async function main() {
  if (cmd === 'import') {
    const file = path.resolve(arg || SEED);
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const out = await api('/api/library/import', { entries: data.entries, engine_version: data.engine_version || null, note: `import ${path.basename(file)} ${data.version || ''}`.trim() });
    console.log(`Imported ${path.relative(root, file)}: ${out.added} added, ${out.updated} updated, ${out.unchanged} unchanged.`);
    if (out.skipped.length) console.log(`Skipped (bad path or no kind): ${out.skipped.join(', ')}`);
    return;
  }
  if (cmd === 'export') {
    const file = path.resolve(arg || path.join(root, 'support', 'assets', 'fortnite-library.json'));
    const { entries, library_version } = await api('/api/library');
    const keep = entries.map((e) => ({
      path: e.path, kind: e.kind, theme: e.theme, caption: e.title, tags: e.tags, zones: e.zones, genres: e.genres, size: e.size, size_m: e.size_m || undefined,
      memory_kb: e.memory_kb ?? undefined, notes: e.notes || undefined, source: e.source, licence: e.licence || undefined, status: e.status, verified_version: e.checked_on || undefined,
      replaced_by: e.replaced_by || undefined, uses: e.uses, score: e.score ?? undefined
    }));
    const doc = { _note: `Export of the Forge asset library from the build loop (library ${library_version}). Re-import with node tools/asset-library.mjs import <this file>. Paths, tags and checks only: no build or person data.`, exported: new Date().toISOString().slice(0, 10), engine, entries: keep };
    fs.writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
    console.log(`Wrote ${keep.length} entries to ${path.relative(root, file)}.`);
    return;
  }
  if (cmd === 'stats') {
    const { entries } = await api('/api/library');
    console.log(`${entries.length} entries. Status: ${count(entries, 'status')}.`);
    console.log(`Themes: ${count(entries, 'theme')}.`);
    console.log(`Sources: ${count(entries, 'source')}. Checked on: ${count(entries, 'checked_on')}.`);
    const flagged = entries.filter((e) => ['flagged', 'broken'].includes(e.status));
    for (const e of flagged) console.log(`  ${e.status}: ${e.path} (${e.flags} reports)`);
    const added = entries.filter((e) => e.added_by_build);
    if (added.length) console.log(`${added.length} added by builds, ${added.filter((e) => e.status === 'unverified').length} of them not yet placed.`);
    return;
  }
  if (cmd === 'recheck') {
    if (!arg || !/^\d+(\.\d+)*$/.test(arg)) throw new Error('Give the new engine version, for example: recheck 45.00');
    const { entries } = await api(`/api/library?stale_for=${arg}`);
    const todo = entries.filter((e) => e.stale && !['retired'].includes(e.status));
    const file = path.join(root, '.local', `asset-recheck-${arg}.md`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, [
      `# Re-check the Forge asset library on UEFN ${arg}`,
      '',
      `${todo.length} of ${entries.length} entries have not been seen working on ${arg} yet. In a blank UEFN ${arg} project, with the uefn and`,
      'forge-build-reporter MCP servers connected:',
      '',
      `1. Call \`start_run\` (engine uefn, engine_version ${arg}, game_name "Asset library recheck ${arg}").`,
      '2. For each path below: place it with `EditorToolset.LevelToolset.AddToSceneFromAsset`, look at it, then call',
      '   `report_library_asset` with outcome `works` (it placed and looks right), `missing` (the path is gone) or `broken`',
      '   (it loads wrong). Where you can, send `details.size_m` (bounds in metres) and `details.memory_kb`. Delete it again.',
      '3. For a missing one, search the editor (`SemanticSearchToolset`, empty classFilter) for the same thing; add what you find with',
      '   `add_library_asset` (placed: true) and say in the missing report\'s note which path replaces it.',
      '4. Call `finish_run`. Then a person retires what stayed missing, on the library page, naming its replacement.',
      '',
      ...todo.map((e) => `- [ ] \`${e.path}\` ${e.kind}, ${e.theme || '-'}: ${e.title || ''} (last checked ${e.checked_on || 'never'}${e.status !== 'verified' ? `, ${e.status}` : ''})`),
      ''
    ].join('\n'));
    console.log(`${todo.length} entries to re-check on ${arg}: wrote ${path.relative(root, file)}.`);
    return;
  }
  console.log('Usage: node tools/asset-library.mjs import [file] | export [file] | stats | recheck <version>   [--server <url>] [--engine uefn]');
  process.exitCode = 2;
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
