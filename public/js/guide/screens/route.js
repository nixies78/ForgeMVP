/**
 * Screen - the gameplay question route (ported from ForgeRouteLab, 2026-12-07).
 *
 * One screen with a step in the address (#/route/<step>): what players mostly do, how many take part, what age it is
 * for, which setup fits closest, what else is in the game, how it is structured, how players progress, how they play
 * together, how a big match plays out, how long a session is, and the rules. The logic (which setups fit a player
 * count, the tick-list, locked progress choices, the age limits on scariness) is route/engine.js, taken as it was in
 * the lab; this file only draws it in the guide's own cards and buttons.
 *
 * Every choice is a picture card. A single choice moves on by itself (as the guide's questions do); a list (what else is
 * in the game, how players progress) and the pages with two questions on them wait for Continue. Nothing here asks
 * "not sure": where the logic needs a number it picks the most sensible one itself.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle, paragraph, sectionHeading } from '../render/ui.js';
import { RouteEngine as E, RouteData as D, connectRoute } from '../../route/apply.js';
import { routeSteps, routeStepOf } from '../state.js';
import { answerIcon, gameTypeIcon, routeIcon } from '../choice-icon.js';
import { RATINGS, CATEGORIES, RATING_GUESS, ratingOf } from '../../age-rating.js';
import { MAX_WORDS, cleanWords } from '../described.js';

/** The route's answers, created on first use. */
function ensure(state) {
  if (!state.design.route || typeof state.design.route !== 'object') state.design.route = E.newState();
  else state.design.route = Object.assign(E.newState(), state.design.route);
  return state.design.route;
}

export function renderRoute(ctx) {
  const { data, state, actions } = ctx;
  connectRoute(data);
  const a = ensure(state);
  E.normalize(a);
  const step = routeStepOf(data, state);
  const steps = routeSteps(data, state);
  const draw = STEPS[step] || STEPS.verb;
  const body = draw({ a, actions, data, state });
  const at = steps.indexOf(step);
  const last = at === steps.length - 1;
  const complete = E.stepComplete(a, step);
  const missing = complete ? [] : E.missing(a, step);
  const needsButton = step === 'describe' ? false : !AUTO_ADVANCE.has(step) || complete;

  return frag(
    eyebrow(`Part 1 · How it plays · Question ${at + 1}`),
    pageTitle(body.title, { className: 'is-oneline' }),
    body.help ? lead(body.help) : null,
    ...body.nodes,
    buttonRow(
      [
        h('div', { class: 'g-btnrow-inner' }, button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })),
        h(
          'div',
          { class: 'g-btnrow-inner' },
          !complete
            ? h('span', { class: 'g-meta-line' }, missing.length === 1 ? `Still to answer: ${missing[0]}` : missing.length ? `${missing.length} questions still to answer on this page` : step === 'progress' ? 'Pick at least one' : '')
            : null,
          needsButton
            ? button({ label: last ? 'Continue' : 'Next', variant: 'primary', iconName: 'arrow', disabled: !complete, onClick: () => actions.routeNext() })
            : null
        )
      ],
      { between: true }
    ),
    pathLine(a, actions)
  );
}

/** Steps whose single choice moves on by itself; the others have a list, two questions, or a pick that can be left alone. */
const AUTO_ADVANCE = new Set(['verb', 'describe', 'players', 'type', 'structure', 'phases']);

/** What has been picked so far, each part a link back to its page. */
function pathLine(a, actions) {
  const crumbs = E.pathCrumbs(a);
  if (!crumbs.length) return null;
  const done = crumbs.filter((c) => E.stepComplete(a, c.step));
  if (!done.length) return null;
  return h(
    'p',
    { class: 'g-meta-line g-small g-route-path' },
    'Your path: ',
    ...done.flatMap((c, i) => [i ? ' › ' : null, h('button', { type: 'button', class: 'g-link-button', on: { click: () => actions.routeGo(c.step) } }, c.label)])
  );
}

/* ----------------------------------- option cards ----------------------------------- */

/**
 * A group of cards. `options`: { value, label, note, like, tags, icon, checked, locked, off, onPick }. Radios for one choice
 * (a click moves on when `advance`), checkboxes for a list. `onPick(checked)` does the work.
 */
