/**
 * scene.js - the game picture that builds up as the creator answers (the Style lab's preview, now a panel beside the questions).
 *
 * Four layers, all in the browser: the backdrop (a picture of the kind of place, from the camera angle, with no UI in it), the
 * character overlay for the camera, the UI kit (code drawn over the picture, in the palette's colours) and the palette tint and
 * the art style's grade. Nothing here is a picture of a UI combination: the UI and the colours are always drawn live.
 */

import { h } from '../guide/dom.js';
import { sceneModel } from './style.js';
import { loadKits, loadManifest } from './kit-loader.js';

const QUEST = {
  grim: 'Another soul sent to die for scraps. Bring the key, or do not come back.',
  heroic: 'Brave traveller, the island needs you! Find the iron key and return.',
  warm: 'Oh, how lovely to see you! Could you fetch the little iron key for me?',
  funny: 'Psst. Key. Iron. Tower. Do not ask why. There is cake involved. Probably a goose.'
};
const QUEST_BY_FAMILY = { 'dark-and-tense': 'grim', 'fast-and-testing': 'heroic', 'funny-and-wild': 'funny', 'calm-and-friendly': 'warm', 'big-and-curious': 'heroic' };
const FIG_CLASS = { fp: 'is-fp', third: 'is-third', top: 'is-top', side: 'is-side', iso: 'is-iso' };
const KIT_CAMERA = { 'first-person': 'first', 'over-the-shoulder': 'third', 'top-down': 'top', 'side-on': 'side', isometric: 'top', fixed: 'top', 'no-character': 'none' };

const images = new Map();
function loadImage(src) {
  if (!images.has(src)) {
    images.set(src, new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    }));
  }
  return images.get(src);
}

/** The roles as a "--sp-main: #..." style string, so the tint layers and the labels read the same colours. */
const varsOf = (roles) => Object.entries(roles).map(([k, v]) => `--sp-${k}:${v}`).join(';');

/**
 * Mount a scene panel in `host`. Returns { update(lib, record, over), setView(view), el }.
 * `over` replaces parts of the record's own picture for a moment: { roles, kit, minimap, view } (a hovered palette, a hovered kit). The Colours page
 * also passes `photo` (the picture of their own place, which stands behind everything as it is) and { els, chips: [[label, value]], figure: false, model } (mock-screens.js), where model goes straight to the kit code.
 */
