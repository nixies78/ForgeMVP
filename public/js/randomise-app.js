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
import { mountStepGradient } from './steps-gradient.js';
import { PURPOSES } from './project-scope.js';

const fetchJson = async (url) => {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
};

const devMode = new URLSearchParams(location.search).get('dev') === '1';
const startBtn = document.getElementById('start-doc');
const statusEl = document.getElementById('status');
const purposeEl = document.getElementById('purpose');
if (purposeEl) for (const p of PURPOSES) purposeEl.append(new Option(p.label, p.id));
let current = null;
/* The example thumbnail under the pitch (a mockup waiting on legal): drawn once the island's name is known. */
const exampleThumb = mountExampleThumbnail({
  section: document.getElementById('example-thumb-block'),
  frame: document.getElementById('example-thumb'),
  anotherBtn: document.getElementById('example-thumb-another')
});

/* The "How this works" dots, coloured along the accent ramp (js/steps-gradient.js): one --mix per bullet, so a
   fourth <li> interpolates without a rule of its own. Mounted here rather than inside main() because it is
   page furniture - the section is drawn whatever the reels do, and it is the sheet that owns the colour. */
mountStepGradient();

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
    location.href = handOverUrl(recordFromSpin(current, lib, purposeEl ? purposeEl.value : null));
  });

  await mountRandomiserTool({
    dataUrl: 'data/randomiser.json',
    imageRoot: 'concepts/_media/randomiser',
    filterReels: (reels) => filterReelsByLibrary(reels, offered),
    /* THE HOLDS DO NOT COME BACK THROUGH A RELOAD. This page spins the moment it opens, and the machine
       writes the spin - and, until this option existed, the holds with it - into the URL, so a refresh
       handed the visitor back a machine with one reel frozen and the other two turning. The owner's report:
       "i also reloaded the page and one reel stayed locked. is this intentional? i feel that should reset."
       It should, and it was not: nothing in this page holds a reel by design. `restoreHolds: false` keeps
       the URL as the description of the pitch alone - the flavour, the game type and the hook are still
       written and still read back, so a deep link to a spin lands on that spin exactly as it did - and
       leaves the holds out of it, so a reload starts with nothing held. See reel-machine.js for the
       mechanism and the mockups that still want the old behaviour. */
    restoreHolds: false,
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
