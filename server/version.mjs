/**
 * version.mjs - when this copy of Forge last changed, for the line at the foot of every page.
 *
 * The live site: the time its image was built. The Dockerfile writes it to server/build-info.json during the build, so
 * nobody types it and going back to an older version shows that version's own time.
 * A copy with no such file is a local copy: its time is the last change to the files it runs from.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const VERSION_PATH = '/api/version';
export const BUILD_FILE = fileURLToPath(new URL('./build-info.json', import.meta.url));

/** The build's own time as an ISO string, or null when this copy was not built. */
export function readBuildTime(file = BUILD_FILE) {
  try {
    const t = Date.parse(JSON.parse(fs.readFileSync(file, 'utf8')).builtAt);
    return Number.isFinite(t) ? new Date(t).toISOString() : null;
  } catch {
    return null;
  }
}

/** The newest modified time (ms) among these files and folders. */
export function newestChange(targets) {
  let newest = 0;
  const visit = (p) => {
    let st;
    try { st = fs.statSync(p); } catch { return; }
    if (!st.isDirectory()) { newest = Math.max(newest, st.mtimeMs); return; }
    for (const name of fs.readdirSync(p)) if (name !== 'node_modules') visit(path.join(p, name));
  };
  for (const t of targets) visit(t);
  return newest;
}

/**
 * { time, local } for this server. `watched` gives the time (ms) of the last edit seen since it started, so a local copy
 * stays right without reading the whole folder again for each page.
 */
export function createVersion({ targets, buildFile = BUILD_FILE, watched = () => 0 }) {
  const built = readBuildTime(buildFile);
  if (built) return () => ({ time: built, local: false });
  const atStart = newestChange(targets);
  return () => ({ time: new Date(Math.max(atStart, watched())).toISOString(), local: true });
}

/** Adds the version line's script to a page, just before </body>, carrying the version the page was served by. */
export function injectVersion(html, { time, local }) {
  const tag = `<script type="module" src="/js/version-line.js" data-forge-version="${time}"${local ? ' data-local' : ''}></script>`;
  const at = html.lastIndexOf('</body>');
  return at === -1 ? html + tag : html.slice(0, at) + tag + html.slice(at);
}