export function createScene(host, { tabs = true, label = true, rich = false } = {}) {
  const canvas = h('canvas', { class: 'sp-bg', width: 960, height: 540, 'aria-hidden': 'true' });
  const wash = h('div', { class: 'sp-wash', 'aria-hidden': 'true' });
  const tint = h('div', { class: 'sp-tint', 'aria-hidden': 'true' });
  const tag = h('span', { class: 'sp-name' }, 'Player One');
  const fig = h('div', { class: 'sp-fig', 'aria-hidden': 'true', hidden: true }, h('div', { class: 'sp-fig-stack' }, tag, h('img', { alt: '' })));
  const kitHost = h('div', { class: 'sp-kit', 'aria-hidden': 'true' });
  const scan = h('div', { class: 'sp-scan', 'aria-hidden': 'true' });
  const bars = h('div', { class: 'sp-bars', 'aria-hidden': 'true' });
  const stage = h('div', { class: 'sp', role: 'img', 'aria-label': 'A mock-up of the game with its backdrop, character, interface and colours' }, canvas, wash, tint, fig, kitHost, scan, bars);
  const caption = h('p', { class: 'sp-cap', 'aria-live': 'polite' });
  const views = [['play', 'Gameplay'], ['title', 'Title screen'], ['menu', 'Pause menu'], ['popup', 'Pop-up']];
  const tabNodes = views.map(([id, text]) => h('button', { type: 'button', class: `sp-tab${id === 'play' ? ' is-on' : ''}`, 'data-view': id, on: { click: () => setView(id) } }, text));
  const root = h('div', { class: 'sp-wrap' }, stage, tabs ? h('div', { class: 'sp-tabs', role: 'group', 'aria-label': 'What to preview' }, ...tabNodes) : null, label ? caption : null);
  host.append(root);

  let view = 'play';
  let last = null;
  let kv = null;
  let token = 0;
  let drawn = null; // { kit, model, stats, lib, KitView } the kit as last drawn, so a toast can redraw only it
  let toast = null;
  const TOASTS = [{ text: 'Objective complete', role: 'success', icon: '✓' }, { text: 'New item: Iron key', role: 'accent', icon: '+' }, { text: 'Low health', role: 'warning', icon: '!' }, { text: 'Checkpoint saved', role: 'success', icon: '✓' }];
  let tick = 0;
  function drawKit() {
    if (!drawn) return;
    const { kit, model, stats, lib, KitView } = drawn;
    kv.set(kit, { ...model, toast: model.view === 'play' ? toast : null });
    if (model.view === 'play' && stats.length) {
      const chips = statChips(lib, kit, model, stats, KitView);
      kv.layer.querySelector('.kv').append(chips);
      if (model.lettering) clearOf(chips, kv.layer);
    }
  }
  /* A toast every few seconds on the gameplay view, so the accent, success and warning colours are seen in use. */
  if (rich) {
    const timer = setInterval(() => {
      if (!stage.isConnected && stage.isConnected !== undefined) return;
      if (!drawn || drawn.model.view !== 'play') return;
      toast = TOASTS[tick++ % TOASTS.length];
      drawKit();
      setTimeout(() => { toast = null; drawKit(); }, 2600);
    }, 4200);
    if (timer && timer.unref) timer.unref();
  }

  function setView(v) {
    view = v;
    tabNodes.forEach((b) => b.classList.toggle('is-on', b.dataset.view === v));
    if (last) update(...last);
  }

  async function update(lib, record, over = {}) {
    last = [lib, record, over];
    const mine = ++token;
    const [{ KitView, KitLib }, manifest] = await Promise.all([loadKits(), loadManifest()]);
    if (mine !== token) return;
    const m = sceneModel(lib, record, manifest);
    if (!m) return;
    const roles = over.roles || m.roles;
    const kitId = over.kit || m.kit;
    const kit = KitLib.kits[kitId] || KitLib.kits.clean;
    const minimap = over.minimap || m.minimap;
    stage.style.cssText = varsOf(roles);
    /* 1. the backdrop, graded by the art style and the light (drawn small first for the pixel looks) */
    /* Their own picture already has the art style, the light and the fog in it. */
    const recipe = over.photo ? {} : m.recipe;
    const filter = over.photo ? '' : [recipe.css, m.light.css].filter(Boolean).join(' ');
    canvas.style.filter = filter;
    const pix = recipe.pix;
    const w = pix || 960;
    const hgt = Math.round((w * 9) / 16);
    if (canvas.width !== w) { canvas.width = w; canvas.height = hgt; }
    canvas.classList.toggle('is-pix', Boolean(pix));
    if (over.photo || m.backdrop) {
      const img = await loadImage(over.photo || m.backdrop);
      if (mine !== token) return;
      if (img) {
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = !pix;
        const ar = img.naturalWidth / img.naturalHeight;
        const target = w / hgt;
        let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
        if (ar > target) { sw = sh * target; sx = (img.naturalWidth - sw) / 2; } else { sh = sw / target; sy = (img.naturalHeight - sh) / 2; }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, hgt);
      }
    }
    /* light, fog and the palette tint */
    wash.style.background = over.photo ? 'none' : [m.light.wash ? `linear-gradient(${m.light.wash},${m.light.wash})` : null, m.fog ? `linear-gradient(rgba(235,240,248,${m.fog}),rgba(235,240,248,${m.fog}))` : null].filter(Boolean).join(',') || 'none';
    wash.classList.toggle('is-vignette', Boolean(!over.photo && m.light.vignette));
    tint.classList.toggle('is-strong', Boolean(over.photo));
    tint.style.background = `linear-gradient(180deg, ${roles.main}, ${roles.background} 70%)`;
    /* 2. the character overlay for the camera */
    if (m.figure && over.figure !== false && (over.view || view) === 'play') {
      fig.hidden = false;
      fig.className = `sp-fig ${FIG_CLASS[m.figureCam] || ''}`;
      const img = fig.querySelector('img');
      if (img.getAttribute('src') !== m.figure) img.src = m.figure;
      tag.style.cssText = `color:${roles.main};background:${roles.panel}cc;border-color:${roles.main}`;
      tag.hidden = m.figureCam !== 'third' && m.figureCam !== 'side';
      fig.style.filter = `drop-shadow(0 0 .5cqw ${roles.accent})`;
    } else fig.hidden = true;
    /* 3. the UI kit, in the palette's colours */
    if (!kv) kv = KitView.mount(kitHost);
    const quest = QUEST[QUEST_BY_FAMILY[toneFamilyId(lib, record.tone)] || 'warm'];
    const els = rich ? ['health', 'objective', 'abilities', 'prompts', 'timer'] : m.els;
    const model = { colors: roles, shape: 'between', els, mm: minimap === 'none' && rich ? 'circle' : minimap, combat: m.combat, camera: KIT_CAMERA[record.camera] || 'third', view: over.view || view, questText: quest, gameName: record.name || 'Your Game', ...(over.model || {}) };
    if (over.els) model.els = over.els;
    drawn = { kit, model, stats: rich ? [] : over.chips || m.stats, lib, KitView };
    drawKit();
    stage.dataset.look = m.look;
    stage.dataset.kit = kit.id;
    scan.hidden = !recipe.scan;
    bars.hidden = !recipe.bars;
    /* a caption: what picture this is, and when it is a stand-in */
    const kinds = lib.style.kinds;
    caption.textContent = `${kinds[m.found ? m.found.kind : m.wantedKind] || ''} · ${lib.style.looks[m.look].label} · ${kit.label}${m.exact || !manifest.scenes.length ? '' : ' (nearest picture shown)'}`;
  }

  return { update, setView, el: root, stage };
}

