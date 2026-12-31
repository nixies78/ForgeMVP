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

import { fetchAgain, loadData } from './data.js';
import { browserStorage, createStore } from './store.js';
import { applySavedGame, applyRecordToState, createDesign, createState, nextDesignStep, nextUnanswered, predecessor, progressFor, recordAnswer, recordFromState, savedGameNotice, syncWinAnswer, trailFor, walkthroughSteps, routeAnswers, routeSteps, routeStepOf, routeNextStep, inReview } from './state.js';
import { withoutUsual } from '../who-plays.js';
import { RouteEngine, applyRouteToState, routeSummary } from '../route/apply.js';
import { archOf, architectureOf, forgetDescribed, keyOfStep, markAsked, refill, settleDescribed, settleRoute, stepOfKey, unguess, v2Of } from '../route/v2-route.js';
import { writeBackCamera } from '../route/topics.js';
import { LOOK_FIELDS, familyOfStyle, hudList, hudString, lookEntry, stylesIn } from '../design-looks.js';
import { loadLibrary } from '../gdd-library.js';
import { applyDefaults, applyProfileDefaults, isRealBrand, offeredIds, readyToSign, recordFromQuery, settingGroupOf, SHAPE_FIELDS, PLAY_FIELDS, fitControls, typeDefaults } from '../design-record.js';
import { buildGddDocument } from '../gdd-document.js';
import { applyRoute, parseHash, startRouter, toHash } from './router.js';
import { measureHeader, measureHeight } from './chrome.js';
import { parseShare, shareUrl } from './share.js';
import { saveSession, restoreSession, sessionStore } from './session-keep.js';
import { bestGuessAnswers, completeRecord, mergeAiRecord, settleAsGuesses } from './quick-fill.js';
import { applyDescribedGuesses, forgetDescribedLook } from './described.js';
import { bothBoxes, boxesOf } from '../two-boxes.js';
import { suggestionsFor } from '../name-banks.js';
import { renamed, sheetAsk, sheetFrom } from '../doc-front.js';
import { printedIdeas } from '../idea-how.js';
import { worldPicStale } from './world-pic.js';
import { UI, WALKTHROUGH_STEPS } from './content.js';
import { noticeBox } from './render/ui.js';
import { fill } from './dom.js';
import { crumbs } from './render/ui.js';

import { renderHome } from './screens/home.js';
import { renderCategory } from './screens/category.js';
import { renderRoute } from './screens/route.js';
import { renderScope } from './screens/scope.js';
import { applyScope, purposeOf, skipsScreen } from '../project-scope.js';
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
import { renderTheme } from './screens/theme.js';
import { renderStarter } from './screens/starter.js';
import { addSwap, applyWorldReview, nextSwap, setWorldSetting, settingOfPlace, starterPack, themeList, worldOf, MAX_THEMES } from '../world-lists.js';
import { agreeLook } from '../look-match.js';
import { carryWorld, lookPartOf, worldPartOf } from '../world-words.js';
import { crowdShown, foePicOf, heroPicOf, mobsOf, peopleOf, walkActions, walkStepOf, worldPicOf, lastSettled } from './walk.js';
import { renderWalk } from './screens/design-walk.js';
import { groundOf, turned } from '../look/logo-picture.js';
import { lookForDocument } from './screens/walk-look.js';
import { renderTone } from './screens/tone.js';
import { renderPictured, renderRefs, renderLookPick, renderKeepNever, renderStyleGuide, setFound } from './screens/direction.js';
import { applyLookGuesses, readLookWords, markTheirs, newRef, tidyRefs, traitsFor, guessKind, MAX_REFS, MAX_TEXT } from '../look-direction.js';
import { searchPictures, shrinkPicture } from '../style/ref-search.js';
import { renderSignoff } from './screens/signoff.js';
import { renderDocument } from './screens/document.js';
import { renderDownloads } from './screens/downloads.js';
import { renderBusiness } from './screens/business.js';
import { rulesFill, cleanBusiness, fixMoney, stampOf, clean as cleanText } from '../business/engine.js';
import { renderName } from './screens/name.js';
import { renderTeam, renderLogic } from './screens/profile.js';
import { renderAssets } from './screens/assets.js';
import { normalizePlan, planIsAnswered, legacyAssetsBy } from '../assets-plan.js';
import { renderCamera, renderControls } from './screens/play.js';
import { renderColours, renderUiStyle, renderMinimap } from './screens/style.js';
import { renderWin, renderArtFamily, renderArtStyle, renderLook, renderLightPage, renderCharacters, renderBuildWorld, renderHud, renderHudContents, renderFinish } from './screens/looks.js';

const SCREENS = {
  home: renderHome,
  scope: renderScope,
  route: renderRoute,
  design: renderWalk,
  category: renderCategory,
  gametype: renderGameType,
  question: renderQuestion,
  camera: renderCamera,
  controls: renderControls,
  win: renderWin,
  shape: renderShape,
  brand: renderBrand,
  restriction: renderRestriction,
  setting: renderSetting,
  theme: renderTheme,
  starter: renderStarter,
  tone: renderTone,
  pictured: renderPictured,
  refs: renderRefs,
  lookpick: renderLookPick,
  keepnever: renderKeepNever,
  styleguide: renderStyleGuide,
  artfamily: renderArtFamily,
  artstyle: renderArtStyle,
  colours: renderColours,
  look: renderLook,
  light: renderLightPage,
  characters: renderCharacters,
  buildworld: renderBuildWorld,
  menus: renderUiStyle,
  minimap: renderMinimap,
  hud: renderHud,
  hudcontents: renderHudContents,
  finish: renderFinish,
  name: renderName,
  team: renderTeam,
  logic: renderLogic,
  assets: renderAssets,
  business: renderBusiness,
  signoff: renderDocument,
  signoffclassic: renderSignoff,
  downloads: renderDownloads,
  summary: renderSummary,
  experience: renderExperience,
  walkthrough: renderWalkthrough,
  placeholder: renderPlaceholder
};

