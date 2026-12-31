/**
 * look-walk.js - what the look pages of the design walk keep (2026-12-30): the colours, the menus and HUD, and the logo. The pages are in
 * screens/walk-look.js, what they show is worked out in ../look/model.js, and walk.js adds these to its own actions.
 *
 * Kept on design.walk, so it is saved with the game:
 *   pal    { range, ids: { full, limited, single }, mine: [{ id, range, name, c }] }
 *   menus  { skin, layout, parts: { 'play:shooter:map': true }, titleLook }
 *   logo   { asked: names the first six were drawn for by themselves, job: { id, step, name, change } while one is being drawn, sets: [{ kind, name, from, change, items: [{ src, idea, style, mono }] }], at, pick: { set, i }, src, name, style, mono, finished, shown: ways, seen: ideas }
 *          style 'ink' is one ink, kept white: it is turned black where the ground is pale. 'flat' and 'full' are used as they are, as is one from before
 * A guess is never kept, only a pick, so a changed answer above still moves the guesses.
 */
import { eightRoles, lookModel, mineOf, paletteNow, rangeOf, skinOf } from '../look/model.js';
import { RANGES, SKINS } from '../look/lists.js';
import { rolesToOwn } from '../style/palette-logic.js';
import { cutLogo } from '../look/logo-picture.js';
import { recordFromState } from './state.js';
import { walkOf, colourChoices, heroPicOf } from './walk.js';

export const logoOf = (state) => { const l = ((state.design || {}).walk || {}).logo; return l && l.src && l.name === String(state.gameName || '').trim() ? l : null; };

/** Everything the pages draw from, for the game as it is now. */
export function lookNow(ctx, { logo = false } = {}) {
  const { state, lib } = ctx;
  const choices = colourChoices(lib, state, recordFromState(state));
  const picked = logo ? logoOf(state) : null;
  return { choices, model: lookModel({ lib, design: state.design, walk: walkOf(state), choices, heroPic: heroPicOf(state), logo: picked ? { src: picked.src, name: picked.name, ink: picked.style === 'ink' } : null }) };
}

const MAX_SETS = 4;

