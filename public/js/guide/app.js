/**
 * The application: load the data, own the session, route the screens, and pass every screen the same
 * small set of actions.
 *
 * Deliberate differences from v1's structure, all of them consequences of the improvements plan:
 *   - the data is fetched once from one file rather than duplicated into the page;
 *   - the screens are separate modules rather than template literals inside one 230 KB file;
 *   - every handler is an addEventListener callback, never an `onclick="..."` string;
 *   - the router owns which screen is showing, so Back and refresh behave;
 *   - nothing is re-rendered wholesale except the screen region, so the header and the toggle keep
 *     their state and their focus.
 */

import { loadData } from './data.js';
import { browserStorage, createStore } from './store.js';
import { applySavedGame, applyRecordToState, createDesign, createState, nextDesignStep, nextUnanswered, predecessor, progressFor, recordAnswer, recordFromState, savedGameNotice, trailFor, walkthroughSteps } from './state.js';
import { loadLibrary } from '../gdd-library.js';
import { applyDefaults, isRealBrand, offeredIds, readyToSign, recordFromQuery, SHAPE_FIELDS } from '../design-record.js';
import { buildGddDocument } from '../gdd-document.js';
import { islandFor } from '../island-names.js';
import { applyRoute, parseHash, startRouter, toHash } from './router.js';
import { measureHeader, measureHeight } from './chrome.js';
import { parseShare, shareUrl } from './share.js';
import { saveSession, restoreSession, sessionStore } from './session-keep.js';
import { UI, WALKTHROUGH_STEPS } from './content.js';
import { fill } from './dom.js';
import { crumbs } from './render/ui.js';

import { renderHome } from './screens/home.js';
import { renderCategory } from './screens/category.js';
import { renderGameType } from './screens/gametype.js';
import { renderQuestion } from './screens/question.js';
import { renderBrand } from './screens/brand.js';
import { renderRestriction } from './screens/restriction.js';
import { renderSummary, SUMMARY_LAYOUTS } from './screens/summary.js';
import { renderExperience } from './screens/experience.js';
import { renderWalkthrough } from './screens/walkthrough.js';
import { renderPlaceholder } from './screens/placeholder.js';
import { renderShape } from './screens/shape.js';
import { renderSetting } from './screens/setting.js';
import { renderTone } from './screens/tone.js';
import { renderSignoff } from './screens/signoff.js';

const SCREENS = {
  home: renderHome,
  category: renderCategory,
  gametype: renderGameType,
  question: renderQuestion,
  shape: renderShape,
  brand: renderBrand,
  restriction: renderRestriction,
  setting: renderSetting,
  tone: renderTone,
  signoff: renderSignoff,
  summary: renderSummary,
  experience: renderExperience,
  walkthrough: renderWalkthrough,
  placeholder: renderPlaceholder
};

const SCREEN_TITLES = {
  home: 'Design a game',
  category: 'Game category',
  gametype: 'Game type',
  question: 'Questions',
  shape: 'How it plays',
  brand: 'Brand template',
  restriction: 'Usage rules',
  setting: 'Setting',
  tone: 'Tone',
  signoff: 'Design document',
  summary: 'Summary',
  experience: 'Experience level',
  walkthrough: 'Build walkthrough',
  placeholder: 'Not built yet'
};

/* ------------------------------------ elements ------------------------------------ */

const els = {
  screen: document.getElementById('screen'),
  progressBar: document.getElementById('progressBar'),
  progressLabel: document.getElementById('progressLabel'),
  /* Dev mode lives in the footer as of 1.2.0. Same element ids, so its wiring below did not change:
   * only the markup, which moved from the header into the utility bar and is styled as a link there. */
  devButton: document.getElementById('devModeButton'),
  devState: document.getElementById('devModeState'),
  devWrap: document.getElementById('devModeWrap'),
  crumbs: document.getElementById('crumbs'),
  appHead: document.getElementById('appHead'),
  footerStatus: document.getElementById('footerStatus'),
  statusDot: document.getElementById('statusDot'),
  siteHeader: document.getElementById('siteHeader'),
  bootError: document.getElementById('bootError'),
  bootErrorText: document.getElementById('bootErrorText')
};

/** Set immediately: the page's watchdog uses this to tell "still loading" from "module never ran". */
document.documentElement.dataset.appReady = 'true';

/* ------------------------------------ boot ------------------------------------ */

boot().catch((error) => {
  showBootError(error);
});

