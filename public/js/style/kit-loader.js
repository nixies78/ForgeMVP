/**
 * kit-loader.js - loads the UI kit code (public/js/style/kit/*.js, ported from ForgeStyleLab) the first time a screen needs it.
 * The kit files are plain scripts that set window.KitLib, window.KitView, window.Kitdocs and window.KitPack, so they load in order.
 */
const FILES = ['kitlib.js', 'kits-a.js', 'kits-b.js', 'kitview.js', 'kitdocs.js', 'kitpack.js'];
let loading = null;

function addScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.append(s);
  });
}

/** Resolves with { KitLib, KitView, KitPack, Kitdocs } once every kit script has loaded (once only). */
export function loadKits() {
  if (window.KitLib && window.KitView && window.KitPack) return Promise.resolve(globals());
  if (!loading) {
    loading = FILES.reduce((p, f) => p.then(() => addScript(`/js/style/kit/${f}`)), Promise.resolve()).then(globals);
    loading.catch(() => { loading = null; });
  }
  return loading;
}
const globals = () => ({ KitLib: window.KitLib, KitView: window.KitView, KitPack: window.KitPack, Kitdocs: window.Kitdocs });

let manifestPromise = null;
/** public/scenes/manifest.json: which backdrop and figure pictures exist. A missing file means no pictures yet. */
export function loadManifest() {
  if (!manifestPromise) manifestPromise = fetch('/scenes/manifest.json').then((r) => (r.ok ? r.json() : { scenes: [], figures: [] })).catch(() => ({ scenes: [], figures: [] }));
  return manifestPromise;
}