function cards({ name, options, multi = false, dense = false, advance = false }) {
  let answeredHere = false;
  return h(
    'fieldset',
    { class: `g-options g-route-options${dense ? ' g-options-dense' : ''}${options.length === 2 ? ' g-options-2' : ''}` },
    h('legend', { class: 'g-sr-only' }, name),
    ...options.map((o, i) => {
      const id = `rt-${name.replace(/\W+/g, '-')}-${i}`;
      const input = h('input', {
        type: multi ? 'checkbox' : 'radio',
        id,
        name: `rt-${name}`,
        value: o.value,
        ...(o.checked ? { checked: true } : {}),
        ...(o.locked || o.off ? { disabled: true } : {}),
        on: multi
          ? { change: (event) => o.onPick(event.target.checked) }
          : {
              click: (event) => {
                if (answeredHere) return;
                const how = advance && event.detail > 0;
                if (how) answeredHere = true;
                o.onPick(true, how);
              }
            }
      });
      return frag(
        input,
        h(
          'label',
          { class: `g-option${o.locked ? ' is-locked' : ''}${o.off ? ' is-off' : ''}`, for: id },
          o.icon || null,
          h(
            'span',
            { class: 'g-option-row' },
            h('span', { class: 'g-option-label' }, o.label),
            ...(o.tags || []).map((t) => h('span', { class: 'g-option-marker' }, t)),
            h('span', { class: 'g-option-tick', 'aria-hidden': 'true' }, '✓')
          ),
          o.note || o.like
            ? h('span', { class: 'g-option-note' }, o.note || '', o.note && o.like ? ' ' : '', o.like ? h('span', { class: 'g-option-like' }, `Like: ${o.like}`) : null)
            : null
        )
      );
    })
  );
}

const note = (text) => (text ? h('p', { class: 'g-meta-line' }, text) : null);
const link = (label, onClick) => h('button', { type: 'button', class: 'g-link-button', on: { click: onClick } }, label);

/* ----------------------------------- the steps ----------------------------------- */