const toneFamilyId = (lib, tone) => {
  const f = (lib.toneFamilies || []).find((x) => (x.tones || []).includes(tone));
  return f ? f.id : null;
};

/** Moves the counters to the first free strip of the screen: top middle, top right, top left, bottom middle, under the top edge. */
function clearOf(chips, layer) {
  const taken = [...layer.querySelectorAll('.kv-el')].map((e) => [e.offsetLeft, e.offsetTop, e.offsetLeft + e.offsetWidth, e.offsetTop + e.offsetHeight]).filter((r) => r[2] > r[0]);
  const w = chips.offsetWidth;
  const tall = chips.offsetHeight;
  if (!w) return;
  const mid = (1280 - w) / 2;
  const spots = [[mid, 16], [1254 - w, 16], [26, 16], [mid, 700 - tall], [26, 700 - tall], [1254 - w, 700 - tall], [mid, 96]];
  const free = spots.find(([x, y]) => !taken.some((r) => x < r[2] + 10 && x + w > r[0] - 10 && y < r[3] + 6 && y + tall > r[1] - 6));
  if (free) chips.style.transform = `translate(${Math.round(free[0] - chips.offsetLeft)}px, ${free[1] - chips.offsetTop}px)`;
}

/** The score, round, money and other counters the kit code does not draw: one chip each, on the kit's own strip part. */
function statChips(lib, kit, model, ids, KitView) {
  const shown = ids.slice(0, 4);
  if (Array.isArray(shown[0])) {
    return h('div', { class: 'sp-count' }, ...shown.map(([label, value]) => h('div', { style: `color:${((kit.ink && model.paperInks) || model.inks || {}).text || ''};background-image:${KitView.part(kit, 'strip', 168, 74, model)}` }, h('small', {}, label), h('b', {}, value))));
  }
  return h('div', { class: 'sp-chips' }, ...shown.map((id, i) => {
    const [label, value] = lib.style.statChips[id];
    return h('div', { class: 'sp-chip', style: `left:${640 - shown.length * 110 + i * 220}px;background-image:${KitView.part(kit, 'strip', 210, 52, model)}` }, h('small', {}, label), h('b', {}, value));
  }));
}