async function boot() {
  let data;
  let lib;
  try {
    data = await loadData();
    /* The content library the design document is assembled from (public/data/library/). It also decides
     * which game types, settings, brands and tones a creator is offered. */
    lib = await loadLibrary(async (file) => {
      const res = await fetch(`data/library/${file}`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
      return res.json();
    });
  } catch (error) {
    showBootError(error);
    return;
  }
  /* The randomiser's reels, for the island names (island-names.js): a design's setting, game type and tone
   * are looked up by the reel names the names were written for. Without them a game simply gets no
   * suggested name. */
  let reels = null;
  try {
    const res = await fetch('data/randomiser.json', { cache: 'no-cache' });
    if (res.ok) reels = await res.json();
  } catch {
    reels = null;
  }

  const store = createStore(browserStorage());
  const migration = store.migrateLegacy();

  /* ?dev=1 wins over the stored preference, so a dev link can be shared. */
  const devFromQuery = new URLSearchParams(window.location.search).get('dev');
  const devMode = devFromQuery === '1' ? true : devFromQuery === '0' ? false : store.getDevMode(data.defaultDevMode);

  /* Same rule for the summary's layout switch: `?layout=new` in the address bar wins, so two tabs
   * can hold the two designs side by side; otherwise this browser's own last choice, and otherwise
   * the layout the app shipped with. */
  const layoutFromQuery = new URLSearchParams(window.location.search).get('layout');
  const summaryLayout =
    layoutFromQuery === 'new' || layoutFromQuery === 'classic'
      ? layoutFromQuery
      : store.getSummaryLayout('classic', SUMMARY_LAYOUTS);

  const state = createState(data, {
    devMode,
    summaryLayout,
    summaryBarOpen: store.getSummaryBarOpen(true)
  });

  /* A shared session in the query string seeds the state, so a link into the middle of the flow has
   * something to resolve against — and so a plan can be sent to someone else. */
  const shared = parseShare(window.location.search, data);
  if (shared.gameTypeKey) {
    const type = data.gameTypes[shared.gameTypeKey];
    state.categoryKey = type.category;
    state.gameTypeKey = shared.gameTypeKey;
    state.brandKey = shared.brandKey;
    state.previewBrandKey = shared.brandKey;
    state.answers = shared.answers;
    if (shared.devMode !== null) state.devMode = shared.devMode;
  }

  /* A hand-over from the randomiser or the AI chat: the design record in the query string
   * (design-record.js recordToQuery). It seeds the session, and the query is then taken out of the address
   * bar so a reload does not seed it a second time over the creator's later choices. */
  const handover = recordFromQuery(window.location.search, { dataset: data, lib });
  if (handover.record) {
    applyRecordToState(state, handover.record, data);
    if (handover.ignored.length) {
      state.notice = { tone: 'warn', text: `Part of what was handed over could not be used: ${handover.ignored.join('; ')}.` };
    }
    try {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
    } catch {
      /* the address bar is the lesser half of this */
    }
  }

  /* No share link and no hand-over in the address: this may be a reload of a game in progress, so bring it back
   * (session-keep.js) instead of starting again from nothing. */
  if (!shared.gameTypeKey && !handover.record) restoreSession(sessionStore(), state, data);

  const ctx = { data, lib, reels, state, store, actions: null };
  const actions = createActions(ctx);
  ctx.actions = actions;

  if (migration.imported || migration.dropped.length) {
    const parts = [];
    if (migration.imported) parts.push(`Imported ${migration.imported} saved game${migration.imported === 1 ? '' : 's'} from the previous version.`);
    if (migration.dropped.length) {
      parts.push(
        `${migration.dropped.length} could not be imported: ` +
          migration.dropped.map((d) => `${d.name} (${d.reason})`).join('; ') +
          '. They are still in the old storage and have not been deleted.'
      );
    }
    state.notice = { tone: migration.dropped.length ? 'warn' : 'info', text: parts.join(' ') };
  }

  if (shared.gameTypeKey && shared.ignored.length) {
    state.notice = {
      tone: 'warn',
      text: `Part of this link was ignored: ${shared.ignored.join('; ')}. The data has probably changed since the link was made.`
    };
  }

  wireShell(ctx);
  renderFooterStatus(ctx);
  startRouter(data, state, {
    onRoute: () => renderScreen(ctx),
    onNext: () => goNext(ctx, { replace: true }),
    onRefused: (refusal) => {
      state.notice = {
        tone: 'warn',
        text:
          refusal.reason === 'no-category'
            ? 'That link points at the game type list, but no category is chosen in this session yet. Pick a category first and it will work.'
            : refusal.reason === 'no-game-type'
              ? `That link points at the ${refusal.screen} screen, but no game type is chosen in this session yet. Pick a category and a game type, and the link will work.`
              : 'That link is not valid any more — the question it pointed at is not asked by this game type.'
      };
      goHome(ctx);
    }
  });

  if (handover.record || parseHash(window.location.hash).screen === 'next') {
    goNext(ctx, { replace: true });
  } else if (!window.location.hash) {
    navigate(ctx, { screen: shared.gameTypeKey ? 'summary' : 'home' }, { replace: true });
  } else {
    const applied = applyRoute(data, state, parseHash(window.location.hash));
    renderScreen(ctx);
    if (!applied.ok) goHome(ctx);
  }
}

/**
 * Return to the home screen.
 *
 * The route has to be applied to the session as well as the address bar: when a route is refused the
 * session is still pointing at the screen that was refused, and rendering then draws the wrong screen
 * under a home hash.
 */
function goHome(ctx) {
  applyRoute(ctx.data, ctx.state, { screen: 'home' });
  navigate(ctx, { screen: 'home' }, { replace: true });
}

function showBootError(error) {
  if (els.bootError) {
    els.bootError.hidden = false;
    if (els.bootErrorText) {
      els.bootErrorText.textContent = `The guide could not load its data: ${error && error.message ? error.message : String(error)}. ` +
        'The data file lives at public/data/uefn_device_logic.json — check that it is there and reload.';
    }
  }
  if (els.screen) {
    fill(
      els.screen,
      Object.assign(document.createElement('p'), {
        className: 'g-muted',
        textContent: 'Nothing can be shown until the data file loads.'
      })
    );
  }
}

/* ------------------------------------ the shell ------------------------------------ */

function wireShell(ctx) {
  /* Dev mode is a button with a stated on/off state and `aria-pressed`, not a checkbox, and 1.2.0 kept
   * that when it moved the control into the footer: the state has to be legible without colour, and a
   * plain link has nowhere to say "off". */
  if (els.devButton) {
    els.devButton.addEventListener('click', () => ctx.actions.setDevMode(!ctx.state.devMode));
  }

  measureHeader(els.siteHeader);
  /* The crumb bar's height, for anything that has to stick below both bars rather than under them: the
   * rules gate's section rail. Nothing reads it until a screen asks for it. */
  measureHeight(els.appHead, '--sh-app-head-h');

  /* The crumb bar (the shell's #appHead) is transparent over the top of the page and takes its material only
   * once the page has scrolled under it: on load the artwork and the page's glow run to the top of the window
   * uninterrupted, and the bar becomes a surface at the moment it has something to sit over.
   *
   * That moment is the point of contact, not a number of pixels. This used to fire on `window.scrollY > 8`, which
   * measures the PAGE rather than the bar: on the short screens - the question cards, where the bar has barely any
   * distance to travel before it sticks - the class landed while the page's glow was still showing above the bar,
   * so it turned into a solid slab floating under a lit strip. A sentinel sitting immediately above the bar
   * answers the real question instead, and it is the same pattern the rules gate already uses for its section
   * rail. Nothing is read on scroll at all now: the observer fires on the crossing, so no rect is measured per
   * frame and no page length has to be guessed at.
   *
   * The site header above it does not do this. It is the spec's tinted, frosted bar at all times - that is what
   * content scrolls under - and the owner asked for it to stay that way. */
  if (els.appHead) {
    const headerH =
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sh-header-h')) || 72;
    const sentinel = document.createElement('div');
    sentinel.className = 'sh-app-head-sentinel';
    sentinel.setAttribute('aria-hidden', 'true');
    els.appHead.before(sentinel);
    /* A root shrunk from the top by the header's height: the sentinel is "out" exactly when it passes the line the
     * bar sticks at, which is the same instant the bar touches the header. One pixel of slack, because the two
     * edges meeting at 72 could otherwise land either side of the boundary. */
    new IntersectionObserver(
      ([entry]) => els.appHead.classList.toggle('is-scrolled', !entry.isIntersecting),
      { rootMargin: `-${headerH + 1}px 0px 0px 0px`, threshold: 0 }
    ).observe(sentinel);
  }
}

/* ------------------------------------ actions ------------------------------------ */

/**
 * How long a receipt stays on screen. The stylesheet's `g-toast-life` animation is the same length, so
 * the fade and the removal end together; this is the one that decides.
 */
const FLASH_MS = 2600;

/**
 * End a receipt.
 *
 * The chip is emptied, not removed, and no render is asked for. Both halves of that are deliberate:
 *
 *   - The chip is what holds the field's label line open, so taking it out of the page would move
 *     everything below it — the exact jump that keeping it in the page exists to prevent. It stays,
 *     empty and un-filled, until the next render draws the quiet version.
 *   - A render here would rebuild the name field, and a field rebuilt under the caret has lost the
 *     caret. Two and a half seconds after a save is a perfectly ordinary moment for someone to be
 *     typing the name of the next thing.
 *
 * The class names are the ones `flashChip` in `render/summary-new.js` writes. There is only ever one
 * receipt on the page, and only the redesigned summary draws them.
 */
function quietFlash() {
  for (const el of document.querySelectorAll('.g-toast')) {
    el.textContent = '';
    el.className = 'g-toast is-quiet';
  }
}

function createActions(ctx) {
  const { data, state, store } = ctx;

  /**
   * A receipt for something the user just did: "Project name saved", "Copied to clipboard".
   *
   * It is a notice with a `flash` on it, which is the whole difference between the two kinds of message
   * in this app. A **flash** is about something the user just did and already knows the outcome of — it
   * confirms, then goes. Anything else in `state.notice` is a **notice**: it is about something the user
   * needs to know and has not dealt with yet (the browser refused to store anything, you are at your
   * saved-game limit, the game could not be found), and those stay on screen until they are dismissed.
   *
   * `flash` also names the control it belongs to, so the redesigned summary can draw the receipt beside
   * the button that was pressed rather than pushing a line into the top of the page. The classic layout
   * has no anchor to hang it on and draws it in its usual notice slot; both get the same message.
   */
  function flash(text, anchor) {
    const token = { tone: 'info', text, flash: anchor };
    state.notice = token;
    renderScreen(ctx);
    setTimeout(() => {
      /* A newer message has taken the slot and owns it now — this one must not clear it. */
      if (state.notice !== token) return;
      state.notice = null;
      quietFlash();
    }, FLASH_MS);
  }

  return {
    go: (route, options) => navigate(ctx, route, options),

    back() {
      const target = predecessor(data, state);
      navigate(ctx, target || { screen: 'home' });
    },

    clearNotice() {
      state.notice = null;
      renderScreen(ctx);
    },

    setDevMode(on) {
      state.devMode = Boolean(on);
      store.setDevMode(state.devMode);
      syncDevMode(ctx);
      renderScreen(ctx);
    },

    chooseCategory(categoryId) {
      state.categoryKey = categoryId;
      /* The game type belongs to the category, so it cannot survive the change. The answers do,
       * per game type — the category screen promises that and it is the reason answerHistory exists. */
      state.gameTypeKey = null;
      state.brandKey = null;
      state.previewBrandKey = null;
      state.answers = [];
      state.qId = null;
      navigate(ctx, { screen: 'gametype' });
    },

    chooseGameType(gameTypeKey) {
      switchGameType(ctx, gameTypeKey);
      /* Zero-question game types skip the question screen entirely, as v1 did: the next step does that. */
      goNext(ctx);
    },

    /* Choosing records the answer and nothing else. It used to carry the reader to the next question in the same
     * breath, which - now that an option is a radio - meant the screen moved whenever a radio changed, and a radio
     * changes under the arrow keys. Browsing the options walked you through the wizard, and going back to check
     * what you had chosen left you with no way forward, because clicking the option you had already chosen changes
     * nothing and so fired nothing. Movement belongs to the button under the options, where it is pressed on
     * purpose and can be pressed again. */
    chooseOption(question, option) {
      /* One gesture can arrive twice - a click on an option is the radio's click and then its change - while a
       * click on the option already chosen arrives once and changes nothing. The guard is what keeps the first
       * case from recording and redrawing for nothing without losing the second, which is the one the reader
       * makes when they come back to check. */
      const already = state.answers.find((a) => a.qId === question.id);
      if (already && already.optionValue === option.value) return;

      recordAnswer(state, {
        qId: question.id,
        qPrompt: question.prompt,
        optionValue: option.value,
        optionLabel: option.label
      });

      invalidateSignoff(ctx);
      /* Recording is not drawing. The screen has to be told as well, or the browser draws the tick by itself while
       * the footer still counts zero answers and the way on never appears - which is precisely what happened when
       * the advance was taken out of this action and nothing was put in its place. Every other action in this file
       * that changes state pairs invalidateSignoff with a render for that reason; this one was relying on the
       * navigation it no longer does. */
      renderScreen(ctx);
    },

    /* The step after this one, whatever it turns out to be: the next question with no answer yet, the sign-off
     * page an edit came from, or the step that follows the questions. */
    nextQuestion() {
      /* Editing one answer from the sign-off page returns there - the next step is the first thing still
       * missing, which, for a finished design, is the sign-off page itself. */
      if (state.editing) {
        state.editing = false;
        goNext(ctx);
        return;
      }

      const next = nextUnanswered(data, state);
      if (next) navigate(ctx, { screen: 'question', qId: next.id });
      else goNext(ctx);
    },

    toBrand: () => goNext(ctx),

    editAnswer(qId) {
      state.editing = true;
      navigate(ctx, { screen: 'question', qId });
    },

    /* Clicking a tile chooses the brand, and stays on the screen. It used to only preview it, so the tile
     * the reader had just clicked wore the preview edge while the wizard's own selected pill never
     * appeared - and `chooseBrand` sets the key and leaves for the gate in the same statement, so the pill
     * was unreachable in practice. Selecting on click is what the two screens before this one do; staying
     * put is what this one does, because the panel below is the reason the reader clicked at all. */
    previewBrand(brandId) {
      state.previewBrandKey = brandId;
      state.brandKey = brandId;
      renderScreen(ctx);
    },

    chooseBrand(brandId) {
      if (brandId !== state.brandKey) state.design.brandRulesAccepted = false;
      state.brandKey = brandId;
      state.previewBrandKey = brandId;
      invalidateSignoff(ctx);
      /* A brand game shows its usage rules; an original game goes on to its setting. */
      if (isRealBrand(brandId)) navigate(ctx, { screen: 'restriction' });
      else goNext(ctx);
    },

    acceptRestriction() {
      state.design.brandRulesAccepted = true;
      goNext(ctx);
    },

    /* ---------- the design record: shape, setting, tone, and where to go next ---------- */

    continueDesign: () => goNext(ctx),

    setShape(field, value) {
      if (!SHAPE_FIELDS.includes(field)) return;
      state.design[field] = value;
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    confirmShape() {
      state.design.confirmed.shape = true;
      goNext(ctx);
    },

    chooseSetting(id) {
      state.design.setting = id;
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    chooseTone(id) {
      state.design.tone = id;
      state.design.confirmed.tone = true;
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    /** From the sign-off page's "Change" links: open the screen that made a choice. */
    changeChoice(screen) {
      if (screen === 'gametype' && !state.categoryKey) {
        navigate(ctx, { screen: 'category' });
        return;
      }
      navigate(ctx, { screen });
    },

    setDesignField(field, value) {
      if (!['team', 'timeAvailable'].includes(field)) return;
      state.design[field] = value || null;
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    setEditing(id) {
      state.editingSection = id;
      renderScreen(ctx);
    },

    /** Keep the creator's own text for an assembled paragraph, or (text null) put Forge's back. */
    editSection(id, text) {
      if (text === null || !String(text).trim()) delete state.design.edits[id];
      else state.design.edits[id] = String(text).trim();
      state.editingSection = null;
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    /** Typing in an authored answer: kept as typed, without a render, so the caret stays put. */
    setAuthored(field, text) {
      state.design.authored[field] = text;
    },

    setSigner(name) {
      state.signerName = name;
    },

    /** A change made on the sign-off page by typing: only re-render when it took a signature off. */
    touchDesign(redraw = false) {
      if (invalidateSignoff(ctx) || redraw) renderScreen(ctx);
    },

    signOff() {
      const record = recordFromState(state);
      if (!readyToSign(record, data)) {
        state.notice = { tone: 'warn', text: 'Give the game a name before signing it off.' };
        renderScreen(ctx);
        return;
      }
      const signer = String(state.signerName || '').trim();
      if (!signer) {
        state.notice = { tone: 'warn', text: 'Add the name of whoever is signing it off.' };
        renderScreen(ctx);
        return;
      }
      state.design.versions = (state.design.versions || 0) + 1;
      state.design.signoff = { signedBy: signer, signedOn: new Date().toISOString().slice(0, 10), version: `v${state.design.versions}` };
      state.notice = null;
      /* A signed design is worth keeping: save it, so the signature is not lost with the tab. */
      if (String(state.gameName || '').trim()) {
        const result = store.save(saveRecord(ctx));
        if (result.ok) state.gameId = result.record.id;
      }
      flash(`Signed off as ${state.design.signoff.version}.`, 'signoff');
    },

    async downloadPdf(structure) {
      try {
        const { renderGddPdf, pdfFileName } = await import('../gdd-pdf.js');
        const d = state.design;
        const doc = buildGddDocument({ dataset: data, lib: ctx.lib, record: recordFromState(state), edits: d.edits, authored: d.authored, signoff: d.signoff });
        const bytes = renderGddPdf(doc, { structure });
        const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = pdfFileName(doc, structure);
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30_000);
      } catch (error) {
        state.notice = { tone: 'warn', text: `The PDF could not be made: ${error && error.message ? error.message : error}` };
        renderScreen(ctx);
      }
    },

    /** Copy a link to this exact plan. Falls back to showing the URL when the clipboard is blocked. */
    async copyShareLink() {
      const url = shareUrl(window.location, {
        gameTypeKey: state.gameTypeKey,
        answers: state.answers,
        brandKey: state.brandKey,
        devMode: state.devMode
      });
      try {
        await navigator.clipboard.writeText(url);
        flash(UI.copiedFlash, 'share');
      } catch (error) {
        /* Not a receipt: this is the only way the user is going to get the link, so it stays on screen,
         * with the URL selectable, until they dismiss it. */
        state.notice = { tone: 'info', text: `Copy this link: ${url}` };
        renderScreen(ctx);
      }
    },

    /** Typing a name makes it the creator's own, so a later change of setting does not replace it. */
    setName(name) {
      state.gameName = name;
      state.design.nameAuto = false;
    },

    /** Take one of the island names Forge suggests for this combination (the name or its backup). */
    useIslandName(name) {
      state.gameName = name;
      state.design.nameAuto = true;
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    /**
     * Switch the summary between its two layouts.
     *
     * It re-renders in place rather than routing, because the screen has not changed — only which of
     * its two designs is drawing it. The choice is written to this browser so it survives a reload.
     *
     * It lays out no notice. The comparison bar is fixed across the top of the summary and already says
     * what it is and which layout is showing, so a notice would be the same sentence a second time,
     * pushed into the page's own content where it competes with the pitch.
     *
     * The address bar is updated too. `?layout=` overrides the stored choice on load, so a page opened
     * from such a link would otherwise snap back to the link's layout on every reload and disagree
     * with what the bar says. replaceState, not the hash, so the route and Back are untouched.
     */
    setSummaryLayout(layout) {
      const next = SUMMARY_LAYOUTS.includes(layout) ? layout : 'classic';
      if (next === state.summaryLayout) return;
      state.summaryLayout = next;
      store.setSummaryLayout(next);
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('layout', next);
        window.history.replaceState(null, '', url);
      } catch {
        /* A browser that will not take the URL still gets the layout: the address bar is the lesser
         * half of this. */
      }
      renderScreen(ctx);
    },

    /**
     * Open or roll up the comparison bar. Its own state, separate from the layout: rolling the bar up
     * is "stop showing me the tool", not "stop comparing" — the layout you chose stays.
     */
    setSummaryBar(open) {
      const next = Boolean(open);
      if (next === state.summaryBarOpen) return;
      state.summaryBarOpen = next;
      store.setSummaryBarOpen(next);
      renderScreen(ctx);
    },

    saveGame(name) {
      const trimmed = (name || '').trim();
      if (!trimmed) {
        state.notice = { tone: 'warn', text: 'Give the game a name before saving.' };
        renderScreen(ctx);
        return;
      }
      state.gameName = trimmed;
      const result = store.save(saveRecord(ctx));

      if (!result.ok) {
        state.notice = {
          tone: 'warn',
          text:
            result.reason === 'quota'
              ? 'This browser is out of storage space, so the game could not be saved. Delete an old game and try again.'
              : result.reason === 'cap'
                ? `You can keep ${result.cap} saved games. Delete one to make room.`
                : 'This browser will not let the page store anything, so saving is unavailable. Your answers are still on screen.'
        };
        renderScreen(ctx);
        return;
      }

      state.gameId = result.record.id;
      state.gameName = result.record.name;
      flash(UI.savedFlash, 'save');
    },

    loadSaved(id) {
      const record = store.get(id);
      if (!record) {
        state.notice = { tone: 'warn', text: 'That saved game could not be found — it may have been deleted in another tab.' };
        renderScreen(ctx);
        return;
      }
      const info = applySavedGame(state, record, data);
      const notice = savedGameNotice(data, record);
      if (notice) state.notice = notice;
      if (info.droppedAnswers) {
        const extra = `${info.droppedAnswers} answer${info.droppedAnswers === 1 ? '' : 's'} referred to questions this game type no longer asks and were left out.`;
        state.notice = state.notice ? { tone: state.notice.tone, text: `${state.notice.text} ${extra}` } : { tone: 'info', text: extra };
      }
      goNext(ctx);
    },

    renameSaved(id, name) {
      const result = store.rename(id, name);
      state.notice = result.ok
        ? { tone: 'info', text: `Renamed to "${result.record.name}".` }
        : { tone: 'warn', text: 'That name could not be saved.' };
      renderScreen(ctx);
    },

    removeSaved(id) {
      const result = store.remove(id);
      state.notice = result.ok ? { tone: 'info', text: 'Deleted.' } : { tone: 'warn', text: 'That game could not be deleted.' };
      if (result.ok && state.gameId === id) {
        state.gameId = null;
        state.gameName = '';
      }
      renderScreen(ctx);
    },

    chooseExperience(levelId) {
      state.experienceLevel = levelId;
      state.experienceChosen = true;
      state.stepIndex = 0;
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    startBuilding() {
      if (!state.gameName || !state.gameName.trim()) {
        state.notice = { tone: 'warn', text: 'Give the game a name first — it is how you will find it again.' };
        renderScreen(ctx);
        return;
      }
      state.stepIndex = 0;
      navigate(ctx, { screen: 'walkthrough', stepIndex: 0 });
    },

    finishWalkthrough() {
      state.notice = {
        tone: 'info',
        text: state.gameId
          ? 'That is the whole plan. Your game is saved — open it from this screen whenever you come back.'
          : 'That is the whole plan. Save it from the summary screen so you can find it again.'
      };
      navigate(ctx, { screen: 'home' });
    }
  };
}

/**
 * Switch game type, keeping each type's answers.
 *
 * Answers belong to the questions a game type asks, so they cannot follow you across types — but they
 * should not be thrown away either, or the promise that "nothing you have answered is lost" would be
 * false. They are stashed per type and restored on the way back.
 */
function switchGameType(ctx, gameTypeKey) {
  const { state } = ctx;
  if (state.gameTypeKey && state.gameTypeKey !== gameTypeKey) {
    state.answerHistory[state.gameTypeKey] = state.answers.map((a) => ({ ...a }));
  }
  state.gameTypeKey = gameTypeKey;
  state.answers = (state.answerHistory[gameTypeKey] || []).map((a) => ({ ...a }));
  state.qId = null;
  state.editing = false;
  state.brandKey = null;
  state.previewBrandKey = null;
  state.gameId = null;

  /* Drop answers whose question is not asked by the new type, so the plan cannot be built from a
   * question the game no longer asks. */
  const asked = new Set(((ctx.data.gameTypes[gameTypeKey] || {}).questions || []).map((q) => q.id));
  state.answers = state.answers.filter((a) => asked.has(a.qId));

  /* A different game type plays differently: its own usual shape replaces the old one, to be confirmed
   * again, and its usual tone stands in unless the creator has already chosen one. The brand keeps its
   * rules acceptance only if it is still the same brand, which switching type does not change. */
  const d = state.design || createDesign();
  for (const field of SHAPE_FIELDS) d[field] = null;
  d.confirmed.shape = false;
  /* A spin's exact reel game type belongs to the spin; a type chosen here is the catalogue's own. */
  d.reelType = null;
  if (!d.confirmed.tone) d.tone = null;
  const filled = applyDefaults({ gameTypeKey, players: null, playerCount: null, world: null, session: null, tone: d.tone }, ctx.lib);
  for (const field of SHAPE_FIELDS) d[field] = filled[field];
  d.tone = filled.tone;
  d.signoff = null;
  state.design = d;
}

/**
 * Go wherever the design goes next: the first thing it still needs, or the sign-off page.
 *
 * Every step of every tool comes through here, which is what makes the questions, the randomiser and the
 * chat end in the same place: each hands over whatever it has, and this fills the rest in the same order.
 * The usual shape and tone of a game type are filled in first, so the screens that confirm them have
 * something to show. When the library offers no brand at all, the brand screen has nothing to ask, so
 * the game is an original one without a stop on the way.
 */
async function goNext(ctx, options = {}) {
  const { data, lib, state } = ctx;
  if (state.gameTypeKey) {
    const d = state.design;
    const filled = applyDefaults({ gameTypeKey: state.gameTypeKey, players: d.players, playerCount: d.playerCount, world: d.world, session: d.session, tone: d.tone }, lib);
    for (const field of [...SHAPE_FIELDS, 'tone']) d[field] = filled[field];
  }
  let step = nextDesignStep(data, state);
  if (step.screen === 'brand' && !state.devMode && offeredIds(lib, { dataset: data }).brands.size === 0) {
    state.brandKey = 'original';
    state.previewBrandKey = 'original';
    step = nextDesignStep(data, state);
  }
  if (step.screen === 'signoff') await suggestIslandName(ctx);
  navigate(ctx, step.screen === 'question' ? { screen: 'question', qId: step.qId } : { screen: step.screen }, options);
}

/**
 * Name the game from the island names, when the creator has not named it themselves.
 *
 * Every combination of setting (or brand), game type and tone has a reviewed name and a backup
 * (public/data/island-names/, from the island text hand-off). The suggestion fills the name only while the
 * name is empty or is still Forge's own suggestion, so a name the creator typed is never replaced; the
 * sign-off page offers the suggestion beside it either way. A combination the hand-off left unnamed gets no
 * suggestion, and the creator names it.
 */
async function suggestIslandName(ctx) {
  const { state, reels } = ctx;
  const d = state.design;
  if (!reels) return;
  let island = null;
  try {
    island = await islandFor(recordFromState(state), reels, async (file) => {
      const res = await fetch(`data/island-names/${file}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    });
  } catch {
    island = null;
  }
  d.island = island ? { name: island.name, backup: island.backup, key: island.key } : null;
  const current = String(state.gameName || '').trim();
  if (island && (!current || d.nameAuto)) {
    state.gameName = island.name;
    d.nameAuto = true;
  } else if (!island && d.nameAuto) {
    /* The suggestion it had belonged to a different combination: take it away rather than leave a name
     * that no longer fits. */
    state.gameName = '';
    d.nameAuto = false;
  }
}

/** A change after signing takes the signature off. Returns true when there was one to take off. */
function invalidateSignoff(ctx) {
  const d = ctx.state.design;
  if (!d || !d.signoff) return false;
  d.signoff = null;
  ctx.state.notice = { tone: 'info', text: 'You changed the design after signing it, so it needs signing again.' };
  return true;
}

/** What the store keeps for a game: the guide's own fields plus the rest of the design record. */
function saveRecord(ctx) {
  const { state } = ctx;
  return {
    id: state.gameId,
    name: String(state.gameName || '').trim(),
    categoryKey: state.categoryKey,
    gameTypeKey: state.gameTypeKey,
    brandKey: state.brandKey,
    answers: state.answers,
    devModeAtSave: state.devMode,
    design: { ...state.design, experienceLevel: state.experienceChosen ? state.experienceLevel : null }
  };
}

/* ------------------------------------ rendering ------------------------------------ */

/** Move to a route: same hash re-renders, a new hash goes through history so Back works. */
function navigate(ctx, route, options = {}) {
  const hash = toHash(route);
  if (window.location.hash === hash) {
    renderScreen(ctx);
    return;
  }
  if (options.replace) {
    window.history.replaceState(null, '', hash);
    /* replaceState fires no hashchange, so the router never hears about it: the route has to be applied to
     * the session here, or the screen drawn is the old one under the new address. */
    applyRoute(ctx.data, ctx.state, route);
    renderScreen(ctx);
    return;
  }
  window.location.hash = hash;
}

/* What the reader was looking at when the screen was last drawn: the screen, and the route under it. Only
 * a change to this returns them to the top. A re-render that stays where it is - the sign-off document
 * rewriting a hook, a card opening its editor, a name being typed - has to leave them where they are
 * reading, which is where a reader editing the middle of a long document will be. */
let drawnAt = null;

function renderScreen(ctx) {
  const { data, state } = ctx;
  const renderer = SCREENS[state.screen] || SCREENS.home;

  let node;
  try {
    node = renderer(ctx);
  } catch (error) {
    node = errorPanel(error);
  }

  if (els.screen) {
    fill(els.screen, node);
    /* Name the screen on the container it rendered into, so a screen's own typography and treatments can be
     * scoped to it in CSS without a wrapper element and without touching a class every screen shares. The home
     * screen is why this exists: its cards carry Concept 8b's type and its own blue/indigo status colours, and
     * no other screen should inherit either. */
    els.screen.dataset.screen = state.screen;
  }

  renderTrail(ctx);
  syncDevMode(ctx);
  updateProgress(ctx);
  /* Every drawn screen keeps the game in progress for this tab, so a reload carries on from here. */
  saveSession(sessionStore(), state);
  document.title = `${SCREEN_TITLES[state.screen] || 'Guide'} · ${UI.appName}`;

  /* The spec removes the hero, so arriving at a screen simply returns to the top: there is nothing above the
   * app container to scroll past any more. Arriving is the point - this used to run on every render, so
   * every button on the sign-off page that redrew the document also threw the reader back to the top of it,
   * away from the paragraph they were editing. The screen and the hash together say where they are: the
   * sign-off page's own buttons change neither, while Next changes the hash and a new screen changes the
   * screen, and both of those should start at the top. */
  const here = `${state.screen} ${window.location.hash}`;
  if (here !== drawnAt) {
    drawnAt = here;
    window.scrollTo(0, 0);
  }

  /* Focus the screen's own title, by id rather than by tag, so the heading level can change without
   * quietly breaking the focus handoff. */
  const heading = els.screen && els.screen.querySelector('#screen-title');
  if (heading) heading.focus({ preventScroll: true });
}

/** The breadcrumb trail lives in the app container's sticky header, not inside each screen. */
function renderTrail(ctx) {
  if (!els.crumbs) return;
  const trail = trailFor(ctx.data, ctx.state);
  fill(els.crumbs, crumbs(trail));
}

/** One place updates the Dev mode control, so its label, its state chip and its pill always agree. */
function syncDevMode(ctx) {
  const on = Boolean(ctx.state.devMode);
  if (els.devButton) els.devButton.setAttribute('aria-pressed', on ? 'true' : 'false');
  if (els.devState) els.devState.textContent = on ? 'on' : 'off';
  if (els.devWrap) els.devWrap.hidden = !on;
}

/** The footer's status line: real numbers from the data that actually loaded, plus the health endpoint.
 *  It is a status indicator rather than a slogan, so the dot is only green when the data is live. */
function renderFooterStatus(ctx) {
  if (!els.footerStatus) return;
  const { data } = ctx;
  const live = data.gameTypeKeys.filter((key) => data.gameTypes[key].status === 'live').length;
  const devices = Object.keys(data.deviceLibrary || {}).length;
  els.footerStatus.replaceChildren();
  els.footerStatus.append(
    document.createTextNode(`Guide data loaded: ${live} game types ready, ${data.draftCount} draft, ${devices} devices. `)
  );
  const health = document.createElement('a');
  health.href = 'healthz';
  health.textContent = 'Server health';
  els.footerStatus.append(health);
  if (els.statusDot) els.statusDot.classList.add('is-ok');
}

function updateProgress(ctx) {
  const { data, state } = ctx;
  const steps = walkthroughSteps(state.experienceLevel, WALKTHROUGH_STEPS);
  const percent = progressFor(data, state, { steps });
  if (els.progressBar) els.progressBar.style.width = `${percent}%`;
  if (els.progressLabel) els.progressLabel.textContent = `${percent}%`;
  const track = document.getElementById('progressTrack');
  if (track) track.setAttribute('aria-valuenow', String(percent));
}

function errorPanel(error) {
  const wrap = document.createElement('div');
  wrap.className = 'g-notice g-notice-warn';
  wrap.setAttribute('role', 'alert');
  const title = document.createElement('p');
  title.className = 'g-notice-text';
  title.textContent = 'This screen failed to render.';
  const detail = document.createElement('code');
  detail.textContent = error && error.message ? error.message : String(error);
  const hint = document.createElement('p');
  hint.className = 'g-meta-line';
  hint.textContent = 'The rest of the guide still works — go back and try another route.';
  wrap.append(title, detail, hint);
  return wrap;
}

/* This module is browser-only by design: it touches the DOM at import time so that the page's
 * watchdog can tell "the module never ran" from "the data is still loading". Everything worth testing
 * without a browser lives in the pure modules beside it — data, state, resolve, store, router, share —
 * and is covered by tests/guide.test.mjs. */