const STEPS = {
  verb({ a, actions }) {
    return {
      title: 'What will players mostly be doing in your game?',
      help: 'Pick the one that fits best. You can mix in the rest in a moment.',
      nodes: [
        cards({
          name: 'What players do',
          advance: true,
          options: D.VERBS.map((v) => ({
            value: v.id,
            label: v.label,
            note: v.line,
            like: v.like,
            icon: routeIcon('v', v.id),
            checked: a.verb === v.id,
            onPick: (_c, go) =>
              actions.routeChange(
                (r) => {
                  if (r.verb !== v.id) {
                    r.verb = v.id;
                    r.type = null;
                    r.q = {};
                    r.showAll = false;
                  }
                },
                { advance: go }
              )
          }))
        })
      ]
    };
  },

  /* Describe your game (2026-12-11, Edward): a text box, optional. One small AI call tidies the words (the page shows the result,
   * editable); with no AI the words stay as typed. Using them saves them as the game's description and asks the AI once for a
   * best guess at later questions (never over anything chosen). Skipping is one click and costs nothing. */
  describe({ a, actions }) {
    const box = h('textarea', { id: 'describe-text', class: 'g-textarea g-describe-box', rows: '6', maxlength: String(MAX_WORDS), placeholder: 'For example: you run a tiny pizza shop with friends, the oven keeps breaking, and customers get angrier every minute.', 'aria-describedby': 'describe-hint' });
    box.value = a.desc || '';
    const status = h('p', { class: 'g-meta-line', role: 'status', 'aria-live': 'polite' });
    const out = h('div', { class: 'g-describe-out' });
    const tidyBtn = button({ label: 'Tidy it up', variant: 'primary', iconName: 'arrow', onClick: () => tidy() });
    const skipBtn = button({ label: 'Skip this question', variant: 'quiet', onClick: () => actions.describeUse('', { skip: true }) });
    const bar = h('div', { class: 'g-btnrow-inner' }, tidyBtn, skipBtn);
    const setBusy = (on, text) => {
      for (const el of [tidyBtn, skipBtn, box]) el.disabled = on;
      status.textContent = text || '';
    };
    const sync = () => { tidyBtn.disabled = !cleanWords(box.value); };
    box.addEventListener('input', sync);
    sync();
    async function tidy() {
      const words = cleanWords(box.value);
      if (!words) return;
      setBusy(true, 'Tidying your words...');
      const result = await actions.describeTidy(words);
      setBusy(false, '');
      sync();
      showResult(result.text || words, result.tidied, result.reason);
    }
    function showResult(text, tidied, reason) {
      const edit = h('textarea', { id: 'describe-result', class: 'g-textarea g-describe-box', rows: '5', maxlength: String(MAX_WORDS), 'aria-label': 'Your description, tidied' });
      edit.value = text;
      const use = button({ label: 'Use this', variant: 'primary', iconName: 'arrow', onClick: async () => {
        use.disabled = true;
        status.textContent = 'Reading your description to help with the next questions...';
        await actions.describeUse(edit.value);
      } });
      const again = button({ label: 'Edit my own words', variant: 'secondary', onClick: () => { out.replaceChildren(); bar.hidden = false; box.focus(); } });
      bar.hidden = true;
      out.replaceChildren(
        h('p', { class: 'g-meta-line', role: tidied ? null : 'alert' }, tidied
          ? 'Here it is, tidied. Change anything you like.'
          : reason === 'off'
            ? 'Tidying is not switched on here, so nothing was changed. Here are your words as you wrote them: fix anything you like, or use them as they are.'
            : 'Tidying did not work this time, so nothing was changed. Here are your words as you wrote them: fix anything you like, use them as they are, or try again.'),
        edit,
        h('div', { class: 'g-btnrow-inner' }, use, again)
      );
      edit.focus();
    }
    return {
      title: 'Describe your game',
      help: 'A few lines is plenty: what you do, where, and what makes it fun. It helps with the questions that follow, and nothing you pick later is changed by it.',
      nodes: [
        h('label', { class: 'g-sr-only', for: 'describe-text' }, 'Describe your game'),
        box,
        h('p', { id: 'describe-hint', class: 'g-meta-line' }, 'Optional. You can skip it and answer the questions instead.'),
        bar,
        out,
        status
      ]
    };
  },

  players({ a, actions }) {
    const v = E.verbObj(a);
    return {
      title: 'How many players take part at once?',
      help: `This trims the setups, tick-list and questions that follow. You picked: ${v.label}.${a.bandGuess ? ' The one ticked is a guess from your description: change it if it is wrong.' : ''}`,
      nodes: [
        cards({
          name: 'How many players',
          advance: true,
          options: D.BANDS.filter((b) => !b.hidden || D.FEATURES.notSure).map((b) => {
            const n = b.id === 'any' ? null : E.countFor(a.verb, b.id);
            return {
              value: b.id,
              label: b.label,
              note: `${b.sub} ${n === null ? '' : `${n} ${n === 1 ? 'setup fits' : 'setups fit'} for this activity${n < 3 ? ' (few)' : ''}.`}`.trim(),
              icon: routeIcon('b', b.id),
              checked: a.band === b.id,
              onPick: (_c, go) =>
                actions.routeChange(
                  (r) => {
                    r.bandGuess = false;
                    if (r.band !== b.id) {
                      r.band = b.id;
                      r.showAll = false;
                      r.phases = null;
                    }
                  },
                  { advance: go }
                )
            };
          })
        })
      ]
    };
  },

  /* The age rating (2026-12-10, age-rating.js): a slider from PEGI 3 to PEGI 18. Dragging it changes the rating box, what each
   * kind of content may include, and the share of players too young for it; letting go saves it. Starts on PEGI 12. */
  age({ a, actions }) {
    if (!a.age) a.age = RATING_GUESS;
    const start = Math.max(0, RATINGS.findIndex((r) => r.id === a.age));
    const box = h('div', { class: 'g-rating-box' });
    const tag = h('div', { class: 'g-rating-tag' });
    const esrb = h('p', { class: 'g-rating-esrb' });
    const line = h('p', { class: 'g-rating-line' });
    const lostText = h('p', { class: 'g-rating-lost-text' });
    const lostBar = h('span', { class: 'g-rating-lost-fill' });
    const cells = Object.fromEntries(CATEGORIES.map(([k]) => [k, h('td')]));
    const save = (i) => { const id = RATINGS[i].id; if (id !== a.age) actions.routeChange((r) => (r.age = id)); };
    const slider = h('input', {
      type: 'range', id: 'g-rating-slider', class: 'g-rating-slider', min: '0', max: String(RATINGS.length - 1), step: '1', value: String(start),
      'aria-label': 'Age rating',
      on: { input: (e) => show(Number(e.target.value)), change: (e) => save(Number(e.target.value)) }
    });
    function show(i) {
      const r = RATINGS[i];
      box.className = `g-rating-box is-${r.colour}`;
      box.replaceChildren(h('span', { class: 'g-rating-age' }, String(r.age)), h('span', { class: 'g-rating-board' }, 'Age rating'));
      tag.className = `g-rating-tag${r.esrbShort.length > 2 ? ' is-long' : ''}`;
      tag.replaceChildren(h('span', { class: 'g-rating-tag-letter' }, r.esrbShort), h('span', { class: 'g-rating-tag-board' }, 'ESRB'));
      esrb.textContent = `About ESRB ${r.esrb}`;
      line.textContent = r.line;
      lostText.textContent = r.lost ? `About ${r.lost}% of players are too young for it (best guess).` : 'Nobody is too young for it.';
      lostBar.style.width = `${r.lost}%`;
      for (const [k] of CATEGORIES) cells[k].textContent = r.rules[k];
      slider.setAttribute('aria-valuetext', `${r.pegi}, about ESRB ${r.esrb}`);
      ticks.forEach((t, n) => t.classList.toggle('is-on', n === i));
    }
    const ticks = RATINGS.map((r, i) =>
      h('button', { type: 'button', tabindex: '-1', class: 'g-rating-tick', on: { click: () => { slider.value = String(i); show(i); save(i); } } }, String(r.age)));
    show(start);
    return {
      title: 'What age rating is it aiming for?',
      help: 'Drag to the rating you want. It sets how far later pages can go with scares, fighting and flashing lights, and how many players are old enough to play.',
      nodes: [
        h('div', { class: 'g-rating' },
          h('div', { class: 'g-rating-top' },
            h('div', { class: 'g-rating-badges', 'aria-hidden': 'true' }, box, tag),
            h('div', { class: 'g-rating-text' }, esrb, line,
              h('div', { class: 'g-rating-lost' }, h('span', { class: 'g-rating-lost-track', 'aria-hidden': 'true' }, lostBar), lostText))),
          h('div', { class: 'g-rating-scale' }, slider, h('div', { class: 'g-rating-ticks', 'aria-hidden': 'true' }, ...ticks)),
          h('table', { class: 'g-rating-rules' },
            h('caption', { class: 'g-sr-only' }, 'What the rating allows'),
            h('tbody', {}, ...CATEGORIES.map(([k, label]) => h('tr', {}, h('th', { scope: 'row' }, label), cells[k])))),
          h('p', { class: 'g-meta-line' }, 'PEGI and ESRB pairs are close, not exact. This is a target: the real rating comes from the rating questionnaire when the game is published. The share of players is a best guess, not a measurement.')
        )
      ]
    };
  },

  type({ a, actions }) {
    const v = E.verbObj(a);
    const b = E.bandObj(a);
    const ageText = (ratingOf(a.age) || {}).pegi || 'any age rating';
    const fit = E.fitting(a).length;
    const total = D.TYPES[a.verb].filter((t) => !t.basics).length;
    const filtered = !a.showAll && a.band !== 'any';
    const bar = [];
    if (a.band === 'any') bar.push(`${total} setups (all of them).`);
    else if (filtered) {
      bar.push(`${fit} ${fit === 1 ? 'setup fits' : 'setups fit'} (${b.short.toLowerCase()}, out of ${total} for this activity). `);
      if (fit === 0) bar.push('Nothing fits this combination, so everything for this activity is shown below. ');
      else if (fit < 3) bar.push('Only a few fit this combination. ');
      if (fit > 0 && fit < 3) bar.push(link('Show everything instead', () => actions.routeChange((r) => (r.showAll = true))));
    } else bar.push(`${total} setups shown, including ones that do not fit ${b.short.toLowerCase()}. `, link('Only show the ones that fit', () => actions.routeChange((r) => (r.showAll = false))));
    const list = E.typeOptions(a).filter((t) => !t.basics);
    const noneFit = fit === 0;
    const nodes = [h('p', { class: 'g-meta-line' }, ...bar)];
    let group = null;
    let bucket = [];
    const flush = () => {
      if (!bucket.length) return;
      if (group) nodes.push(h('h2', { class: 'g-section is-small' }, group));
      nodes.push(cards({ name: `Setups${group ? ` ${group}` : ''}`, dense: true, advance: true, options: bucket }));
      bucket = [];
    };
    for (const t of list) {
      if ((t.g || '') !== (group || '')) {
        flush();
        group = t.g || '';
      }
      const fits = noneFit || E.typeBandOk(t, a.band);
      bucket.push({
        value: t.id,
        label: t.label,
        note: t.setup,
        like: t.like,
        tags: [...(t.n ? ['New'] : []), ...(fits ? [] : ['Does not fit'])],
        icon: gameTypeIcon(t.maps[0]),
        checked: a.type === t.id,
        onPick: (_c, go) => actions.routeChange((r) => E.selectType(r, r.verb, t.id), { advance: go })
      });
    }
    flush();
    return {
      title: 'Which fits closest?',
      help: `You picked: ${v.label}, ${b.short.toLowerCase()}, ${ageText}. Pick the nearest setup.`,
      nodes
    };
  },

  also({ a, actions }) {
    const t = E.typeObj(a);
    const nodes = [];
    if (E.isAuto(a)) {
      nodes.push(
        h(
          'p',
          { class: 'g-meta-line' },
          `${t.label} picked for you (only one setup fits ${E.bandObj(a).short.toLowerCase()} for this activity). `,
          link('Change', () => actions.routeChange((r) => (r.showAll = true), { go: 'type' }))
        )
      );
    }
    nodes.push(
      cards({
        name: 'What else is in your game',
        multi: true,
        dense: true,
        options: E.tickList(a).map((tk) => {
          const sug = (t.pre || []).includes(tk.id);
          return {
            value: tk.id,
            label: tk.label,
            tags: sug ? ['Suggested'] : [],
            icon: routeIcon('k', tk.id),
            checked: !!a.also[tk.id],
            onPick: (on) =>
              actions.routeChange((r) => {
                if (on) r.also[tk.id] = true;
                else delete r.also[tk.id];
              })
          };
        })
      })
    );
    return {
      title: 'What else is in your game?',
      help: `Tick anything that is part of it, or nothing.${(t.pre || []).length ? ` Some are already ticked because they usually come with "${t.label}"; change them if they are wrong.` : ''}`,
      nodes
    };
  },

  structure({ a, actions }) {
    const t = E.typeObj(a);
    return {
      title: 'How is it structured?',
      help: 'Pick the one that is closest.',
      nodes: [
        cards({
          name: 'How it is structured',
          advance: true,
          options: E.structureOptions(a).map((s) => ({
            value: s.id,
            label: s.label,
            note: `${s.line[0].toUpperCase()}${s.line.slice(1)}.`,
            tags: t.st === s.id ? ['Suggested'] : [],
            icon: routeIcon('s', s.id),
            checked: a.structure === s.id,
            onPick: (_c, go) => actions.routeChange((r) => (r.structure = s.id), { advance: go })
          }))
        })
      ]
    };
  },

  progress({ a, actions }) {
    const derived = E.derivedProgress(a);
    const blockNone = Object.keys(derived).length > 0;
    return {
      title: 'How do players progress?',
      help: 'Pick all that apply. Anything you ticked on "What else is in your game?" is already here.',
      nodes: [
        cards({
          name: 'How players progress',
          multi: true,
          dense: true,
          options: E.progressOptions(a).map((p) => {
            const isDerived = !!derived[p.id];
            const off = p.id === 'none' && blockNone;
            return {
              value: p.id,
              label: p.label,
              like: p.like,
              note: isDerived ? 'Already on, because of what you ticked earlier. Go back to change it.' : off ? 'Not possible while other progress is on.' : '',
              icon: routeIcon('p', p.id),
              checked: isDerived || !!a.progress[p.id],
              locked: isDerived,
              off,
              onPick: (on) =>
                actions.routeChange((r) => {
                  if (on) {
                    if (p.id === 'none') r.progress = { none: true };
                    else {
                      delete r.progress.none;
                      r.progress[p.id] = true;
                    }
                  } else delete r.progress[p.id];
                })
            };
          })
        })
      ]
    };
  },

  who({ a, actions }) {
    const eb = E.effBand(a);
    const t = E.typeObj(a);
    const modes = E.allowedModes(a);
    const nodes = [];
    if (modes.length > 1) {
      nodes.push(sectionHeading('Who plays with or against whom?', { small: true }));
      nodes.push(
        cards({
          name: 'Playing together',
          options: modes.map((id) => {
            const m = D.MODES.find((x) => x.id === id);
            return {
              value: id,
              label: m.label,
              tags: t.mode === id ? ['Suggested'] : [],
              icon: routeIcon('m', id),
              checked: a.mode === id,
              onPick: () => actions.routeChange((r) => (r.mode = id))
            };
          })
        })
      );
    } else if (modes.length === 1) {
      nodes.push(note(`${D.MODES.find((x) => x.id === modes[0]).label}: the only way this setup is played.`));
    }
    const select = (label, value, opts, on) =>
      h(
        'label',
        { class: 'g-route-select' },
        h('span', { class: 'g-route-select-label' }, label),
        h('select', { on: { change: (event) => on(event.target.value) } }, ...opts.map(([v, l]) => h('option', { value: v, ...(v === value ? { selected: true } : {}) }, l)))
      );
    if (a.mode === 'teams') {
      const tc = E.teamChoices(a);
      if (eb === 'big') {
        nodes.push(select('Squad size', a.teamSize, tc.squads.map((x) => [x, x === '1' ? 'Solos' : x === '2' ? 'Duos' : x === '3' ? 'Trios' : 'Squads of 4']), (v) => actions.routeChange((r) => (r.teamSize = v))));
      } else {
        nodes.push(
          h(
            'div',
            { class: 'g-route-selects' },
            select('How many teams?', a.numTeams, tc.nums.map((x) => [x, `${x} teams`]), (v) => actions.routeChange((r) => (r.numTeams = v))),
            select('Players per team', a.teamSize, tc.sFor(+a.numTeams).map((x) => [x, x]), (v) => actions.routeChange((r) => (r.teamSize = v)))
          ),
          note(`That makes ${E.teamsText(a)}, ${a.numTeams * a.teamSize} players. Only shapes that fit the player count are listed.`)
        );
      }
    } else if (a.mode !== 'solo' && eb === 'any') {
      nodes.push(select('How many players in a game?', a.size, D.SIZES.map((s) => [s[0], s[1]]), (v) => actions.routeChange((r) => (r.size = v))));
    }
    return { title: 'How do players play together?', help: `Who is on whose side. Only the ways that fit ${E.bandObj(a).short.toLowerCase()} and this setup are offered.`, nodes };
  },

  phases({ a, actions }) {
    return {
      title: 'How does a big match play out?',
      help: 'With 17 or more players the match needs a shape. Pick the closest.',
      nodes: [
        cards({
          name: 'Big match flow',
          advance: true,
          options: D.PHASES.map(([id, label]) => ({
            value: id,
            label,
            icon: routeIcon('h', id),
            checked: a.phases === id,
            onPick: (_c, go) => actions.routeChange((r) => (r.phases = id), { advance: go })
          }))
        })
      ]
    };
  },

  session({ a, actions }) {
    const nodes = [];
    if (!E.whoNeeded(a)) nodes.push(note(E.whoNote(a)));
    if (E.sessionNeeded(a)) {
      nodes.push(
        cards({
          name: 'Session length',
          options: D.VISITS.map(([id, label]) => ({ value: id, label, icon: routeIcon('d', id), checked: a.visit === id, onPick: () => actions.routeChange((r) => (r.visit = id)) }))
        })
      );
    }
    if (E.usesRoundLen(a)) {
      if (E.sessionNeeded(a)) nodes.push(sectionHeading(a.structure === 'matches' ? 'How long is one match?' : 'How long is one mission?', { small: true }));
      nodes.push(
        cards({
          name: 'Match length',
          options: E.roundLenOptions(a).map(([id, label]) => ({ value: id, label, icon: routeIcon('r', id), checked: a.roundLen === id, onPick: () => actions.routeChange((r) => (r.roundLen = id)) }))
        }),
        note('Only lengths that fit inside a visit are shown.')
      );
    }
    return E.sessionNeeded(a)
      ? { title: 'How long is a play session?', help: 'How long a player usually stays in one visit.', nodes }
      : { title: a.structure === 'matches' ? 'How long is one match?' : 'How long is one mission?', help: 'The play session length is already fixed by this setup.', nodes };
  },

  rules({ a, actions, state }) {
    const nodes = [];
    for (const q of E.questions(a)) {
      /* An answer already settled by earlier choices needs no choice, so it is not shown (it still goes in the document). */
      if (q.auto !== undefined) continue;
      const block = [sectionHeading(q.prompt, { small: true })];
      if (q.note) block.push(note(q.note));
      if (q.auto !== undefined) {
        const o = q.options.find((x) => x.value === q.auto);
        block.push(h('p', { class: 'g-route-auto' }, `Already answered: ${o ? o.label : q.auto} (${q.autoWhy})`));
      } else if (q.text) {
        const input = q.multiline ? h('textarea', { rows: 4, class: 'g-route-text', placeholder: 'One per line' }) : h('input', { type: 'text', class: 'g-route-text' });
        input.value = a.q[q.id] || '';
        input.addEventListener('input', () => actions.routeQuiet((r) => (r.q[q.id] = input.value)));
        block.push(input);
      } else {
        const cur = q.multi ? a.q[q.id] || [] : [a.q[q.id]];
        block.push(
          cards({
            name: q.prompt,
            multi: Boolean(q.multi),
            dense: true,
            options: q.options.map((o) => ({
              value: o.value,
              label: o.label,
              like: o.like,
              icon: ruleIcon(q, o, a),
              checked: cur.includes(o.value),
              onPick: (on) =>
                actions.routeChange((r) => {
                  if (q.multi) {
                    const set = new Set(r.q[q.id] || []);
                    if (on) set.add(o.value);
                    else set.delete(o.value);
                    r.q[q.id] = [...set];
                    if (!r.q[q.id].length) delete r.q[q.id];
                  } else r.q[q.id] = o.value;
                })
            }))
          })
        );
      }
      nodes.push(h('div', { class: 'g-route-question' }, ...block));
    }
    return {
      title: 'Rules and winning',
      help: 'The last questions: how it is arranged, what players earn, how rounds and winning work, and how scary or violent it gets. Anything your earlier answers already settled is shown as answered.',
      nodes
    };
  }
};

/** The picture for one answer on the rules page: the route's own sets, a folded setup's arrangement, or the type's own answer picture. */
function ruleIcon(q, option, a) {
  switch (q.id) {
    case 'loop_earn': return routeIcon('e', option.value);
    case 'loop_rounds': return routeIcon('o', option.value);
    case 'loop_win': return routeIcon('w', option.value);
    case 'loop_scare': return routeIcon('x', option.value);
    case 'loop_violence': return routeIcon('y', option.value);
    case 'loop_flicker': return routeIcon('f', option.value);
    case 'loop_rounds_n':
    case 'loop_target':
      return null;
    case 'arrange': {
      const t = E.typeObj(a);
      const v = t && t.variants && t.variants.find((x) => x.id === option.value);
      /* An arrangement that shares its game type with a sibling has its own picture (z-<id>); the rest use the type's. */
      if (!v) return null;
      const earlier = t.variants.slice(0, t.variants.indexOf(v)).some((x) => x.maps[0] === v.maps[0]);
      return earlier || v.maps.length > 1 ? routeIcon('z', v.id) : gameTypeIcon(v.maps[0]);
    }
    default:
      return answerIcon(q.id, option.value);
  }
}
