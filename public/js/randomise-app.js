/**
 * randomise-app.js - Forge's randomiser page (public/randomise.html).
 *
 * The page is the approved 2c-portrait mockup made real. The machine, its sound, the label fitter and the
 * result block are the mockups' own (randomiser-tool.js, reel-machine.js), mounted here with three page
 * options: the data and images as seen from the site root, and a filter that leaves on the reels only what
 * the content library can build a document for. The one new behaviour is the way forward: "Start a design
 * document from this" turns the spin into a design record and opens the guide on it.
 */

import { mountRandomiserTool } from './randomiser-tool.js';
import { loadLibrary } from './gdd-library.js';
import { offeredIds } from './design-record.js';
import { parseData, DATA_URL } from './guide/data.js';
import { filterReelsByLibrary, recordFromSpin, handOverUrl } from './randomise-page.js';
import { islandFor } from './island-names.js';
import { mountExampleThumbnail } from './example-thumbnail.js';

const fetchJson = async (url) => {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
};

const devMode = new URLSearchParams(location.search).get('dev') === '1';
const startBtn = document.getElementById('start-doc');
const statusEl = document.getElementById('status');
let current = null;
/* The example thumbnail under the pitch (a mockup waiting on legal): drawn once the island's name is known. */
const exampleThumb = mountExampleThumbnail({
  section: document.getElementById('example-thumb-block'),
  frame: document.getElementById('example-thumb'),
  anotherBtn: document.getElementById('example-thumb-another')
});

async function main() {
  let lib, offered;
  try {
    const [library, raw] = await Promise.all([
      loadLibrary((file) => fetchJson(`data/library/${file}`)),
      fetchJson(DATA_URL)
    ]);
    lib = library;
    offered = offeredIds(lib, { devMode, dataset: parseData(raw) });
  } catch (err) {
    if (statusEl) {
      statusEl.textContent = `Couldn't load the reels (${err.message}). Reload to try again.`;
      statusEl.classList.add('is-error');
    }
    return;
  }

  startBtn.addEventListener('click', () => {
    if (!current) return;
    location.href = handOverUrl(recordFromSpin(current, lib));
  });

  await mountRandomiserTool({
    dataUrl: 'data/randomiser.json',
    imageRoot: 'concepts/_media/randomiser',
    filterReels: (reels) => filterReelsByLibrary(reels, offered),
    onResult: (r) => {
      current = r ? { flavour: r.flavour, type: r.type, hook: r.hook } : null;
      startBtn.disabled = !current;
      showIslandName(current, lib);
    }
  });
}

/** The island's name for this spin: the same name the design document will suggest for it. */
let nameRequest = 0;
async function showIslandName(spin, lib) {
  const el = document.getElementById('island-name');
  if (!el) return;
  const ask = ++nameRequest;
  if (!spin) {
    el.hidden = true;
    exampleThumb.show(null);
    return;
  }
  const record = recordFromSpin(spin, lib);
  const reels = await reelsPromise;
  const island = reels ? await islandFor(record, reels, (file) => fetch(`data/island-names/${file}`).then((res) => (res.ok ? res.json() : Promise.reject(new Error(res.status))))) : null;
  if (ask !== nameRequest) return;
  el.textContent = island ? island.name : '';
  el.hidden = !island;
  /* The kit takes the names exactly as randomiser.json spells them; the reels hand over whole items. */
  exampleThumb.show({ flavour: spin.flavour.name, type: spin.type.name, hook: spin.hook.name }, island ? island.name : '');
}
const reelsPromise = fetch('data/randomiser.json').then((res) => (res.ok ? res.json() : null)).catch(() => null);

main();