const SCREEN_TITLES = {
  home: 'Design a game',
  scope: 'How big is this project',
  route: 'How it plays',
  design: 'Your design',
  category: 'Game category',
  gametype: 'Game type',
  question: 'Questions',
  camera: 'Camera',
  controls: 'Controls',
  win: 'How you win',
  shape: 'How it plays',
  brand: 'Brand template',
  restriction: 'Usage rules',
  setting: 'Setting',
  tone: 'Tone',
  pictured: 'What we pictured',
  refs: 'References',
  lookpick: 'Three looks',
  keepnever: 'Keep and never',
  styleguide: 'Style guide',
  artfamily: 'Art style',
  artstyle: 'Art style',
  colours: 'Colours',
  look: 'How it looks',
  light: 'Light',
  characters: 'Characters',
  buildworld: 'World',
  menus: 'UI style',
  minimap: 'Minimap',
  hud: 'HUD',
  hudcontents: 'HUD contents',
  finish: 'Finish',
  name: 'Name your game',
  team: 'Who is building it',
  logic: 'Game logic',
  assets: 'Assets',
  business: 'Business case',
  signoff: 'Design document',
  downloads: 'Downloads',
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
/* Every file arrived: the next dropped one gets its own two tries (index.html guideDropped). */
try { window.sessionStorage.removeItem('forge.guide.reloads'); } catch { /* no storage */ }

/* ------------------------------------ boot ------------------------------------ */

boot().catch((error) => {
  showBootError(error);
});

async function boot() {
  let data;
  let lib;
  /* All four sets of data are asked for at once (2026-12-27: they used to queue, each waiting for the one before). */
  const archData = Promise.all(['questions', 'core', 'question-answers'].map(async (name) => {
    const res = await fetchAgain(`data/architecture/${name}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${name}.json: HTTP ${res.status}`);
    return res.json();
  })).catch(() => null);
  const bankData = fetchAgain('data/library/name-banks.json', { cache: 'no-cache' }).then((res) => (res.ok ? res.json() : null)).catch(() => null);
  try {
    const guideData = loadData();
    guideData.catch(() => {}); /* read below; without this a failure while the library loads would be reported twice */
    /* The content library the design document is assembled from (public/data/library/). It also decides
     * which game types, settings, brands and tones a creator is offered. */
    lib = await loadLibrary(async (file) => {
      const res = await fetchAgain(`data/library/${file}`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
      return res.json();
    });
    data = await guideData;
  } catch (error) {
    showBootError(error);
    return;
  }
  /* The design questions v2 and the architecture model they resolve against (2026-12-14, route/v2-route.js). Without them
   * the route asks its own questions, as it did before. */
  const arch = await archData;
  /* question-answers.json: the 61 games laid out by hand, so a description that names one gets its answers without AI. */
  data.arch = arch ? { qdata: arch[0], core: arch[1], sheets: arch[2] } : null;
  /* The name ideas (public/data/library/name-banks.json, read by name-banks.js): the "Name your game" screen
   * and the design document's "Try X instead". Without them the game is simply named by hand. */
  const nameBanks = await bankData;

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
  /* The chat's two buttons (2026-12-07): go=business opens the business case, go=detailed makes it and the detailed document. */
  const goTo = new URLSearchParams(window.location.search).get('go');
  if (handover.record) {
    applyRecordToState(state, handover.record, data);
    state.design.business = cleanBusiness(state.design.business, lib);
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

  const ctx = { data, lib, nameBanks, state, store, actions: null };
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

  if (handover.record && state.gameTypeKey && lib.business && (goTo === 'business' || goTo === 'detailed')) {
    if (goTo === 'business') {
      navigate(ctx, { screen: 'signoff' }, { replace: true });
      if (!state.design.business) state.design.business = rulesFill(recordFromState(state), data, lib, state.design.business);
    } else {
      /* Straight to the document (2026-12-09): no business case page on the way. The chat's own business answers are kept, the rules
       * fill the rest, and the AI draft is asked for once the document is showing. */
      state.design.business = rulesFill(recordFromState(state), data, lib, state.design.business);
      /* The document needs every screen's choice. Whatever the chat did not settle takes the guide's best guess, and the
       * document says which are guesses; the creator can still change any of it from the sign-off page. */
      const guess = completeRecord(recordFromState(state), { lib, dataset: data, nameBanks });
      guess.confirmed = { ...guess.confirmed, shape: true, camera: true, controls: true, win: true, tone: true, team: true, logicBy: true, assetsBy: true, artFamily: true, artStyle: true, palette: true, look: true, pictured: true, refs: true, lookPick: true, keepNever: true, styleGuide: true, setting: true, theme: true, starter: true };
      applyRecordToState(state, guess, data);
      state.design.nameAsked = true;
      state.design.business = cleanBusiness(state.design.business, lib);
      if (state.design.business) state.design.business.done = true;
      navigate(ctx, { screen: 'signoff' }, { replace: true });
      actions.generateDetailed({ nonce: false });
    }
  } else if (handover.record && state.gameTypeKey && goTo === 'quick') {
    /* The Randomiser's go: fill every answer, then ask only how much the creator does themselves. */
    await quickFill(ctx);
    /* No purpose picked on the randomiser: the scope page first. A sketch skips the logic page, so the next step decides. */
    if (!state.design.purpose) navigate(ctx, { screen: 'scope' }, { replace: true });
    else if (skipsScreen(recordFromState(state), 'logic')) goNext(ctx, { replace: true });
    else navigate(ctx, { screen: 'logic' }, { replace: true });
  } else if (handover.record || parseHash(window.location.hash).screen === 'next') {
    goNext(ctx, { replace: true });
  } else if (!window.location.hash) {
    navigate(ctx, { screen: shared.gameTypeKey ? 'summary' : 'home' }, { replace: true });
  } else {
    const applied = applyRoute(data, state, parseHash(window.location.hash));
    renderScreen(ctx);
    if (!applied.ok) goHome(ctx);
    resumeDescribe(ctx);
  }
}

/** Leaving one game for another: its AI calls, its document chat and their results stay behind. */
function leaveGame(ctx) {
  ctx.describeRun = (ctx.describeRun || 0) + 1;
  ctx.frontPending = null;
  ctx.frontOver = null;
  ctx.frontJob = null;
  for (const k of ['docChat', 'docDraft', 'docWriting', 'bizAi', 'gddAi']) delete ctx.state[k];
}

/** A reload while the AI was reading the description lost that call: ask again, so the waiting page is never the end of the road. */
function resumeDescribe(ctx) {
  const a = ctx.state.design.route;
  const rv = a && a.v2 && a.v2.review;
  if (!rv || !rv.pending) return;
  if (ctx.state.screen === 'route' && ctx.state.routeStep === 'matching' && bothBoxes(a)) ctx.actions.describeUse(boxesOf(a), { again: true });
  else rv.pending = false;
}

/**
 * The Randomiser's go (quick-fill.js): the AI fills what it can for the rolled game (a short wait, then the rules
 * fill whatever it left or could not do), every skipped page counts as a guess, and the game gets a suggested name.
 */
async function quickFill(ctx) {
  const { data, lib, state, nameBanks } = ctx;
  const sk = document.querySelector('.sh-skeleton');
  if (sk) {
    const note = document.createElement('p');
    note.className = 'sh-skeleton-note';
    note.setAttribute('role', 'status');
    note.textContent = 'Filling in the rest of your game...';
    sk.after(note);
  }
  let record = applyDefaults(recordFromState(state), lib);
  let ai = null;
  try {
    const result = await Promise.race([
      postJson('/api/design-chat', {
        messages: [{ role: 'user', content: 'I rolled this game on the randomiser. Fill in every field you can for it, and answer every question this game type asks with your best guess. Mark anything you are unsure of as a guess.' }],
        record
      }),
      new Promise((resolve) => setTimeout(() => resolve(null), 40000))
    ]);
    ai = result && result.record;
  } catch {
    ai = null;
  }
  mergeAiRecord(record, ai, data);
  record.answers = [...(record.answers || []), ...bestGuessAnswers(data, record)];
  record = applyDefaults(record, lib);
  if (!record.experienceLevel) record.experienceLevel = 'beginner';
  if (!record.name && nameBanks) {
    const ideas = suggestionsFor(nameBanks, record, 0);
    if (ideas.length) record.name = (ideas.find((i) => i.tone === 'epic') || ideas[0]).name;
  }
  settleAsGuesses(record);
  applyRecordToState(state, record, data);
  state.design.nameAsked = true;
  state.design.business = cleanBusiness(state.design.business, lib);
  guessProfile(ctx);
  const sure = state.design.sure || {};
  delete sure.answers;
  state.design.sure = sure;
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
 * How long a receipt stays on screen. The stylesheet's `g-toast-life` and `g-flash-life` animations are the
 * same length, so the fade and the removal end together; this is the one that decides.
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
  const foot = document.querySelector('.g-flash');
  if (foot) {
    foot.textContent = '';
    foot.className = 'g-flash is-quiet';
  }
}

/**
 * The session's message, drawn at the foot of the window.
 *
 * The screens used to put `state.notice` into a slot at the top of the page, which on a screen several screens
 * long is the one place a reader is not looking — and receipts had to be drawn separately for the screens with
 * no control to hang one on. Both kinds are here now, in one element, because they are the same message with
 * the same look and they differ in exactly one thing:
 *
 *   - a **receipt** (a notice carrying `flash`) is a card that springs in, holds on the same 2.6s timer the
 *     summary's chip uses, and takes itself away. It has no Dismiss, because there is nothing to decide.
 *   - a **notice** has no timer at all and keeps its Dismiss, because it is asking for something and a message
 *     that asks must not disappear while the reader is reading it. That is the WCAG 2.2.1 rule as much as it
 *     is a courtesy.
 *
 * The wrapper is made once and then kept, empty, for the same reason the summary's chip is: a live region
 * already in the page is what makes the next message reliably announced, and one added at the same moment as
 * its text is not always announced at all. It is lifted clear of the status footer by that footer's own
 * measured height, so it sits above the bar rather than on top of it, whatever the bar is today.
 *
 * A flash that the redesigned summary has drawn as a chip beside its own button is not repeated here — the
 * screen that owns a control to hang the receipt on keeps it.
 */
function renderFootNotice(ctx) {
  if (typeof document === 'undefined') return;

  let root = document.querySelector('.g-flash');
  if (!root) {
    root = document.createElement('div');
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    document.body.append(root);
  }

  /* The foot of the window has two things claiming it: this notice, and a step's footer pinned to the bottom
   * (`is-sticky`, guide.css). `--foot-lift` is how far up the notice sits, so a step with a pinned row lifts
   * it by that row's own height as well - otherwise a receipt lands on top of Continue, which is the one
   * control the reader was reaching for. The height is read off the live element rather than kept as a
   * second copy of a number the stylesheet already decides. */
  const footer = document.querySelector('.sh-footer');
  if (footer) {
    const pinned = document.querySelector('#screen .is-sticky');
    const lift = footer.offsetHeight + 24 + (pinned ? pinned.offsetHeight + 16 : 0);
    document.documentElement.style.setProperty('--foot-lift', `${lift}px`);
  }

  const notice = ctx.state.notice;
  const drawnElsewhere = notice && notice.flash && document.querySelector('.g-toast');

  /* Through the quiet state first, so a message arriving before its predecessor has gone restarts the
   * animation instead of inheriting the first one's place in its fade. */
  root.textContent = '';
  root.className = 'g-flash is-quiet';
  if (!notice || drawnElsewhere) return;

  root.append(noticeBox(notice, notice.flash ? null : () => ctx.actions.clearNotice()));
  void root.offsetWidth; /* One forced recalculation, so the animation starts from its first keyframe. */
  root.className = notice.flash ? 'g-flash' : 'g-flash is-persistent';
}

function createActions(ctx) {
  const { data, state, store } = ctx;
  const lib = ctx.lib;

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
   * the button that was pressed rather than pushing a line into the top of the page. Everywhere else — the
   * classic layout, and every long screen with no control at the point the receipt is earned — the shell
   * draws it at the foot of the window; `renderFootNotice` above is that one place.
   */
  function flash(text, anchor) {
    /* Every caller of this is a confirmation - saved, copied, signed off - so it carries the confirming tone,
     * which is what puts the green marking on it wherever a screen draws it. */
    const token = { tone: 'success', text, flash: anchor };
    state.notice = token;
    renderScreen(ctx);
    setTimeout(() => {
      /* A newer message has taken the slot and owns it now — this one must not clear it. */
      if (state.notice !== token) return;
      state.notice = null;
      quietFlash();
    }, FLASH_MS);
  }

  /* Coming back to the setting step with a setting chosen opens that setting's group, with it highlighted. */
  const withSettingGroup = (route) => {
    if (route.screen !== 'setting' || route.group) return route;
    const w = worldOf(ctx.lib);
    if (w) {
      /* The tested lists: the group of the setting the creator picked (a guess opens the groups page, with the guesses on it). */
      const id = state.design.confirmed && state.design.confirmed.setting ? state.design.worldSetting : null;
      const g = id ? w.settingGroups.find((x) => x.settings.includes(id)) : null;
      return g ? { ...route, group: g.id } : route;
    }
    const group = settingGroupOf(ctx.lib, state.design.setting);
    return group ? { ...route, group: group.id } : route;
  };

  const actions = {
    go: (route, options) => navigate(ctx, route, options),

    back() {
      /* One group's settings go back to the groups page; anything else to the screen before it. */
      if (state.screen === 'setting' && state.settingGroup) {
        navigate(ctx, { screen: 'setting' });
        return;
      }
      const target = predecessor(data, state, ctx.lib);
      navigate(ctx, withSettingGroup(target || { screen: 'home' }));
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

    /* ---------- the gameplay question route (screens/route.js, route/) ---------- */

    /**
     * Change the route's answers. `advance` moves to the next step (a single choice does), `go` to a named step; with neither
     * the page is drawn again in place, keeping focus on the control that was used.
     */
    routeChange(mutate, { advance = false, go = null } = {}) {
      const a = routeAnswers(data, state) || (state.design.route = Object.assign(RouteEngine.newState(), state.design.route || {}));
      if (archOf(data)) v2Of(a);
      const hadFocus = document.activeElement && document.activeElement.id;
      mutate(a);
      RouteEngine.normalize(a);
      settleRoute(archOf(data), a);
      invalidateSignoff(ctx);
      if (go) {
        navigate(ctx, { screen: 'route', step: go });
        return;
      }
      if (advance) {
        actions.routeNext();
        return;
      }
      const keepY = typeof window !== 'undefined' ? window.scrollY : 0;
      renderScreen(ctx);
      if (keepY && typeof window !== 'undefined') window.scrollTo(0, keepY); /* a page of several questions stays where it was */
      if (hadFocus) {
        const again = document.getElementById(hadFocus);
        if (again) again.focus({ preventScroll: true });
      }
    },

    /** A change that must not redraw the page (typing into a text box). */
    routeQuiet(mutate) {
      const a = state.design.route;
      if (!a) return;
      mutate(a);
      saveSession(sessionStore(), state);
    },

    routeGo: (step) => navigate(ctx, { screen: 'route', step }),

    /**
     * The creator answers one question (route/v2-route.js askList) or changes one from the review screen: `mutate` puts the answer on
     * the route, it stops being a guess, what hangs on it follows (refill), and the guide goes to the next question still open or to
     * the review screen. Picking what was already highlighted is an answer too.
     */
    routeAnswer(key, mutate = null, { stay = false, draw = true } = {}) {
      const arch = archOf(data);
      const onTheWay = arch && routeSteps(data, state).includes(stepOfKey(key));
      /* Last: every call of routeAnswers hands over a new route object. */
      const a = routeAnswers(data, state);
      if (!a || !arch) return;
      if (mutate) mutate(a);
      unguess(a, key);
      if (key === 'age') v2Of(a).ageGuess = false;
      if (key === 'type') v2Of(a).typeGuess = false;
      if (key === 'players') a.bandGuess = false;
      if (onTheWay) markAsked(a, key);
      /* The same fact on How it plays follows the newer answer. */
      const own = { ...(state.design.own || {}) };
      for (const f of OWN_FIELDS[key] || []) delete own[f];
      state.design.own = own;
      RouteEngine.normalize(a);
      refill(arch, a, key);
      invalidateSignoff(ctx);
      if (!draw) return;
      if (stay) renderScreen(ctx);
      else actions.routeNext();
    },

    /** Open one answer's page from the review screen; it comes back there. */
    routeEdit(step) {
      state.routeEdit = true;
      navigate(ctx, { screen: 'route', step });
    },

    /**
     * Describe your game: keep the words (or skip), then use them once to guess at the later questions. Nothing the creator
     * chose is replaced (described.js); the words go to the design record, so the document and the chat carry them.
     * `boxes` is { like, text } (two-boxes.js): the games it plays like, for how they play only, and what you do in the creator's own game.
     * Everything about the look (the pictures, the feeling) reads the second alone.
     */
    async describeUse(boxes, { skip = false, again = false, clear = false } = {}) {
      const a = routeAnswers(data, state) || (state.design.route = Object.assign(RouteEngine.newState(), state.design.route || {}));
      const { like, text } = skip ? { like: '', text: '' } : boxesOf(boxes);
      const words = bothBoxes({ like, text });
      const before = bothBoxes(a);
      const same = a.desc === text && (a.playsLike || '') === like;
      a.descDone = true;
      state.routeEdit = false;
      const forget = () => {
        reopenReview(state);
        forgetDescribedLook(state.design, a);
        if (archOf(data)) forgetDescribed(a, v2Of(a));
      };
      /* The box was emptied: the old words and what they set go too. */
      if (clear && before) {
        forget();
        if (a.v2) a.v2.review = null;
        a.desc = a.playsLike = '';
        state.design.desc = state.design.playsLike = '';
        state.design.namedGame = '';
        ctx.describeRun = (ctx.describeRun || 0) + 1;
        invalidateSignoff(ctx);
      }
      /* Back to this page and Next with the same words: they have been read, so what was ticked and unticked stays. */
      if (words && same && !again && a.v2 && a.v2.auto && a.v2.read) {
        actions.routeNext();
        return;
      }
      /* Nothing written: the few questions that decide the game are asked, and its kind fills in the rest. */
      if (!words && archOf(data) && !(skip && before)) {
        settleDescribed(archOf(data), a, { text: '' });
        if (!a.v2.review) a.v2.review = { done: false, seen: false, pending: false };
      }
      if (words) {
        a.desc = state.design.desc = text;
        a.playsLike = state.design.playsLike = like;
        invalidateSignoff(ctx);
        /* The words settle as much of the game as they can (2026-12-27, Edward: "only pick out the ones that we don't know the answers
         * to"): one AI call reads them and answers every question from what it knows of the games they name, a hand-written sheet wins
         * for the 61 games that have one, and the kind of game fills in the rest (route/v2-route.js settleDescribed). Only what is
         * still open after that, and would change the design, is asked (route/decide.js); the rest is on the review screen, guesses
         * marked. The wait is its own full screen ("Working out your game..."), up to 20 s; the chat call that reads the look is not
         * waited for. */
        const arch = archOf(data);
        if (arch) {
          const v0 = v2Of(a);
          /* New words start clean: what the earlier ones set goes, what the creator picked on a page of its own stays. */
          if (again || (before && !same)) forget();
          v0.review = { done: false, seen: false, pending: true };
          navigate(ctx, { screen: 'route', step: 'matching' });
        }
        const settle = (read = null) => {
          if (!arch) return;
          const live = routeAnswers(data, state) || a;
          const got = settleDescribed(arch, live, { text: words, read });
          state.design.namedGame = got.mix ? '' : String(got.base || got.games[0] || '').slice(0, 60);
        };
        state.design.namedGame = '';
        /* A game named here is about how it plays, so it is no reference for the look. */
        applyLookGuesses(state.design, { ...readLookWords(text), refs: null }, ctx.lib);
        settle();
        const run = (ctx.describeRun = (ctx.describeRun || 0) + 1);
        const current = () => ctx.describeRun === run && state.design.desc === text && (state.design.playsLike || '') === like;
        const refresh = () => {
          saveSession(sessionStore(), state);
          const el = typeof document !== 'undefined' && document.activeElement;
          const typing = el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
          if (state.screen === 'route' && !typing) renderScreen(ctx);
        };
        const late = (call, ms) => Promise.race([call, new Promise((resolve) => setTimeout(() => resolve(null), ms))]).catch(() => null);
        const waits = [];
        const waited = { done: false };
        /* The AI is off, or did not answer: said on the page, never a quiet slide into more questions (2026-12-27, Edward). */
        const failed = new Set();
        const heard = (what, got) => { if (!got || !got.ok || got.reason) failed.add(got && got.reason === 'off' ? 'off' : what); return got; };
        if (arch) {
          ctx.busy = (ctx.busy || 0) + 1;
          const answered = late(postJson('/api/describe-answers', { like, text }), 30000).then((fromAi) => {
            heard('answers', fromAi);
            if (current() && fromAi && fromAi.ok) settle(fromAi);
            /* What they said about the world already waits in its own box, in their words, so nobody types it twice. */
            if (current()) { const heardAi = fromAi && fromAi.ok && !fromAi.reason; carryWorld(state.design, heardAi ? fromAi.world || '' : worldPartOf(text, like), text || like, heardAi ? fromAi.who || '' : '', (heardAi && fromAi.look) || lookPartOf(text)); }
          }).catch(() => {}).then(() => {
            ctx.busy = Math.max(0, (ctx.busy || 1) - 1);
            return true;
          });
          waits.push(answered);
          /* Past the wait the page moves on; the answers still land when they come (the review screen redraws). */
          answered.then(() => { if (current() && state.screen === 'route' && waited.done) refresh(); });
        }
        /* Only their own words can say anything about the feeling and the look; the games it plays like cannot. */
        if (text) late(postJson('/api/design-chat', {
          messages: [{ role: 'user', content: `This is how the creator describes their game, in their own words: "${text}". It is about how it plays: a game named in it says nothing about the setting, the subject or the look. Fill in only what these words support, each as a guess; leave everything else empty. Do not change anything the creator already chose.` }],
          record: recordFromState(state)
        }), 25000).then((result) => {
          if (!current() || !result || !result.record) return;
          const toneBefore = state.design.tone;
          applyDescribedGuesses(state.design, result.record, routeAnswers(data, state) || a);
          /* The look too (2026-12-14, the design council): the feeling, references, style, colours, light, keep and never
           * the words name, each a guess tagged on its page ("From your description"), never over a choice. */
          if (state.design.tone && state.design.tone !== toneBefore && !state.design.confirmed.tone) state.design.fromDesc = { ...(state.design.fromDesc || {}), tone: 'guess' };
          if (arch) settleRoute(arch, routeAnswers(data, state) || a);
          if (state.screen === 'route' && state.routeStep === 'review') refresh();
          else saveSession(sessionStore(), state);
        });
        await Promise.race([Promise.all(waits), new Promise((resolve) => setTimeout(resolve, 31000))]);
        waited.done = true;
        /* Newer words, or a new game, took over while this one waited: what happens next is theirs. */
        if (!current()) return;
        const live = routeAnswers(data, state) || a;
        if (arch && live.v2 && live.v2.review) {
          live.v2.review.pending = false;
          if (failed.size) Object.assign(live.v2.review, { ai: failed.has('off') ? 'off' : 'failed', stopped: true });
        }
        if (arch) {
          saveSession(sessionStore(), state);
          /* Only from the waiting page itself: a creator who left it is not pulled back. It is replaced in the history, so the
           * browser's Back goes to the description and not to a page that has finished waiting. */
          if (state.screen === 'route' && state.routeStep === 'matching' && failed.size) renderScreen(ctx);
          else if (state.screen === 'route' && state.routeStep === 'matching') {
            navigate(ctx, { screen: 'route', step: routeNextStep(data, state) }, { replace: true });
          }
          return;
        }
      }
      actions.routeNext();
    },

    /** The AI did not answer and the creator goes on without it: the pages after this say so, with Try again. */
    describeCarryOn() {
      const rv = ((state.design.route || {}).v2 || {}).review;
      if (rv) rv.stopped = false;
      navigate(ctx, { screen: 'route', step: routeNextStep(data, state) }, { replace: true });
    },

    routeNext() {
      const steps = routeSteps(data, state);
      if (archOf(data)) {
        const step = routeStepOf(data, state);
        if (step === 'review') { actions.routeFinish(); return; }
        const next = routeNextStep(data, state);
        const v = (state.design.route || {}).v2 || {};
        /* An answer changed from the finished document goes straight back to it. */
        if (next === 'review' && v.review && v.review.done && step !== 'describe') { actions.routeFinish(); return; }
        navigate(ctx, { screen: 'route', step: next });
        return;
      }
      const at = steps.indexOf(routeStepOf(data, state));
      if (at >= 0 && at < steps.length - 1) navigate(ctx, { screen: 'route', step: steps[at + 1] });
      else actions.routeFinish();
    },

    /** The route is answered: its setup becomes the game type, its answers fill the type's questions and the shape, and the guide goes on. */
    routeFinish() {
      const a = routeAnswers(data, state);
      const key = a && RouteEngine.effMaps(a).find((id) => data.gameTypes[id]);
      if (!key) {
        state.notice = { tone: 'warn', text: 'Pick a setup first: the route needs one to go on.' };
        navigate(ctx, { screen: 'route', step: 'type' });
        return;
      }
      if (archOf(data)) {
        settleReview(ctx);
        acceptReview(ctx);
        invalidateSignoff(ctx);
        navigate(ctx, { screen: 'signoff' });
        return;
      }
      if (state.gameTypeKey !== key) switchGameType(ctx, key);
      applyRouteToState(state, data, ctx.lib);
      invalidateSignoff(ctx);
      goNext(ctx);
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

    /* Answering is one step: a deliberate pick - a click or tap, Space or Enter (`advance`) - records the answer
     * and moves on, in this handler, with nothing drawn in between. The screen used to record, draw its
     * "You chose ... Continue" state, and wait for a Continue press (and, for a while, pressed it on a timer):
     * the confirm state belongs only to a question the reader has come back to, where they can see the answer
     * they gave and keep it with Next or pick another.
     *
     * An arrow key is not a pick. A radio changes under the arrow keys, and if every change moved the screen,
     * browsing the options walked you through the wizard; so a change made that way only records, and the screen
     * is redrawn in place with focus kept on the radio, and the Next button there is the way on.
     *
     * A double-click cannot answer two questions: question.js takes one pick per drawn screen, and ignores the
     * second click of a double-click, which may land on the next screen's options. */
    chooseOption(question, option, { advance = false } = {}) {
      const already = state.answers.find((a) => a.qId === question.id);
      const changed = !(already && already.optionValue === option.value);
      if (changed) {
        recordAnswer(state, {
          qId: question.id,
          qPrompt: question.prompt,
          optionValue: option.value,
          optionLabel: option.label
        });
        invalidateSignoff(ctx);
      }
      if (advance) {
        actions.nextQuestion();
        return;
      }
      if (!changed) return;
      /* Browsing with the arrow keys: draw the new answer in place. The redraw puts focus on the heading, which
       * left a keyboard reader nowhere after one press, so focus goes back to the radio they were on. */
      const group = `q-${question.id}`;
      const hadFocus = document.activeElement && document.activeElement.name === group;
      renderScreen(ctx);
      if (hadFocus) [...document.querySelectorAll('.g-options input[type="radio"]')].find((r) => r.name === group && r.value === option.value)?.focus();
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
      if (state.design.route && routeAnswers(data, state)) {
        navigate(ctx, { screen: 'route', step: 'rules' });
        return;
      }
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
      if (!SHAPE_FIELDS.includes(field) && !PLAY_FIELDS.includes(field)) return;
      /* A pick from a card's list is the creator's: its card stops saying "Usual" or "Best guess". */
      if (PLAY_FIELDS.includes(field)) state.design.confirmed = { ...state.design.confirmed, [field]: true };
      else state.design.picked = { ...(state.design.picked || {}), [field]: true };
      setPlay(ctx, field, value);
      /* Who plays, the world or the camera can change what suits: how it is won, and how it looks, follow. */
      fillDefaults(ctx);
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    confirmShape() {
      /* How it plays shows the camera, controls and how it is won too, so agreeing to it agrees to them. */
      state.design.confirmed = { ...state.design.confirmed, shape: true, camera: true, controls: true, win: true };
      goNext(ctx);
    },

    /** The Camera and Controls pages (screens/play.js): the pick is the creator's, and the flow moves on. */
    choosePlay(field, value) {
      if (!PLAY_FIELDS.includes(field)) return;
      setPlay(ctx, field, value);
      state.design.confirmed = { ...state.design.confirmed, [field]: true };
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    /* ---------- Part 2, How it looks (screens/looks.js) ---------- */

    /** The art style family: its styles come next (a family with one style left goes straight on). */
    chooseArtFamily(id) {
      const d = state.design;
      d.artFamily = id;
      d.confirmed = { ...d.confirmed, artFamily: true };
      if (familyOfStyle(ctx.lib, d.artStyle) !== id) d.confirmed.artStyle = false;
      fillDefaults(ctx);
      invalidateSignoff(ctx);
      if (stylesIn(ctx.lib, id, d.camera).length > 1) navigate(ctx, { screen: 'artstyle' });
      else {
        d.confirmed.artStyle = true;
        afterLookPage(ctx);
      }
    },

    chooseArtStyle(id) {
      const d = state.design;
      d.artStyle = id;
      d.artFamily = familyOfStyle(ctx.lib, id) || d.artFamily;
      d.confirmed = { ...d.confirmed, artStyle: true, artFamily: true };
      /* A style that is a palette in itself (black and white, neon) sets the colours: they follow it. */
      if ((lookEntry(ctx.lib, 'artStyle', id) || {}).palette) d.confirmed.palette = false;
      fillDefaults(ctx);
      invalidateSignoff(ctx);
      afterLookPage(ctx);
    },

    chooseColours(id, own, made) {
      const d = state.design;
      d.palette = id;
      if (id === 'own') {
        d.paletteOwn = own || d.paletteOwn;
        d.paletteMade = made || null;
      }
      d.confirmed = { ...d.confirmed, palette: true };
      invalidateSignoff(ctx);
      afterLookPage(ctx);
    },

    /** One pick on a detail page (Light, World, Menus, HUD, Finish, Characters). `stay` redraws the page instead of leaving it. */
    chooseLook(field, value, { stay = false } = {}) {
      if (!LOOK_FIELDS.includes(field)) return;
      const d = state.design;
      d[field] = value;
      d.confirmed = { ...d.confirmed, [field]: true };
      /* A new HUD amount rewrites the best guess of what is on it; the contents page follows the amount. */
      if (field === 'hudAmount') d.confirmed.hudContents = false;
      fillDefaults(ctx);
      invalidateSignoff(ctx);
      if (stay) {
        renderScreen(ctx);
        return;
      }
      if (field === 'hudAmount' && !state.lookTour && state.fromLook) navigate(ctx, { screen: 'hudcontents' });
      else afterLookPage(ctx);
    },

    toggleHud(id) {
      const d = state.design;
      const list = hudList(d.hudContents);
      d.hudContents = hudString(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
      d.confirmed = { ...d.confirmed, hudContents: true };
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    /** "Done" on Characters and HUD contents: what is showing is the creator's. */
    finishLookPage() {
      const d = state.design;
      if (state.screen === 'characters') {
        d.confirmed = { ...d.confirmed, outfit: true, ...(d.camera === 'no-character' ? {} : { characters: true }) };
      } else if (state.screen === 'hudcontents') {
        d.confirmed = { ...d.confirmed, hudContents: true };
        /* Minimap ticked: the one follow-up question about it (the kind of map), asked once. */
        if (hudList(d.hudContents).includes('minimap') && !d.confirmed.minimap) {
          invalidateSignoff(ctx);
          navigate(ctx, { screen: 'minimap' });
          return;
        }
      }
      invalidateSignoff(ctx);
      afterLookPage(ctx);
    },

    /** A How it looks card: its page opens, and a pick there comes back here. */
    openLook(cardId) {
      state.lookTour = null;
      state.fromLook = true;
      navigate(ctx, { screen: cardId });
    },

    /** "Go through each one": every page the creator can change, in turn, then back to the cards. */
    startLookTour() {
      const brand = isRealBrand(state.brandKey);
      const d = state.design;
      const list = [];
      if (!brand) {
        list.push(stylesIn(ctx.lib, d.artFamily, d.camera).length ? 'artfamily' : null);
        if (!(lookEntry(ctx.lib, 'artStyle', d.artStyle) || {}).palette) list.push('colours');
      }
      list.push('light');
      if (!brand) list.push('characters');
      list.push('buildworld', 'menus', 'hud', 'hudcontents', 'finish');
      state.fromLook = true;
      state.lookTour = { list: list.filter(Boolean), i: 0 };
      navigate(ctx, { screen: state.lookTour.list[0] });
    },

    /** "These look right": the eight cards are agreed to as they are. */
    confirmLook() {
      state.design.confirmed = { ...state.design.confirmed, look: true };
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    /** Open one group's page of settings (#/setting/<group>). */
    openSettingGroup(groupId) {
      navigate(ctx, { screen: 'setting', group: groupId });
    },

    /** `text` is the creator's own description, for "Describe your own" (setting 'your-own'). */
    chooseSetting(id, text = '') {
      state.design.setting = id;
      state.design.settingText = id === 'your-own' ? String(text || '').trim().slice(0, 80) : '';
      state.design.worldSetting = settingOfPlace(ctx.lib, id);
      state.design.confirmed = { ...state.design.confirmed, setting: true };
      settingPicked(ctx);
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    /** One of the tested settings (world-lists.js): it keeps the Forge place where one place is the whole setting. */
    chooseWorldSetting(id) {
      if (!setWorldSetting(state.design, ctx.lib, id)) return;
      state.settingGroup = null;
      settingPicked(ctx);
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    /** "What is it about?": tick a theme on or off; a third one takes the place of the first. Drawn in place. */
    toggleTheme(id) {
      let list = themeList(state.design.themes);
      if (list.includes(id)) list = list.filter((x) => x !== id);
      else {
        list.push(id);
        if (list.length > MAX_THEMES) list = list.slice(-MAX_THEMES);
      }
      state.design.themes = list.join(',');
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    openThemeGroup(groupId) {
      state.themeGroup = groupId;
      renderScreen(ctx);
    },

    /** Continue (or "Not sure yet", which keeps no theme): the theme page is done. */
    confirmThemes({ none = false } = {}) {
      if (none) state.design.themes = '';
      state.design.confirmed = { ...state.design.confirmed, theme: true };
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    /** "Your starter pack": swap one piece for the next of its group (up to five swaps). Drawn in place. */
    swapStarter(itemId) {
      const pack = starterPack(ctx.lib, recordFromState(state));
      const swap = nextSwap(pack, itemId);
      const value = swap && addSwap(state.design.starterSwaps, swap);
      if (value === null || value === undefined) return;
      state.design.starterSwaps = value;
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    confirmStarter() {
      state.design.confirmed = { ...state.design.confirmed, starter: true };
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    chooseTone(id) {
      state.design.tone = id;
      markTheirs(state.design, 'tone');
      if (state.design.feelText) markTheirs(state.design, 'feelText');
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    /* ---------- the creator's own direction for the look (screens/direction.js, look-direction.js) ---------- */

    /** Typing in one of the look's own-words boxes: kept as typed, without a redraw, so the caret stays put. */
    setDirectionText(field, text) {
      if (!['feelText', 'signature', 'lookText', 'keep', 'never'].includes(field)) return;
      state.design[field] = String(text || '').slice(0, MAX_TEXT);
      if (state.design.fromDesc) delete state.design.fromDesc[field];
      invalidateSignoff(ctx);
      saveSession(sessionStore(), state);
    },

    /** "Keep these and go on" on What we pictured. */
    confirmPictured() {
      state.design.confirmed = { ...state.design.confirmed, pictured: true };
      goNext(ctx);
    },

    /** "Start the look from scratch": every look answer the description gave is taken back. */
    clearPictured() {
      const d = state.design;
      const from = d.fromDesc || {};
      if (from.tone && !d.confirmed.tone) d.tone = null;
      for (const field of ['feelText', 'keep', 'never']) if (from[field]) d[field] = '';
      if (from.refs) d.refs = tidyRefs(d.refs).filter((r) => r.from !== 'description');
      d.lookHints = {};
      d.lookBrief = null;
      d.artText = null;
      d.lookNot = [];
      d.fromDesc = {};
      d.confirmed = { ...d.confirmed, pictured: true };
      fillDefaults(ctx);
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    /** Add a reference from typed words or a pasted link. */
    addRef(text) {
      const d = state.design;
      const refs = tidyRefs(d.refs);
      if (refs.length >= MAX_REFS) return;
      const t = String(text || '').trim();
      if (!t) return;
      let ref;
      if (/^https?:\/\//i.test(t)) {
        const isPicture = /^https:\/\/.+\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(t);
        let host = '';
        try { host = new URL(t).hostname.replace(/^www\./, ''); } catch { host = ''; }
        ref = newRef({ name: isPicture ? '' : host, link: t, image: isPicture ? t : '' });
        if (!ref.name && !ref.image) return;
      } else ref = newRef({ name: t });
      d.refs = [...refs, ref];
      markTheirs(d, 'refs');
      invalidateSignoff(ctx);
      renderScreen(ctx);
      const box = document.querySelector('.g-ref-add');
      if (box) box.focus({ preventScroll: true });
    },

    /** A picture dropped, pasted or chosen: a new reference with it, named by the creator after. */
    async addRefPicture(file) {
      const image = await shrinkPicture(file);
      if (!image) {
        state.notice = { tone: 'warn', text: 'That file is not a picture Forge can read. Try a PNG, JPEG or WebP.', on: state.screen };
        renderScreen(ctx);
        return;
      }
      const d = state.design;
      const refs = tidyRefs(d.refs);
      if (refs.length >= MAX_REFS) return;
      d.refs = [...refs, newRef({ name: '', image, kind: 'other' })];
      markTheirs(d, 'refs');
      invalidateSignoff(ctx);
      renderScreen(ctx);
      const names = document.querySelectorAll('.g-ref-name');
      if (names.length) names[names.length - 1].focus();
    },

    /** A picture for an existing reference. */
    async refPicture(id, file) {
      const image = await shrinkPicture(file);
      if (image) actions.updateRef(id, { image, credit: null });
    },

    /** Change one reference. `renamed` re-reads its kind and traits from the new name; `quiet` keeps the page as it is. */
    updateRef(id, patch, { renamed = false, quiet = false } = {}) {
      const d = state.design;
      d.refs = tidyRefs(d.refs).map((r) => {
        if (r.id !== id) return r;
        const next = { ...r, ...patch, from: 'you' };
        if (renamed) {
          const name = String(patch.name || '').trim().slice(0, 80);
          next.name = name;
          next.kind = guessKind(name);
          next.traits = traitsFor(name);
          next.keepTraits = next.traits.slice();
          setFound(id, null);
        }
        if (patch.link !== undefined && patch.link && !/^https?:\/\//i.test(patch.link)) next.link = '';
        return next;
      });
      markTheirs(d, 'refs');
      invalidateSignoff(ctx);
      if (quiet) saveSession(sessionStore(), state);
      else renderScreen(ctx);
    },

    removeRef(id) {
      const d = state.design;
      d.refs = tidyRefs(d.refs).filter((r) => r.id !== id);
      setFound(id, null);
      markTheirs(d, 'refs');
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    /** "Find pictures": free, openly licensed pictures for the reference's name (Openverse, Wikimedia Commons). */
    async findPictures(id) {
      const ref = tidyRefs(state.design.refs).find((r) => r.id === id);
      if (!ref || !ref.name) return;
      setFound(id, 'busy');
      renderScreen(ctx);
      const hits = await searchPictures(ref.name);
      setFound(id, hits);
      if (state.screen === 'refs') renderScreen(ctx);
    },

    pickFound(id, picture) {
      setFound(id, null);
      actions.updateRef(id, { image: picture.thumb, credit: { title: picture.title, creator: picture.creator, license: picture.license, source: picture.source, url: picture.url } });
    },

    confirmRefs() {
      const d = state.design;
      d.refs = tidyRefs(d.refs);
      d.confirmed = { ...d.confirmed, refs: true };
      if (d.signature) markTheirs(d, 'signature');
      fillDefaults(ctx);
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    /** One of the three looks: its style is the creator's. */
    chooseLookPick(id) {
      const d = state.design;
      d.artStyle = id;
      d.artFamily = familyOfStyle(ctx.lib, id) || d.artFamily;
      d.confirmed = { ...d.confirmed, artStyle: true, artFamily: true, lookPick: true };
      if ((lookEntry(ctx.lib, 'artStyle', id) || {}).palette) d.confirmed.palette = false;
      if (d.lookText) markTheirs(d, 'lookText');
      fillDefaults(ctx);
      invalidateSignoff(ctx);
      afterLookPage(ctx);
    },

    /** "Use my words": the creator's own look, kept as written; the closest style follows it as a best guess. */
    useLookText() {
      const d = state.design;
      if (!String(d.lookText || '').trim()) {
        state.notice = { tone: 'warn', text: 'Write a few words about the look first, or pick one of the three.', on: state.screen };
        renderScreen(ctx);
        return;
      }
      markTheirs(d, 'lookText');
      d.confirmed = { ...d.confirmed, lookPick: true, artStyle: false };
      fillDefaults(ctx);
      invalidateSignoff(ctx);
      afterLookPage(ctx);
    },

    /** "See every style": the family and style pages, as before. */
    browseStyles() {
      navigate(ctx, { screen: 'artfamily' });
    },

    saveKeepNever() {
      const d = state.design;
      if (d.keep) markTheirs(d, 'keep');
      if (d.never) markTheirs(d, 'never');
      d.confirmed = { ...d.confirmed, keepNever: true };
      invalidateSignoff(ctx);
      afterLookPage(ctx);
    },

    confirmStyleGuide() {
      state.design.confirmed = { ...state.design.confirmed, styleGuide: true };
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    /** From the sign-off page's "Change" links: open the screen that made a choice. */
    changeChoice(screen) {
      /* A game that came through the route changes its type and its rules on the route's own pages. */
      if (screen === 'gametype' && state.design.route) {
        navigate(ctx, { screen: 'route', step: 'type' });
        return;
      }
      if (screen === 'gametype' && !state.categoryKey) {
        navigate(ctx, { screen: 'category' });
        return;
      }
      navigate(ctx, withSettingGroup({ screen }));
    },

    setDesignField(field, value) {
      if (!['team', 'timeAvailable', 'logicBy', 'assetsBy'].includes(field)) return;
      state.design[field] = value || null;
      /* A pick is the creator's, "Not given" included: it is never guessed over again. The other field, if still a
       * guess, follows (a bigger team needs less time). */
      state.design.confirmed = { ...state.design.confirmed, [field]: true, ...(field === 'team' ? { teamFromPurpose: false } : {}) };
      guessProfile(ctx);
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    /** "About you" tiles (screens/profile.js): the pick is the creator's, and the flow moves on. */
    chooseProfile(field, value) {
      if (!['team', 'logicBy', 'assetsBy'].includes(field)) return;
      state.design[field] = value;
      state.design.confirmed = { ...state.design.confirmed, [field]: true, ...(field === 'team' ? { teamFromPurpose: false } : {}) };
      guessProfile(ctx);
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    /** The Assets step (screens/assets.js): save the plan, derive the older single answer from it, and move on. */
    chooseAssetPlan(plan) {
      const p = normalizePlan(plan);
      if (!planIsAnswered(p)) return;
      state.design.assetBase = p.base;
      state.design.assetSources = p.sources.join(',');
      state.design.assetsBy = legacyAssetsBy(p);
      state.design.confirmed = { ...state.design.confirmed, assetsBy: true };
      invalidateSignoff(ctx);
      goNext(ctx);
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
      if (!readyToSign(record, data, ctx.lib)) {
        state.notice = { tone: 'warn', text: 'Give the game a name before signing it off.', on: state.screen };
        renderScreen(ctx);
        return;
      }
      const signer = String(state.signerName || '').trim();
      if (!signer) {
        state.notice = { tone: 'warn', text: 'Add the name of whoever is signing it off.', on: state.screen };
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
        /* The same words as on the page: wait for the ones still being written. */
        if (ctx.frontPending && ctx.frontJob) { flash('Finishing the text first, then the PDF comes.', 'pdf'); await ctx.frontJob.catch(() => null); }
        const d = state.design;
        const input = { dataset: data, lib: ctx.lib, record: recordFromState(state), edits: d.edits, authored: d.authored, signoff: d.signoff, ai: d.ai ? d.ai.data : null, front: d.front ? d.front.data : null, worldPic: worldPicOf(state, recordFromState(state)), worldPicOld: worldPicStale(d, recordFromState(state)), heroPic: heroPicOf(state), foePic: foePicOf(state), mobs: mobsOf(state), people: peopleOf(state), crowd: crowdShown(state), ...lookForDocument(ctx) };
        let doc;
        let images = {};
        if (structure === 'pro') {
          const [{ buildProDocument }, { mockJpegs }] = await Promise.all([import('../gdd-pro.js'), import('../gdd-scene-render.js')]);
          doc = buildProDocument(input);
          /* the three screens, drawn on the Style stage's own scene pictures and UI kit, at 2560 x 1440 */
          images = await mockJpegs({ lib: ctx.lib, record: input.record || recordFromState(state), name: input.record.name || 'Your Game', own: doc.mock.own || null }).catch(() => ({}));
          Object.assign(images, await pictureJpegs(doc));
          if (doc.cover.photo) Object.assign(images, await pictureJpegs({ sections: [{ blocks: [{ type: 'pictures', items: [{ src: doc.cover.photo, key: 'Cover', shape: 595 / 500 }] }] }] }));
          if (doc.cover.logo) Object.assign(images, await pictureJpegs({ sections: [{ blocks: [{ type: 'pictures', items: [{ src: doc.cover.logo, key: 'CoverLogo', ground: doc.cover.logoGround, turn: doc.cover.logoTurn }] }] }] }));
          if (doc.cover.pic) {
            const { coverJpeg } = await import('../gdd-cover-art.js');
            const jpeg = await coverJpeg(doc.cover.pic.src, doc.cover.tones).catch(() => null);
            if (jpeg) images.Cover = jpeg;
          }
        } else doc = buildGddDocument(input);
        const bytes = renderGddPdf(doc, { structure, images });
        saveBlob(new Blob([bytes], { type: 'application/pdf' }), pdfFileName(doc, structure));
      } catch (error) {
        state.notice = { tone: 'warn', text: `The PDF could not be made: ${error && error.message ? error.message : error}` };
        renderScreen(ctx);
      }
    },

    /** The design document as Markdown text. */
    async downloadMarkdown() {
      const [{ buildProDocument }, { proMarkdown }, { pdfFileName }] = await Promise.all([import('../gdd-pro.js'), import('../gdd-markdown.js'), import('../gdd-pdf.js')]);
      const d = state.design;
      const doc = buildProDocument({ dataset: data, lib: ctx.lib, record: recordFromState(state), edits: d.edits, authored: d.authored, signoff: d.signoff, ai: d.ai ? d.ai.data : null, front: d.front ? d.front.data : null, worldPic: worldPicOf(state, recordFromState(state)), worldPicOld: worldPicStale(d, recordFromState(state)), heroPic: heroPicOf(state), foePic: foePicOf(state), mobs: mobsOf(state), people: peopleOf(state), crowd: crowdShown(state), ...lookForDocument(ctx) });
      saveBlob(new Blob([proMarkdown(doc)], { type: 'text/markdown' }), pdfFileName(doc, 'pro').replace(/\.pdf$/, '.md'));
    },

    /** The design record (every answer) as a JSON file. */
    downloadRecord() {
      const record = recordFromState(state);
      /* What the design questions v2 make of it (route/v2-route.js): the pack, settings, systems and design rules a build needs. */
      const architecture = architectureOf(archOf(data), state.design.route);
      if (architecture) record.architecture = architecture;
      const name = String(state.gameName || 'game').normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'game';
      saveBlob(new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }), `${name}-design-record.json`);
    },

    /**
     * The build kit: three small files for the project folder. AGENTS.md (the instructions, from the build loop service, with this game's
     * name filled in), CLAUDE.md (one line pointing Claude Code at it) and mcp.json (the reporting connection, with a key that can only
     * report and carries the person's name and group). No team code and nothing to install.
     */
    async downloadBuildKit() {
      try {
        const cfg = await (await fetch('buildloop.json', { cache: 'no-store' })).json();
        if (!cfg || !cfg.url) throw new Error('the build loop address is not set');
        const base = String(cfg.url).replace(/\/+$/, '');
        let person = '', group = '';
        try { person = localStorage.getItem('forge.kit.person') || ''; group = localStorage.getItem('forge.kit.group') || ''; } catch { /* private mode */ }
        person = person.trim();
        if (!person) throw new Error('type your first name in the box above the button first (it names your runs on the team dashboard)');
        const q = new URLSearchParams({ name: String(state.gameName || '').trim(), engine: 'uefn' });
        /* The assets plan (assets-plan.js): the kit tells the build how to get assets from each source the creator chose. */
        const plan = normalizePlan({ base: state.design.assetBase, sources: state.design.assetSources });
        if (plan.base) q.set('base', plan.base);
        else if (plan.sources.length) q.set('assets', plan.sources.join(','));
        const [md, mcp] = await Promise.all([
          fetch(`${base}/kit/AGENTS.md?${q}`),
          fetch(`${base}/kit/mcp.json?${new URLSearchParams({ name: person, group: group === 'control' ? 'control' : 'test' })}`)
        ]);
        if (!md.ok) throw new Error(`the build loop answered ${md.status}`);
        if (!mcp.ok) throw new Error(`the build loop could not make a reporting key (${mcp.status})`);
        saveBlob(new Blob([await md.text()], { type: 'text/markdown' }), 'AGENTS.md');
        saveBlob(new Blob(['Read AGENTS.md in this folder first and follow it for the whole session. It also says how to report your progress to Forge.\n'], { type: 'text/markdown' }), 'CLAUDE.md');
        saveBlob(new Blob([JSON.stringify(await mcp.json(), null, 2) + '\n'], { type: 'application/json' }), 'mcp.json');
        state.notice = { tone: 'success', text: 'Saved AGENTS.md, CLAUDE.md and mcp.json. Put all three in your UEFN project folder, rename mcp.json to .mcp.json (with the dot), then open the folder in Claude Code and approve the Forge reporter when it asks.' };
        renderScreen(ctx);
      } catch (error) {
        state.notice = { tone: 'warn', text: `The build kit could not be fetched: ${error && error.message ? error.message : error}` };
        renderScreen(ctx);
      }
    },

    goToScreen(screen) {
      navigate(ctx, { screen });
    },

    /** "I'm happy, continue": on to the downloads. */
    approveDocument() {
      navigate(ctx, { screen: 'downloads' });
    },

    /**
     * The chat that edits the document (server/gdd-edit.mjs). It sends the editable paragraphs and one instruction, and gets
     * back replacement text for some of them. Each change is logged with what it replaced, so it can be shown and undone.
     */
    async askDocEdit(text) {
      const chat = (state.docChat = state.docChat || { messages: [], busy: false, log: [] });
      const run = (chat.run = {});
      try { await actions.makeDocEdit(text, chat); } catch (e) {
        console.error('[changes]', e && e.message ? e.message : e);
        if (chat.busy && chat.run === run) chat.messages.push({ role: 'ai', text: 'Something went wrong while I was working on that. Read what is in the document now, and ask again for what is not there.' });
      } finally {
        /* Whatever happened, "Working on it" never stays: nothing else could be asked for after it. */
        if (chat.busy && chat.run === run) { chat.busy = false; if (state.docChat === chat) renderScreen(ctx); }
      }
    },
    async makeDocEdit(text, chat) {
      const design = state.design;
      chat.messages.push({ role: 'you', text });
      chat.busy = true;
      /* What it is doing now, said on the page. */
      const now = (stage) => { chat.stage = stage; if (state.docChat === chat) renderScreen(ctx); };
      /* An answer that never comes is no answer: the server gives up before these do. */
      const within = (call, seconds) => { let t; return Promise.race([call, new Promise((r) => { t = setTimeout(() => r({ ok: false, error: 'That took too long, so nothing was changed. Try asking again.' }), seconds * 1000); })]).finally(() => clearTimeout(t)); };
      chat.stage = ctx.frontJob ? 'Waiting for the document to be finished first…' : 'Making the change…';
      state.docDraft = '';
      renderScreen(ctx);
      /* While the document is still being written there is nothing to change yet. Reading it back is a job of its own, started when the writing is done. */
      for (let job = null; ctx.frontJob && ctx.frontJob !== job;) { job = ctx.frontJob; await job.catch(() => null); }
      if (state.design !== design) return;
      now('Making the change…');
      const [{ docOf }, { ownGame }, C, { linesToCheck }] = await Promise.all([import('./screens/document.js'), import('../own-game.js'), import('../doc-changes.js'), import('../gdd-check.js')]);
      if (state.design !== design) return;
      const sheetNow = () => (design.front && design.front.data && design.front.data.sheet === 2 ? design.front.data : null);
      const before = JSON.stringify(Object.fromEntries(['desc', 'worldText', 'playText', 'castText', 'signature', 'edits', 'over', 'front', 'walk', 'business', 'changes'].map((k) => [k, design[k] === undefined ? null : design[k]])));
      const name = state.gameName;
      const changed = [];
      /* One request to the AI, put into the document. `ask` is what they said, or only the part of it that was not done the first time. */
      const change = async (ask, only = null) => {
        const own = ownGame(recordFromState(state), data), sheet = sheetNow();
        const items = C.itemsOf({ name: state.gameName, design, doc: docOf(ctx), own, sheet });
        const called = ask === text ? C.askedName(text) : '';
        const result = called ? { ok: true, changes: [{ id: 'name', text: called }] } : await within(postJson('/api/gdd-edit', { instruction: ask, name: state.gameName, fields: only ? only(items) : items, lists: sheet && !only ? C.ADD_LISTS : [], history: chat.messages.slice(-6, -1).map((m) => ({ role: m.role, text: m.text })) }), ask === text ? 225 : 90).catch(() => null);
        if (state.design !== design || !result || !result.ok) return result;
        const target = { name: state.gameName, design };
        const now = C.changeDesign(target, items, C.onlyAsked(text, items, result));
        state.gameName = target.name;
        if (now.some((c) => c.id === 'name')) { design.nameAuto = false; design.nameAsked = true; }
        changed.push(...now);
        /* The new text is made from their changed words already, so it is not written all over again. */
        if (design.front && design.front.data) design.front.stamp = frontStamp(state, data);
        return result;
      };
      let old = []; /* lines that still give the fact that was changed */
      /* Each thing they asked for, looked up in the document as it is now. */
      const readBack = async (asks) => {
        const doc = docOf(ctx), lines = [...linesToCheck(doc.sections, recordFromState(state), 180, sheetNow()), ...C.lookLines(doc)];
        const got = await within(postJson('/api/gdd-edit', { instruction: text, verify: asks, lines, was: changed.filter((c) => c.before && c.id !== 'name').map((c) => ({ before: c.before, after: c.after })).slice(-12) }), 60).catch(() => null);
        old = got && got.ok && Array.isArray(got.old) ? got.old : [];
        return got && got.ok && Array.isArray(got.parts) ? got.parts : [];
      };
      const result = await change(text);
      if (state.design !== design) return; /* another game was opened while the AI worked: these words belong to the last one */
      if (!result || !result.ok) {
        chat.busy = false;
        /* Nothing happened, so what they wrote is put back in the box to send again. */
        if (!String(state.docDraft || '').trim()) state.docDraft = text;
        chat.messages.push({ role: 'ai', text: (result && result.error) || 'The AI could not be reached, so nothing was changed. You can still change any paragraph with its Edit button.' });
        renderScreen(ctx);
        return;
      }
      if (changed.length) design.changes = [...(design.changes || []), text.slice(0, 300)].slice(-8);
      let parts = [];
      if ((result.parts || []).length) {
        now('Checking that it is right everywhere…');
        parts = await readBack(result.parts.map((p) => p.ask));
        if (state.design !== design) return;
        /* What it said it did and did not do is asked for once more, on its own. */
        const again = parts.filter((p, i) => p.there === false && (result.parts[i] || {}).done);
        if (again.length || old.length) {
          now(old.length ? `Putting ${old.length} more line${old.length > 1 ? 's' : ''} right…` : 'Doing the part that was missed…');
          const lines = old, still = lines.length ? `I asked: "${text.slice(0, 250)}". These lines still give the old fact, put them right too, changing only what is not true any more: ${lines.map((l) => `"${l.slice(0, 60)}"`).join('; ')}`.slice(0, 590) : '';
          if (again.length) await change(`Of what I asked, this is not in the document yet: ${again.map((p) => `${p.ask}${p.missing ? ` (missing: ${p.missing})` : ''}`).join('; ')}. Do only this.`);
          if (state.design !== design) return;
          if (still) await change(still, (items) => { const those = C.itemsIn(items, lines); return those.length ? those : items; });
          if (state.design !== design) return;
          now('Checking it once more…');
          const second = await readBack((again.length ? again : parts).map((p) => p.ask));
          if (state.design !== design) return;
          parts = parts.map((p) => second.find((x) => x.ask === p.ask) || p);
        }
        /* What it said itself that it could not do has its reason already. */
        parts = parts.map((p) => ({ ...p, admitted: (result.parts.find((x) => x.ask === p.ask) || {}).done === false }));
      }
      chat.busy = false;
      /* Changed twice counts once: from what it was to what it is. */
      const once = [];
      for (const c of changed) { const was = once.find((x) => x.id === c.id && x.after && x.after === c.before); if (was) Object.assign(was, { after: c.after, label: c.label }); else once.push({ ...c }); }
      const { done, missed } = C.checkDone(once, C.printedText(docOf(ctx)));
      if (changed.length) {
        chat.log.push({ before, name, labels: once.map((c) => c.label) });
        invalidateSignoff(ctx);
      }
      chat.messages.push({ role: 'ai', text: C.sayDone({ done, missed }, result.couldnt, parts, old), changes: done.map((c) => ({ label: c.label, before: c.before, after: c.after })) });
      renderScreen(ctx);
    },

    /** Put everything back as it was before the last chat edit. */
    undoDocEdit() {
      const chat = state.docChat;
      const last = chat && chat.log.pop();
      if (!last) return;
      for (const [k, v] of Object.entries(JSON.parse(last.before))) { if (v === null) delete state.design[k]; else state.design[k] = v; }
      state.gameName = last.name;
      chat.messages.push({ role: 'ai', text: `Undone: ${[...new Set(last.labels)].join(', ')}.` });
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    /** The box beside the document: the new name goes everywhere the old one was printed. */
    nameDocument(name) {
      const d = state.design;
      const old = state.gameName;
      const next = String(name || '').trim().slice(0, 60);
      if (next === old) return;
      state.gameName = next;
      d.nameAuto = false;
      d.nameAsked = true;
      if (d.front && d.front.data) d.front.data = renamed(d.front.data, old, next);
      if (d.edits) d.edits = renamed(d.edits, old, next);
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    /** "Try again" when the AI could not be reached for the document. */
    retryDocument() {
      ctx.frontOver = null;
      renderScreen(ctx);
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

    /** The design document's "Try X instead": take the idea, and the next click offers the one after it. */
    useNameIdea(idea) {
      state.gameName = idea.name;
      state.design.nameAuto = false;
      state.design.nameIdeaStep = idea.step + 1;
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    /* ---------- "Name your game" (screens/name.js) ---------- */

    /** Typing in the name box. The screen is not redrawn, so the cursor stays where it is. */
    typeName(name) {
      state.gameName = String(name || '').slice(0, 60);
      state.design.nameAuto = false;
      invalidateSignoff(ctx);
    },

    /** One of the three ideas goes in the box, where it can still be changed. */
    pickName(name) {
      state.gameName = name;
      state.design.nameAuto = false;
      state.nameFocus = 'input';
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    /** "Show me others": the next round of ideas, one per tone. */
    shuffleNames() {
      state.design.nameRound = (state.design.nameRound || 0) + 1;
      state.nameFocus = 'shuffle';
      renderScreen(ctx);
    },

    /** Go on to the design document, named or not ("Skip, name it later" leaves the name empty). */
    /** "How will it make money?" on the business case page: the route's own `business` answer (questions.json), asked there since 2026-12-28. */
    chooseBusinessModel(id) {
      actions.routeAnswer('business', (a) => { v2Of(a).answers.business = id; }, { stay: true });
    },

    /* ---------- the business case page (screens/business.js, business/engine.js, server/business-fill.mjs) ---------- */

    /** Make sure the page has its cards: the rules fill-in at once, then (once per game) one AI call, if the server has a key. */
    ensureBusiness() {
      if (!lib.business || !state.gameTypeKey) return;
      state.design.business = rulesFill(recordFromState(state), data, lib, state.design.business);
      if (!state.bizAi) {
        state.bizAi = { status: 'idle' };
        const aiDone = Object.values(state.design.business.src).includes('ai');
        if (!aiDone) setTimeout(() => runBusinessFill(ctx, null, false), 0);
        else state.bizAi = { status: 'done', model: 'saved earlier', cached: true };
      }
    },

    /** A card's own Regenerate: a new try for that card only (it skips the saved answer). */
    regenerateBusiness(card) {
      const parts = { name: ['names'], audience: ['audience'], usp: ['usp'], pitch: ['pitch'], similar: ['similar'], money: ['money'], risks: ['risks'] }[card];
      if (parts) runBusinessFill(ctx, parts, true);
    },

    /** Typing in a card: kept as typed with no redraw, so the caret stays put; the card becomes the creator's own. */
    setBusiness(card, patch) {
      const b = state.design.business;
      if (!b) return;
      for (const [key, value] of Object.entries(patch)) b[key] = cleanText(value, key === 'description' ? 700 : 240);
      b.src[card] = 'you';
      delete b.accepted[card];
      invalidateSignoff(ctx);
    },

    toggleAudience(id) {
      const b = state.design.business;
      const on = b.audience.includes(id);
      b.audience = on ? b.audience.filter((x) => x !== id) : [...b.audience, id].slice(-2);
      b.audienceWhy = '';
      b.src.audience = 'you';
      delete b.accepted.audience;
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    addSimilar(name) {
      const b = state.design.business;
      const n = cleanText(name, 40);
      if (!n || b.similar.some((x) => x.toLowerCase() === n.toLowerCase())) return;
      b.similar = [...b.similar, n].slice(0, 5);
      b.src.similar = 'you';
      delete b.accepted.similar;
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    removeSimilar(name) {
      const b = state.design.business;
      b.similar = b.similar.filter((x) => x !== name);
      b.src.similar = 'you';
      delete b.accepted.similar;
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    /** Tick or untick a way to earn. Custom outfits and engagement payouts never go together; ticking it also sets the outfit pick. */
    toggleMoney(id) {
      const d = state.design;
      const b = d.business;
      let ids = [...b.money];
      if (id === 'engagement' && ids.includes('custom_outfits')) return;
      if (id === 'custom_outfits') {
        const on = !ids.includes(id);
        d.outfit = on ? 'custom-everyone' : 'own-outfit';
        d.confirmed = { ...d.confirmed, outfit: true };
        ids = on ? ids.filter((x) => x !== 'engagement').concat(id) : ids.filter((x) => x !== id).concat('engagement');
      } else ids = ids.includes(id) ? ids.filter((x) => x !== id) : ids.concat(id);
      b.money = fixMoney(ids, lib, d.outfit === 'custom-everyone');
      b.src.money = 'you';
      delete b.accepted.money;
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    pickBusinessName(name) {
      state.gameName = String(name).slice(0, 60);
      state.design.nameAuto = false;
      state.design.nameAsked = true;
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    acceptBusiness(card) {
      state.design.business.accepted[card] = true;
      renderScreen(ctx);
    },

    acceptAllBusiness() {
      const b = state.design.business;
      for (const card of ['name', 'audience', 'usp', 'pitch', 'similar', 'money', 'risks']) b.accepted[card] = true;
      renderScreen(ctx);
    },

    /**
     * The end of the business case: on to the document, with or without the AI-written detailed version. Either way the page
     * has been passed, so the guide does not ask for it again.
     */
    async finishBusiness({ detailed = false } = {}) {
      const b = state.design.business;
      if (b) b.done = true;
      if (!detailed) {
        navigate(ctx, { screen: 'signoff' });
        return;
      }
      await ctx.actions.generateDetailed({ nonce: false, stay: true });
      navigate(ctx, { screen: 'signoff' });
    },

    /** Ask for the AI-drafted detailed sections (server/gdd-write.mjs). With no key or on a failure the document stays rules-only. */
    async generateDetailed({ nonce = false, stay = false } = {}) {
      const record = recordFromState(state);
      const design = state.design;
      state.gddAi = { status: 'working' };
      renderScreen(ctx);
      let result = null;
      try {
        result = await postJson('/api/gdd-write', { record, nonce });
      } catch {
        result = null;
      }
      if (state.design !== design) return; /* another game was opened meanwhile */
      if (result && result.source === 'ai' && result.data) {
        state.design.ai = { data: result.data, key: result.key || '', stamp: stampOf(record), source: 'ai', model: result.model || '', cached: Boolean(result.cached), at: new Date().toISOString().slice(0, 10) };
      } else {
        state.design.ai = null;
        state.notice = { tone: 'warn', text: `The detailed document could not be written by the AI. ${result && result.note ? result.note : 'The AI did not answer.'} This is the rules-only document; you can try again from here.` };
      }
      state.gddAi = { status: 'idle' };
      invalidateSignoff(ctx);
      if (!stay) renderScreen(ctx);
    },

    /** Take the AI draft off the document (the rules-only document comes back). */
    removeAiDraft() {
      state.design.ai = null;
      state.design.edits = Object.fromEntries(Object.entries(state.design.edits || {}).filter(([k]) => !k.startsWith('ai_')));
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    /** Something on the downloads page needs a name (saving, building): ask on the "Name your game" page, then carry on with it. */
    askName(then) {
      state.nameThen = then;
      navigate(ctx, { screen: 'name' });
    },

    finishNaming({ skip = false } = {}) {
      if (skip) state.gameName = '';
      state.gameName = String(state.gameName || '').trim();
      state.design.nameAsked = true;
      const then = state.nameThen;
      state.nameThen = null;
      if (then) {
        if (then === 'build' && !skip) return actions.startBuilding();
        navigate(ctx, { screen: 'downloads' });
        if (then === 'save' && !skip) actions.saveGame(state.gameName);
        return;
      }
      goNext(ctx);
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
      if (!trimmed && state.screen === 'downloads') return actions.askName('save');
      if (!trimmed) {
        state.notice = { tone: 'warn', text: 'Give the game a name before saving.', on: state.screen };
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
      leaveGame(ctx);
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

    /**
     * The scope page (screens/scope.js): why it is being made, how long there is, who is making it, and the depth. Each pick
     * is the creator's; applyScope fills best guesses for the rest, and for learning or a production the experience too.
     */
    chooseScope(field, value) {
      if (!['purpose', 'timeline', 'team'].includes(field)) return;
      const d = state.design;
      d[field] = value;
      const c = (d.confirmed = { ...d.confirmed });
      if (field === 'timeline') c.timeline = true;
      if (field === 'team') { c.team = true; c.teamFromPurpose = false; }
      applyScope(d);
      const p = purposeOf(d.purpose);
      if (field === 'purpose' && p && p.experienceLevel && !state.experienceChosen) {
        state.experienceLevel = p.experienceLevel;
        state.experienceChosen = true;
      }
      guessProfile(ctx);
      invalidateSignoff(ctx);
      renderScreen(ctx);
    },

    /**
     * Continue from the scope page: always the first question (2026-12-10). A game already in the session keeps its answers,
     * ticked, but is walked through again: resuming it skipped every question and landed on its finished document.
     */
    /**
     * "Answer Questions" on the home screen. With a game already under way in this tab it asks first: a second game used to inherit
     * the first one's name, look and saved copy, and saving it wrote over the first (2026-12-27).
     */
    startQuestions() {
      const r = state.design.route;
      if (state.gameTypeKey || (r && (bothBoxes(r) || r.descDone))) {
        const name = String(state.gameName || '').trim();
        const keep = state.gameId ? `${name ? `"${name}"` : 'The one you saved'} stays in Your games.` : `${name ? `"${name}"` : 'The game you are on'} has not been saved and will be cleared.`;
        if (!window.confirm(`Start a new game?\n\n${keep}\n\nCancel goes back to the game you were on.`)) {
          goNext(ctx);
          return;
        }
        leaveGame(ctx);
        const fresh = createState(data, { devMode: state.devMode, summaryLayout: state.summaryLayout, summaryBarOpen: state.summaryBarOpen });
        Object.assign(state, fresh);
      }
      navigate(ctx, { screen: 'scope' });
    },

    scopeContinue() {
      if (!state.design.purpose) return;
      if (archOf(data) && state.design.route) v2Of(state.design.route);
      navigate(ctx, { screen: 'route', step: routeSteps(data, state)[0] });
    },

    chooseExperience(levelId) {
      state.experienceLevel = levelId;
      state.experienceChosen = true;
      state.stepIndex = 0;
      invalidateSignoff(ctx);
      goNext(ctx);
    },

    startBuilding() {
      if (!String(state.gameName || '').trim() && state.screen === 'downloads') return actions.askName('build');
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
  /* The design walk after "Here's your game" (walk.js). */
  Object.assign(actions, walkActions(ctx, {
    navigate: (route, options) => navigate(ctx, route, options),
    render: () => renderScreen(ctx),
    record: () => recordFromState(state),
    touched: () => invalidateSignoff(ctx),
    save: () => saveSession(sessionStore(), state),
    finish: () => actions.routeFinish(),
    ready: () => ensureFront(ctx),
    settle: () => { if (!state.gameTypeKey) return; agreeLook(state.design, state.gameTypeKey, ctx.lib); fillDefaults(ctx); },
    answerAge: (id) => actions.routeAnswer('age', (a) => { a.age = id; }, { draw: false }),
    postJson,
    getJson: async (url) => (await fetch(url)).json(),
    cutSheet,
    cutPicture
  }));
  return actions;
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
  for (const field of [...SHAPE_FIELDS, ...PLAY_FIELDS]) d[field] = null;
  d.confirmed.shape = false;
  d.confirmed.camera = false;
  d.confirmed.controls = false;
  d.picked = {};
  /* How it is won and how it looks are the new type's own guesses too, to be agreed again. */
  d.confirmed.win = false;
  d.confirmed.look = false;
  for (const field of LOOK_FIELDS) {
    d[field] = null;
    d.confirmed[field] = false;
  }
  d.paletteOwn = null;
  d.paletteMade = null;
  /* A spin's exact reel game type belongs to the spin; a type chosen here is the catalogue's own. */
  d.reelType = null;
  if (!d.confirmed.tone) d.tone = null;
  d.signoff = null;
  state.design = d;
  fillDefaults(ctx);
}

/** The How it plays fields each design question decides (design.own holds the ones changed there since). */
const OWN_FIELDS = { players: ['playerCount', 'players'], sides: ['players'], session: ['session'], win: ['win'], view: ['camera'], worldShape: ['world'] };

/**
 * Before the review screen is drawn, and again when it is accepted: everything the route and the description settled goes onto the
 * design, so every tile has a value. Values nobody picked stay guesses.
 */
function settleReview(ctx) {
  const { data, lib, state } = ctx;
  const a = routeAnswers(data, state);
  const key = a && RouteEngine.effMaps(a).find((id) => data.gameTypes[id]);
  if (!key) return false;
  if (state.gameTypeKey !== key) switchGameType(ctx, key);
  applyRouteToState(state, data, lib);
  applyWorldReview(state.design, a, lib);
  agreeLook(state.design, key, lib);
  fillDefaults(ctx);
  guessProfile(ctx);
  return true;
}

/** The review screen is accepted: whatever was not picked stands as a best guess, and the document has everything it needs. */
function acceptReview(ctx) {
  const { data, lib, state } = ctx;
  const d = state.design;
  reopenReview(state);
  const mine = { confirmed: { ...d.confirmed }, experience: Boolean(state.experienceChosen), brand: state.brandKey };
  const record = completeRecord({ ...recordFromState(state), brandKey: state.brandKey || 'original' }, { lib, dataset: data });
  settleAsGuesses(record);
  for (const f of ['logicBy', 'assetsBy']) if (mine.confirmed[f]) record.confirmed[f] = true;
  applyRecordToState(state, record, data);
  state.design.nameAsked = true;
  mine.look = Object.fromEntries(LOOK_FIELDS.map((f) => [f, state.design[f]]));
  state.design.reviewKept = mine;
  const v = v2Of(state.design.route);
  v.review = { ...(v.review || {}), seen: true, pending: false, done: true };
}

/** A setting picked on the full setting page answers the route's own setting question too. */
function settingPicked(ctx) {
  const { data, state } = ctx;
  const a = routeAnswers(data, state);
  if (!archOf(data) || !a || !a.v2 || !a.v2.auto) return;
  a.v2.world = { settings: [], themes: [], styles: [], sure: {}, ...(a.v2.world || {}), setting: state.design.worldSetting || null, picked: true };
}

/** Back on the review screen, or new words: only what the creator picked counts as picked again. */
function reopenReview(state) {
  const d = state.design;
  const mine = d.reviewKept;
  if (!mine) return;
  d.confirmed = { ...mine.confirmed };
  state.experienceChosen = mine.experience;
  state.brandKey = mine.brand;
  state.previewBrandKey = mine.brand;
  delete d.reviewKept;
}

/** What picking on a page settles, so a pick made after the document was made is still the creator's when the review opens again. */
const PICKED_ON = { setting: ['setting'], theme: ['theme'], tone: ['tone'], lookpick: ['lookPick', 'artStyle', 'artFamily'], artfamily: ['artFamily', 'artStyle', 'lookPick'], artstyle: ['artStyle', 'artFamily', 'lookPick'], colours: ['palette'], refs: ['refs'], keepnever: ['keepNever'], look: ['look'], styleguide: ['styleGuide'], camera: ['camera'], controls: ['controls'], win: ['win'], shape: ['shape'], team: ['team'], logic: ['logicBy'], assets: ['assetsBy'], starter: ['starter'] };
function keepPick(state) {
  const mine = state.design && state.design.reviewKept;
  if (!mine) return;
  for (const f of PICKED_ON[state.screen] || []) if (state.design.confirmed[f]) mine.confirmed[f] = true;
  if (state.screen === 'experience') mine.experience = true;
  if (state.screen === 'brand' || state.screen === 'restriction') mine.brand = state.brandKey;
}

/** Every record field the game type's guesses fill: the shape, how it plays, the tone and how it looks. */
const FILLED_FIELDS = [...SHAPE_FIELDS, ...PLAY_FIELDS, 'tone', ...LOOK_FIELDS];

/**
 * Fill whatever the creator has not chosen with the best guesses, and keep what they chose only while it still suits
 * (a win condition or style a changed camera or game no longer allows gives way to the guess, and stops counting as picked).
 */
function fillDefaults(ctx) {
  const { lib, state } = ctx;
  if (!state.gameTypeKey) return;
  const d = state.design;
  const rec = applyDefaults(recordFromState(state), lib);
  for (const field of FILLED_FIELDS) {
    const value = rec[field] || null;
    if (d.confirmed[field] && value !== d[field] && !SHAPE_FIELDS.includes(field)) d.confirmed[field] = false;
    d[field] = value;
  }
  syncWinAnswer(ctx.data, state);
}

/**
 * After a How it looks page: the next page of "Go through each one", else the cards if the creator came from them, else
 * wherever the design goes next.
 */
function afterLookPage(ctx) {
  const { state } = ctx;
  const tour = state.lookTour;
  if (tour) {
    tour.i += 1;
    if (tour.i < tour.list.length) {
      navigate(ctx, { screen: tour.list[tour.i] });
      return;
    }
    state.lookTour = null;
    navigate(ctx, { screen: 'look' });
    return;
  }
  if (state.fromLook) navigate(ctx, { screen: 'look' });
  else goNext(ctx);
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
/**
 * "Who is building it" and "Time available" start as best guesses (design-record.js applyProfileDefaults) and
 * follow the game until the creator picks one on the sign-off page. Time needs the experience level, asked every
 * session before the sign-off page, so nothing is guessed before then.
 */
function guessProfile(ctx) {
  const { lib, state } = ctx;
  const d = state.design;
  /* The guide's review screen shows these as best guesses before the experience page is ever opened. */
  const early = Boolean(d && d.route && d.route.v2 && d.route.v2.auto);
  if (!state.gameTypeKey || !d || (!state.experienceChosen && !early)) return;
  const record = { gameTypeKey: state.gameTypeKey, playerCount: d.playerCount, experienceLevel: state.experienceLevel, team: d.team, timeAvailable: d.timeAvailable, logicBy: d.logicBy, assetsBy: d.assetsBy, brandKey: state.brandKey, confirmed: d.confirmed };
  applyProfileDefaults(record, lib);
  d.team = record.team;
  d.timeAvailable = record.timeAvailable;
  d.logicBy = record.logicBy || null;
  d.assetsBy = record.assetsBy || null;
}

/**
 * Set one How it plays value. A new camera keeps the controls if they still fit it; if not, the controls become the
 * game type's best guess (or the first that fits) and count as not chosen, so the Controls page asks again.
 */
function setPlay(ctx, field, value) {
  const d = ctx.state.design;
  d[field] = value;
  d.own = { ...(d.own || {}), [field]: true };
  if (field !== 'camera') return;
  /* One source of truth: the view answer on the plan follows the camera picked here (route/topics.js). */
  writeBackCamera(d.route, value);
  const guess = (typeDefaults(ctx.lib, ctx.state.gameTypeKey) || {}).controls;
  const fitted = fitControls(value, d.controls, guess, ctx.lib, ctx.state.gameTypeKey);
  if (fitted !== d.controls) {
    d.controls = fitted;
    /* Forge swapped the controls, so they are a guess again, not the creator's pick. */
    d.confirmed.controls = false;
  }
}

async function goNext(ctx, options = {}) {
  const { data, lib, state } = ctx;
  keepPick(state);
  /* A page opened from the review screen goes back to it. */
  if (state.screen !== 'route' && inReview(data, state)) {
    navigate(ctx, { screen: 'route', step: routeNextStep(data, state) }, options);
    return;
  }
  if (state.gameTypeKey) {
    fillDefaults(ctx);
    guessProfile(ctx);
  }
  let step = nextDesignStep(data, state, lib);
  if (step.screen === 'brand' && !state.devMode && offeredIds(lib, { dataset: data }).brands.size === 0) {
    state.brandKey = 'original';
    state.previewBrandKey = 'original';
    step = nextDesignStep(data, state, lib);
  }
  navigate(ctx, step.screen === 'question' ? { screen: 'question', qId: step.qId } : { screen: step.screen }, options);
}

/** A change after signing takes the signature off. Returns true when there was one to take off. */
function invalidateSignoff(ctx) {
  const d = ctx.state.design;
  if (!d || !d.signoff) return false;
  d.signoff = null;
  /* `warn`, not `info`: this one is asking the reader to act, so it takes the yellow border and keeps its
   * Dismiss until they do. The verb is "sign off" to match the button it is pointing at. */
  ctx.state.notice = { tone: 'warn', text: 'You changed the design after sign off. Please sign it off again.' };
  return true;
}

/** POST a small JSON body to one of Forge's own routes. Throws when the server cannot be reached or answers with no JSON. */
/** Hand a generated file to the browser as a download. */
function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/* A page that is being left or loaded again cuts off whatever it was waiting for. That is no failure of the AI: it was once saved as one, and the page
 * came back saying "No ideas came back" (2026-12-30). So nothing is said about it, and the page that comes next asks for itself. */
let leaving = false;
if (typeof window !== 'undefined' && window.addEventListener) { window.addEventListener('beforeunload', () => { leaving = true; setTimeout(() => { leaving = false; }, 3000); }); window.addEventListener('pagehide', () => { leaving = true; }); window.addEventListener('pageshow', () => { leaving = false; }); }
async function postJson(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch((e) => { if (leaving) return new Promise(() => {}); throw e; });
  const json = await res.json().catch(() => null);
  if (!json) throw new Error(`The server answered ${res.status}`);
  return json;
}

/**
 * One AI call for the business case's cards (all of them, or the parts asked for). The rules fill-in is already showing; the
 * answer replaces any card the creator has not typed or ticked themselves (a card's own Regenerate replaces it either way).
 */
async function runBusinessFill(ctx, parts, nonce) {
  const { state, lib } = ctx;
  state.bizAi = { status: 'working' };
  const design = state.design;
  renderScreen(ctx);
  let result = null;
  try {
    result = await postJson('/api/business-fill', { record: recordFromState(state), parts, nonce });
  } catch {
    result = null;
  }
  if (state.design !== design) return; /* another game was opened meanwhile */
  const b = state.design.business;
  if (!result || result.source !== 'ai' || !result.data || !b) {
    state.bizAi = { status: 'rules', note: (result && result.note) || 'The AI service could not be reached, so this is the rules-only version.' };
    renderScreen(ctx);
    return;
  }
  const r = result.data;
  const take = (card, apply) => { if (nonce || b.src[card] !== 'you') { apply(); b.src[card] = 'ai'; delete b.accepted[card]; } };
  if (r.similar) take('similar', () => { b.similar = r.similar; });
  if (r.audience) take('audience', () => { b.audience = r.audience; b.audienceWhy = r.audienceWhy || ''; });
  if (r.usp) take('usp', () => { b.usp = r.usp; });
  if (r.description || r.pitch) take('pitch', () => { if (r.description) b.description = r.description; if (r.pitch) b.pitch = r.pitch; });
  if (r.risks) take('risks', () => { b.risks = r.risks; });
  if (r.moneyNote) b.moneyNote = r.moneyNote;
  if (r.names) b.names = r.names;
  b.money = fixMoney(b.money, lib, state.design.outfit === 'custom-everyone');
  state.bizAi = { status: 'done', model: result.model, cached: Boolean(result.cached) };
  invalidateSignoff(ctx);
  renderScreen(ctx);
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

/**
 * The document's front page in the game's own terms (server/gdd-front.mjs, 2026-12-21, Edward: "Yes, add it"): once the document is
 * reached, one short AI call writes what the game is, the core loop and how it is won and lost from the creator's words, the game
 * they named and the answers. Kept in design.front with a stamp of what it was written from; asked again only when those change.
 * The page shows the setup's own text until it comes, and keeps it if the AI does not answer. <html data-gdd-front> says where it is.
 */
function frontStamp(state, data) {
  const r = recordFromState(state);
  /* A game of their own: written from all of these (doc-front.js). */
  const own = sheetFrom(r, data);
  if (own) return stampOf({ sheet: 2, ...own });
  const v2 = r.route && r.route.v2 ? { a: withoutUsual(r.route).v2.answers, p: r.route.v2.pack } : null;
  return stampOf({ desc: r.desc, ...(r.playsLike ? { like: r.playsLike } : {}), ...(r.worldText ? { world: r.worldText } : {}), ...(r.playText ? { play: r.playText } : {}), namedGame: r.namedGame, gameTypeKey: r.gameTypeKey, players: r.players, playerCount: r.playerCount, session: r.session, camera: r.camera, win: r.win, tone: r.tone, setting: r.setting, v2 });
}

const DOC_SCREENS = ['signoff', 'document'];
/** Where the writing is, for tests and for the note on the page: working | checking | done | failed | none. */
function frontMark(ctx, v) {
  ctx.state.docWriting = v;
  if (typeof document !== 'undefined') document.documentElement.dataset.gddFront = v;
}
/** Redraw the document, unless a paragraph is being rewritten by hand: it is drawn again when that is kept. */
function redrawDocument(ctx) {
  if (!DOC_SCREENS.includes(ctx.state.screen) || ctx.state.editingSection) return;
  /* Between pressing a button and letting go of it nothing may move: the press would land on a button that is not there any more. */
  if (pressing) { afterPress = () => redrawDocument(ctx); return; }
  /* Somebody writing in "Ask for changes" keeps the box, the words and the place in them (2026-12-30: a request typed while the document was
     being checked went into a box that had just been replaced, and was gone). */
  const at = document.activeElement;
  const chat = at && at.classList && at.classList.contains('gdd-chat-input') ? [at.selectionStart, at.selectionEnd] : null;
  const y = window.scrollY;
  renderScreen(ctx);
  if (!chat) return;
  const box = document.querySelector('.gdd-chat-input');
  if (box) { box.focus({ preventScroll: true }); box.setSelectionRange(...chat); }
  window.scrollTo(0, y);
}
let pressing = false, afterPress = null;
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('pointerdown', () => { pressing = true; }, true);
  for (const e of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(e, () => { pressing = false; if (afterPress) setTimeout(() => { const go = afterPress; afterPress = null; if (go) go(); }, 60); }, true);
}

function ensureFront(ctx) {
  const { data, state } = ctx;
  /* Naming it takes a moment, so the writing starts there: nothing before that page changes any more, and the name is put in afterwards. */
  const naming = state.screen === 'design' && state.gameTypeKey && ['name', 'logo'].includes(walkStepOf(data, state));
  if (!state.gameTypeKey || !(naming || DOC_SCREENS.includes(state.screen))) return;
  /* A last question answered after that would have it written twice. */
  if (naming && !lastSettled(state)) return;
  if (naming && (!sheetFrom(recordFromState(state), data) || ctx.frontOver)) return;
  const stamp = frontStamp(state, data);
  const have = state.design.front;
  if (have && have.stamp === stamp && have.data) {
    if (ctx.frontPending !== stamp) frontMark(ctx, 'done');
    if (have.data.sheet && !have.checked && ctx.frontPending !== stamp) ctx.frontJob = checkFinished(ctx, stamp);
    return;
  }
  if (ctx.frontPending === stamp) { frontMark(ctx, 'working'); return; }
  if (ctx.frontOver === stamp) { frontMark(ctx, ctx.frontWhy || 'failed'); return; }
  ctx.frontJob = writeFront(ctx, stamp);
}

const pauseFor = (ms) => new Promise((done) => { setTimeout(done, ms); });
/** Ask for the document's own text; a call that fails (too many this minute, a slow model) is made again twice before the page says so. */
async function writeFront(ctx, stamp) {
  const { data, state } = ctx;
  const design = state.design;
  const mine = () => ctx.frontPending === stamp && state.design === design;
  ctx.frontPending = stamp;
  ctx.frontOver = null;
  frontMark(ctx, 'working');
  const record = recordFromState(state);
  const ask = sheetAsk(record, data);
  let body = ask;
  if (!body) {
    let answersText = '';
    try { answersText = String(routeSummary(record.route, data).text || '').slice(0, 3500); } catch { answersText = ''; }
    body = { record, desc: record.desc, playsLike: record.playsLike, namedGame: record.namedGame, answersText };
  }
  let result = null;
  for (const wait of [0, 5000, 20000]) {
    if (wait) await pauseFor(wait);
    if (!mine()) return;
    result = await postJson('/api/gdd-front', body).catch(() => null);
    if (!mine()) return;
    if (result && (result.data || (result.ok && !ask))) break;
    /* No AI on this copy of Forge: asking again changes nothing. */
    if (result && result.ok && result.source === 'rules') break;
  }
  const text = result && result.source === 'ai' && result.data ? result.data : null;
  if (!text) {
    ctx.frontPending = null;
    ctx.frontOver = stamp;
    ctx.frontWhy = ask && !(result && result.ok) ? 'failed' : 'none';
    frontMark(ctx, ctx.frontWhy);
    redrawDocument(ctx);
    return;
  }
  /* What they asked for on the document is in the new text already; the name may have come since it was asked for. */
  design.front = { stamp, data: record.name && record.name !== state.gameName ? renamed(text, record.name, state.gameName) : text, model: result.model || '' };
  invalidateSignoff(ctx);
  if (ask) await checkFinished(ctx, stamp);
  else { ctx.frontPending = null; frontMark(ctx, 'done'); redrawDocument(ctx); }
}

/** The finished document read once more against what they said (gdd-check.js): the lines that go against it are put right or taken out. */
async function checkFinished(ctx, stamp) {
  const { data, state } = ctx;
  const design = state.design;
  ctx.frontPending = stamp;
  frontMark(ctx, 'checking');
  redrawDocument(ctx);
  const front = design.front;
  try {
    const [{ docOf }, { linesToCheck }] = await Promise.all([import('./screens/document.js'), import('../gdd-check.js')]);
    const record = recordFromState(state);
    const answers = record.ideaHow || [], sections = docOf(ctx).sections;
    const result = await postJson('/api/gdd-check', { ...sheetAsk(record, data), lines: linesToCheck(sections, record, 130, front.data), ...(answers.length ? { special: printedIdeas(sections, answers.length) } : {}) }).catch(() => null);
    /* An answer about the special idea that was not a rule in the document yet. */
    if (design.front === front && result && Array.isArray(result.special)) front.data.special = result.special;
    if (design.front === front && result && Array.isArray(result.wrong)) {
      front.data.fixes = [...(front.data.fixes || []), ...result.wrong.map(({ line, fix }) => ({ line, fix }))];
      /* Something they typed that was in no line at all is a rule now. */
      const have = new Set((front.data.rules || []).map((r) => r.title.toLowerCase()));
      if (front.data.sheet && Array.isArray(result.missing)) front.data.rules = [...(front.data.rules || []), ...result.missing.filter((m) => m && m.title && m.line && !have.has(m.title.toLowerCase())).map((m) => ({ title: m.title, line: m.line, from: 'said' }))];
    }
  } catch { /* the rules in gdd-check.js have read it all the same */ }
  if (design.front === front) front.checked = true;
  if (ctx.frontPending !== stamp || state.design !== design) return;
  ctx.frontPending = null;
  frontMark(ctx, 'done');
  redrawDocument(ctx);
}

function renderScreen(ctx) {
  const { data, state } = ctx;
  /* A message about something on one page ("write a few words first") goes when that page does. */
  if (state.notice && state.notice.on && state.notice.on !== state.screen) state.notice = null;
  ensureFront(ctx);
  if (archOf(data) && (state.screen === 'design' || (state.screen === 'route' && routeStepOf(data, state) === 'review'))) {
    reopenReview(state);
    state.routeEdit = false;
    if (settleReview(ctx)) {
      const v = v2Of(state.design.route);
      v.review = { ...(v.review || {}), seen: true, done: false };
    }
  }
  /* A page of the design walk past a choice not made yet opens on that choice, and the address says so. */
  if (state.screen === 'design') {
    const step = walkStepOf(data, state);
    if (state.walkStep !== step) {
      state.walkStep = step;
      window.history.replaceState(null, '', toHash({ screen: 'design', step }));
    }
  }
  const renderer = SCREENS[state.screen] || SCREENS.home;
  /* The business case page is not a stop any more, so the document makes its own rough one from the answers (guesses, marked as such). */
  if (state.screen === 'signoff' && ctx.lib && ctx.lib.business && state.gameTypeKey && !state.design.business) {
    state.design.business = rulesFill(recordFromState(state), data, ctx.lib, state.design.business);
  }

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

  /* Last, and on every render: the screen has no notice slot of its own, so the session's message is drawn at
   * the foot of the window here. Anything that sets `state.notice` and renders gets it, including the timer
   * that takes a receipt away. */
  renderFootNotice(ctx);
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

/** A sheet of sketches cut into its figures: each centred on a white square, as a small JPEG that is kept with the game. */
async function cutSheet(src, boxes) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const size = 360;
  return (boxes || []).map((b) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
    const g = canvas.getContext('2d');
    g.fillStyle = 'white';
    g.fillRect(0, 0, size, size);
    const k = Math.min((size - 16) / b.w, (size - 16) / b.h);
    g.drawImage(img, b.x, b.y, b.w, b.h, (size - b.w * k) / 2, (size - b.h * k) / 2, b.w * k, b.h * k);
    /* The tip of a neighbour's sword, painted out (server/sketch-grid.mjs). */
    for (const [x, y, w, h] of b.hide || []) g.fillRect((size - b.w * k) / 2 + x * k - 0.5, (size - b.h * k) / 2 + y * k - 0.5, w * k + 1, h * k + 1);
    /* The paper is white all over, or each drawing sits on a square a shade darker than its card. */
    const all = g.getImageData(0, 0, size, size), p = all.data;
    for (let i = 0; i < p.length; i += 4) if (Math.min(p[i], p[i + 1], p[i + 2]) > 243) p[i] = p[i + 1] = p[i + 2] = 255;
    g.putImageData(all, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.84);
  });
}

/** One picture made small enough to keep with the game, as a JPEG. */
async function cutPicture(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const width = Math.min(1280, img.naturalWidth);
  const canvas = Object.assign(document.createElement('canvas'), { width, height: Math.round((width * img.naturalHeight) / img.naturalWidth) });
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.84);
}

/** The document's own pictures (the looks picked) as JPEGs for the PDF: { [key]: { width, height, data } }. */
async function pictureJpegs(doc) {
  const out = {};
  const items = doc.sections.flatMap((s) => s.blocks).filter((b) => b.type === 'pictures').flatMap((b) => b.items);
  await Promise.all(items.filter((x) => x.src).map(async (x) => {
    try {
      const img = new Image();
      img.src = x.turn ? await turned(x.src) : x.src;
      await img.decode();
      /* `shape`: cut from the middle to this many wide for one high (the cover). */
      const w = Math.min(img.naturalWidth, Math.round(img.naturalHeight * (x.shape || Infinity))), left = (img.naturalWidth - w) / 2;
      const canvas = Object.assign(document.createElement('canvas'), { width: w, height: img.naturalHeight });
      const g = canvas.getContext('2d');
      g.fillStyle = x.key === 'Logo' && x.ground ? groundOf(img) : x.ground || '#ffffff';
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(img, -left, 0);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      if (blob) out[x.key] = { width: canvas.width, height: canvas.height, data: new Uint8Array(await blob.arrayBuffer()) };
    } catch { /* the PDF says which picture is missing by its name */ }
  }));
  return out;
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