export function lookActions(ctx, on, { redraw }) {
  const { state } = ctx;
  const pal = () => { const w = walkOf(state); w.pal = w.pal || {}; w.pal.ids = w.pal.ids || {}; w.pal.mine = w.pal.mine || []; return w.pal; };
  const menus = () => { const w = walkOf(state); return (w.menus = w.menus || { parts: {} }); };
  const logo = () => { const w = walkOf(state); return (w.logo = w.logo || { sets: [], at: 0 }); };
  const now = () => { const c = colourChoices(ctx.lib, state, on.record()), w = walkOf(state), range = rangeOf(w, state.design.artStyle); return { range, kit: c.kit, ...paletteNow(ctx.lib, state.design, w, range, c.first) }; };
  let busy = null;
  /** The drawing goes on while they are on another page, and leaves that page alone. */
  const here = () => state.screen === 'design' && state.walkStep === 'logo';

  /** The palette on the page becomes the game's own: Forge's by its name, any other as eight colours of their own. */
  const keep = () => {
    const { range, now: p } = now(), d = state.design, forge = ctx.lib.looks.palettes[p.id];
    Object.assign(d, forge && range !== 'single' ? { palette: p.id, paletteOwn: null, paletteMade: null } : { palette: 'own', paletteOwn: rolesToOwn(eightRoles(p.c, range)), paletteMade: null });
    d.confirmed = { ...d.confirmed, palette: true };
    walkOf(state).palNow = { range, name: p.name, c: p.c };
    on.touched();
  };
  const settled = (soft) => { keep(); on.save(); if (!soft) redraw(); };

  const actions = {
    /* --- colours --- */
    walkRange(id) { if (!RANGES[id]) return; pal().range = id; state.palFilter = null; state.palDraft = null; settled(); },
    walkPalette(id) { const { range } = now(); pal().ids[range] = id; pal().range = range; settled(); },
    /** Going on without touching anything keeps what the page shows. */
    walkPaletteKeep: keep,
    /** A colour they are making. soft: while a colour is being dragged the page is not drawn again. */
    walkPaletteDraft(c, { name = null, soft = false } = {}) {
      const { range } = now(), p = pal(), id = `my-draft-${range}`;
      const old = p.mine.find((x) => x.id === id);
      p.mine = [...p.mine.filter((x) => x.id !== id), { id, range, name: name === null ? (old || {}).name || 'Your own colours' : name || 'Your own colours', c: [...c] }];
      p.ids[range] = id; p.range = range;
      if (soft) walkOf(state).palNow = null; else settled();
    },
    walkPaletteSave(name) {
      const { range, now: p } = now(), all = pal(), id = `my-${Date.now().toString(36)}`;
      const own = String(name || '').trim().slice(0, 40) || `My colours ${mineOf(walkOf(state), range).filter((x) => !x.id.startsWith('my-draft')).length + 1}`;
      all.mine = [...all.mine.filter((x) => x.id !== `my-draft-${range}`), { id, range, name: own, c: [...p.c] }].slice(-12);
      all.ids[range] = id; all.range = range; state.palOwn = false; state.palFilter = 'mine';
      settled();
    },

    /* --- menus and HUD --- */
    walkSkin(id) { if (!SKINS[id]) return; menus().skin = id; state.design.menus = SKINS[id].kit; state.design.confirmed = { ...state.design.confirmed, menus: true }; on.touched(); on.save(); redraw(); },
    walkLayout(id) { menus().layout = id; state.menuShow = 'play'; state.lookOpen = null; on.touched(); on.save(); redraw(); },
    walkPart(key, shown) { const m = menus(); m.parts = { ...(m.parts || {}), [key]: Boolean(shown) }; on.touched(); on.save(); redraw(); },
    walkTitleLook(id) { menus().titleLook = id; state.lookShow = 'title'; on.save(); redraw(); },
    walkMenusKeep() { const w = walkOf(state), { kit } = now(); w.menus = { parts: {}, ...(w.menus || {}), seen: true }; const skin = skinOf(w, kit); if (w.menus.skin && state.design.menus !== SKINS[skin].kit) state.design.menus = SKINS[skin].kit; on.touched(); on.save(); },

    /* --- the logo --- */
    walkLogoStatus() {
      if (state.logos) return;
      state.logos = { on: false, asking: true };
      const known = (yes) => { state.logos = { on: yes }; if (here()) redraw(); };
      Promise.resolve(on.getJson('/api/logo')).then((r) => known(Boolean(r && r.on)), () => known(false));
    },
    walkLogoBusy: () => busy,
    walkLogoShow(at) { logo().at = at; on.save(); redraw(); },
    /** The one they like. Its picture goes on the title screen and in the design document. */
    async walkLogoPick(set, i, make) {
      const l = logo(), name = String(state.gameName || '').trim(), from = (((l.sets || [])[set - 1] || {}).items || [])[i] || {};
      l.pick = { set, i }; redraw();
      const src = await make().catch(() => null);
      if (!src || !l.pick || l.pick.set !== set || l.pick.i !== i) return;
      Object.assign(l, { src, name, style: from.style, mono: from.mono, finished: false }); on.touched(); on.save(); redraw();
    },
    walkLogoNone() { const l = logo(); delete l.pick; delete l.src; on.touched(); on.save(); redraw(); },

    /**
     * They are on the page: the first six are drawn once for a name, without a press. Coming back, a reload or Back never draws again: what was going on is
     * picked up, and a new name is offered new ones by a button. Returns what is going on: 'draw', 'resume' or ''.
     */
    walkLogoArrive(body) {
      const l = logo(), name = String(state.gameName || '').trim();
      if (busy || !name || !state.logos || !state.logos.on) return '';
      const later = (fn) => { Promise.resolve().then(fn); };
      if (l.job) { const j = l.job; later(() => actions.walkLogoDraw(j.step, {}, { change: j.change, resume: j })); return 'resume'; }
      /* Whoever has a logo already, from before this page, is not charged for six others. */
      if ((l.asked || []).length || (l.sets || []).length || l.src) return '';
      l.asked = [name];
      on.save();
      later(() => actions.walkLogoDraw('first', body));
      return 'draw';
    },

    /** step: 'first' (six; 'nine' in a game from before), 'more' (from the one they picked, with the change they asked for) or 'finish'. Each is shown the moment it is drawn. */
    async walkLogoDraw(step, body, { change = '', resume = null } = {}) {
      if (busy) return;
      const l = logo(), name = resume ? resume.name : String(state.gameName || '').trim(), mine = busy = { step, name, ideas: [], got: [], wrong: {}, t: resume ? resume.t || Date.now() : Date.now() };
      const id = resume ? resume.id : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      l.job = { id, step, name, change, t: mine.t };
      if (step !== 'more' && step !== 'finish') l.asked = [...new Set([...(l.asked || []), name])].slice(-20);
      on.save();
      const design = state.design, draw = () => { if (here() && state.design === design) redraw(); };
      state.logoWhy = null; draw();
      let last = null;
      /* A connection that is cut (a reload, a laptop asleep) is not the end of the drawing: the job stays on the save, so the page that comes back picks it
         up, and a page that is still here picks it up itself. What was half done is never kept as if it was all of it. */
      for (let go = 0; go < 4 && !last; go += 1) { if (go) await new Promise((done) => { setTimeout(done, ctx.logoWait || 1500); }); try {
        const r = await fetch('/api/logo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step, name, change, ...body, ...(step === 'more' || step === 'finish' ? { style: l.style, mono: l.mono } : { shown: l.shown || [], seen: l.seen || [] }), job: id, ...(resume || go ? { resume: true } : {}) }) });
        const lines = r.body.getReader(), read = new TextDecoder(); let rest = '';
        const take = async (line) => {
          if (!line.trim()) return;
          const x = JSON.parse(line);
          if (x.ideas) { mine.ideas = x.ideas; draw(); } else if (x.wrong) { mine.wrong[x.i] = x.wrong; draw(); } else if (x.i !== undefined) { mine.got[x.i] = x.image ? await cutLogo(x.image, step === 'finish' ? 1600 : 1000).then((c) => ({ ...c, style: x.style, mono: x.mono }), () => null) : null; if (x.way) l.shown = [...(l.shown || []).filter((w) => w !== x.way), x.way].slice(-80); if (x.image) delete mine.wrong[x.i]; else mine.wrong[x.i] = 'gone'; if (ctx.onLogo && here()) ctx.onLogo(mine); else draw(); } else last = x;
        };
        for (;;) { const { done, value } = await lines.read(); rest += done ? '' : read.decode(value, { stream: true }); const all = rest.split('\n'); rest = done ? '' : all.pop(); for (const line of all) await take(line); if (done) break; }
      } catch { last = null; } }
      busy = null;
      delete l.job;
      if (!last || last.ok === false) state.logoWhy = (last && last.reason) || 'failed';
      const got = mine.got.filter(Boolean);
      if (got.length && step === 'finish') { Object.assign(l, { src: got[0].large, name, finished: true }); state.logoFull = got[0].full; on.touched(); } else if (got.length) {
        l.sets = [...(l.sets || []), { kind: step, name, change, items: Array.from({ length: Math.max(6, mine.got.length) }, (_, i) => (mine.got[i] ? { src: mine.got[i].small, idea: mine.ideas[i] || '', style: mine.got[i].style, mono: mine.got[i].mono } : null)) }].slice(-MAX_SETS);
        if (step !== 'more') l.seen = [...(l.seen || []), ...mine.ideas].slice(-24);
        l.at = l.sets.length; delete l.pick;
        state.logoLarge = { ...(state.logoLarge || {}), [l.sets.length]: mine.got.map((x) => x && x.large) };
        on.touched();
      }
      on.save(); draw();
    }
  };
  return actions;
}
