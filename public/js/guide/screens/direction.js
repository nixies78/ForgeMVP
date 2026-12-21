/**
 * Screens - the creator's own direction for the look (2026-12-14, the design council, support/design-council/summary.md;
 * Edward: "build art questions"). Part 2 now runs:
 *
 *   What we pictured (#/pictured)  what the description already said about the look, each tagged, to keep or clear
 *   Tone (#/tone)                  the feeling, in their own words above the tones (screens/tone.js)
 *   References (#/refs)            anything that looks right: a game, a film, a cartoon, a place, an era, an object,
 *                                  a picture dropped or pasted in, or found with "Find pictures"; what to borrow and
 *                                  what to leave from each; and what makes the game theirs
 *   Setting (#/setting)
 *   Three looks (#/lookpick)       three complete looks written from all of that, or their own words, or every style
 *   Colours (#/colours)
 *   Keep and never (#/keepnever)   what the look must always keep, and must never be
 *   How it looks (#/look)          the detail cards, as before
 *   Style guide (#/styleguide)     the whole look as one page, every line tagged with where it came from
 *
 * No page limits a strong idea: every list has a "your own words" box beside it, kept as written.
 * The reference picture search (style/ref-search.js) is one way in among several, and the page works without it.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { lookPicture } from '../choice-icon.js';
import { lookEntry, lookGuess, familiesFor, stylesIn, artDirection } from '../../design-looks.js';
import { settingEntry } from '../../gdd-library.js';
import { BORROW, REF_KINDS, REF_EXAMPLES, MAX_REFS, MAX_TEXT, descTag, lookHints, threeLooks, lookLines, tidyRefs } from '../../look-direction.js';
import { asRecord } from './looks.js';

/** A small tag saying where an answer came from. */
export const fromTag = (text) => (text ? h('span', { class: 'g-from-tag' }, text) : null);

/** A labelled text box that keeps what is typed without redrawing the page (the caret stays put). */
export function wordsBox({ id, label, hint, value, placeholder, rows = 3, tag = null, onInput }) {
  return h(
    'div',
    { class: 'g-field g-words' },
    h('label', { class: 'g-words-label', for: id }, label, fromTag(tag)),
    hint ? h('p', { class: 'g-words-hint', id: `${id}-hint` }, hint) : null,
    h('textarea', { id, class: 'g-input g-words-box', rows: String(rows), maxlength: String(MAX_TEXT), placeholder: placeholder || '', 'aria-describedby': hint ? `${id}-hint` : null, on: { input: (e) => onInput(e.target.value) } }, value || '')
  );
}

/* ------------------------------------------------------------------------------------------------ */
/* What we pictured                                                                                  */
/* ------------------------------------------------------------------------------------------------ */

export function renderPictured(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const rec = asRecord(ctx);
  const hints = lookHints(rec);
  const rows = [];
  const add = (field, title, text) => {
    const tag = descTag(d, field);
    if (tag && text) rows.push(h('li', { class: 'g-pictured-row' }, h('span', { class: 'g-pictured-title' }, title), h('span', { class: 'g-pictured-text' }, text), fromTag(tag)));
  };
  add('tone', 'Feeling', ((lib.tone || {})[d.tone] || {}).label);
  add('feelText', 'In your words', d.feelText ? `“${d.feelText}”` : '');
  add('refs', 'References', tidyRefs(d.refs).filter((r) => r.from === 'description').map((r) => r.name).join(', '));
  add('artStyle', 'Art style', (lookEntry(lib, 'artStyle', hints.artStyle) || {}).label);
  add('palette', 'Colours', (lookEntry(lib, 'palette', hints.palette) || {}).label);
  add('light', 'Light', (lookEntry(lib, 'light', hints.light) || {}).label);
  add('keep', 'Must keep', d.keep);
  add('never', 'Never', d.never);

  return frag(
    eyebrow('Part 2 · How it looks'),
    pageTitle('What we pictured from your words', { className: 'is-oneline' }),
    d.desc ? h('blockquote', { class: 'g-pictured-quote' }, d.desc) : null,
    lead('Your description already says something about how the game looks. Each of these is a starting point: you can change every one on the pages that follow.'),
    h('ul', { class: 'g-pictured-list' }, ...rows),
    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        h('span', { class: 'g-btnrow-group' },
          button({ label: 'Start the look from scratch', onClick: () => actions.clearPictured() }),
          button({ label: 'Keep these and go on', variant: 'primary', iconName: 'arrow', onClick: () => actions.confirmPictured() }))
      ],
      { between: true, sticky: true }
    )
  );
}

/* ------------------------------------------------------------------------------------------------ */
/* References                                                                                        */
/* ------------------------------------------------------------------------------------------------ */

/** Picture search results, per reference, for the life of the page (not saved). */
const found = new Map();

function refCard(ctx, ref) {
  const { actions } = ctx;
  const id = ref.id;
  const hits = found.get(id);
  const picture = ref.image
    ? h('img', { class: 'g-ref-img', src: ref.image, alt: ref.name ? `Picture for ${ref.name}` : 'Your picture', loading: 'lazy', referrerpolicy: 'no-referrer' })
    : h('span', { class: 'g-ref-img is-empty', 'aria-hidden': 'true' }, (REF_KINDS.find((k) => k.id === ref.kind) || {}).label || 'Reference');
  const chip = (on, label, onClick) => h('button', { type: 'button', class: `g-chip${on ? ' is-on' : ''}`, 'aria-pressed': on ? 'true' : 'false', on: { click: onClick } }, label);
  return h(
    'li',
    { class: 'g-ref-card', 'data-ref': id },
    h('div', { class: 'g-ref-pic' },
      picture,
      ref.credit && ref.credit.title ? h('span', { class: 'g-ref-credit' }, [ref.credit.creator, ref.credit.license, ref.credit.source].filter(Boolean).join(' · ')) : null),
    h(
      'div',
      { class: 'g-ref-body' },
      h('div', { class: 'g-ref-head' },
        h('input', { class: 'g-input g-ref-name', value: ref.name, placeholder: 'What is it?', 'aria-label': 'Reference name', maxlength: '80', on: { change: (e) => actions.updateRef(id, { name: e.target.value }, { renamed: true }) } }),
        h('select', { class: 'g-input g-ref-kind', 'aria-label': 'Kind of reference', on: { change: (e) => actions.updateRef(id, { kind: e.target.value }) } },
          ...REF_KINDS.map((k) => h('option', { value: k.id, selected: k.id === ref.kind }, k.label))),
        ref.from === 'description' ? fromTag('From your description') : null,
        button({ label: 'Remove', iconOnly: false, variant: 'quiet', onClick: () => actions.removeRef(id) })),
      h('p', { class: 'g-ref-q' }, 'Borrow its:'),
      h('div', { class: 'g-chips', role: 'group', 'aria-label': 'What to borrow' },
        ...BORROW.map((b) => chip(ref.borrow.includes(b.id), b.label, () => actions.updateRef(id, { borrow: ref.borrow.includes(b.id) ? ref.borrow.filter((x) => x !== b.id) : [...ref.borrow, b.id] })))),
      ref.traits.length
        ? frag(
            h('p', { class: 'g-ref-q' }, 'What it brings (untick what you do not want):'),
            h('div', { class: 'g-chips', role: 'group', 'aria-label': 'Traits to keep' },
              ...ref.traits.map((t) => chip(ref.keepTraits.includes(t), t, () => actions.updateRef(id, { keepTraits: ref.keepTraits.includes(t) ? ref.keepTraits.filter((x) => x !== t) : [...ref.keepTraits, t] })))))
        : null,
      h('input', { class: 'g-input g-ref-leave', value: ref.leave, maxlength: '200', placeholder: 'Leave out (for example: the violence, the brown colours)', 'aria-label': 'What to leave out', on: { input: (e) => actions.updateRef(id, { leave: e.target.value }, { quiet: true }) } }),
      h('div', { class: 'g-ref-tools' },
        h('input', { class: 'g-input g-ref-link', value: ref.link, type: 'url', placeholder: 'A link (optional)', 'aria-label': 'Link to the reference', on: { change: (e) => actions.updateRef(id, { link: e.target.value }) } }),
        ref.name ? button({ label: hits === 'busy' ? 'Looking…' : 'Find pictures', disabled: hits === 'busy', onClick: () => actions.findPictures(id) }) : null,
        filePicker((file) => actions.refPicture(id, file), 'Use my own picture')),
      Array.isArray(hits)
        ? hits.length
          ? h('div', { class: 'g-ref-hits' },
              h('p', { class: 'g-ref-q' }, 'Pick a picture (from Openverse and Wikimedia Commons; each keeps its credit):'),
              h('ul', { class: 'g-ref-hit-list' },
                ...hits.map((p) =>
                  h('li', {},
                    h('button', { type: 'button', class: 'g-ref-hit', title: [p.title, p.creator, p.license].filter(Boolean).join(' · '), on: { click: () => actions.pickFound(id, p) } },
                      h('img', { src: p.thumb, alt: p.title || 'Picture', loading: 'lazy', referrerpolicy: 'no-referrer' }))))))
          : h('p', { class: 'g-ref-q' }, 'No pictures found for that name. Try other words, or drop in your own.')
        : null
    )
  );
}

function filePicker(onFile, label) {
  const input = h('input', { type: 'file', accept: 'image/*', class: 'g-sr-only', tabindex: '-1', on: { change: (e) => e.target.files[0] && onFile(e.target.files[0]) } });
  return frag(input, button({ label, onClick: () => input.click() }));
}

/** For the picture search: the results arrive, the page is drawn again. */
export function setFound(id, value) {
  if (value === null) found.delete(id);
  else found.set(id, value);
}

export function renderRefs(ctx) {
  const { state, actions } = ctx;
  const d = state.design;
  const refs = tidyRefs(d.refs);
  const full = refs.length >= MAX_REFS;
  const addBox = h('input', { id: 'g-ref-add', class: 'g-input g-ref-add', maxlength: '500', placeholder: 'A game, a film, a cartoon, a place, an era, an object… or paste a link', 'aria-label': 'Add a reference', disabled: full });
  const addNow = () => {
    const v = addBox.value.trim();
    if (v) actions.addRef(v);
  };
  addBox.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addNow();
    }
  });
  const dropZone = h(
    'div',
    {
      class: 'g-ref-drop',
      tabindex: '0',
      role: 'button',
      'aria-label': 'Drop or paste a picture here',
      on: {
        dragover: (e) => { e.preventDefault(); e.currentTarget.classList.add('is-over'); },
        dragleave: (e) => e.currentTarget.classList.remove('is-over'),
        drop: (e) => {
          e.preventDefault();
          e.currentTarget.classList.remove('is-over');
          const file = [...(e.dataTransfer.files || [])].find((f) => /^image\//.test(f.type));
          if (file) actions.addRefPicture(file);
          else {
            const url = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
            if (url) actions.addRef(url.trim());
          }
        }
      }
    },
    h('span', {}, 'Drop a picture here, or click here and paste one (Ctrl+V).'),
    filePicker((file) => actions.addRefPicture(file), 'Choose a picture')
  );
  const page = h(
    'div',
    {
      class: 'g-refs-page',
      on: {
        paste: (e) => {
          const file = [...((e.clipboardData && e.clipboardData.files) || [])].find((f) => /^image\//.test(f.type));
          if (!file) return;
          e.preventDefault();
          actions.addRefPicture(file);
        }
      }
    },
    eyebrow('How it looks · References'),
    pageTitle('What does it look like already?', { className: 'is-oneline' }),
    lead('Name anything with the look you want, not only games: an old cartoon, a film, a place, an era, a poster, a toy. For each one, say what to borrow and what to leave out. Only those traits go into image prompts, never the names.'),
    h('ul', { class: 'g-ref-list' }, ...refs.map((r) => refCard(ctx, r))),
    full
      ? h('p', { class: 'g-words-hint' }, `That is ${MAX_REFS}, the most a look can hold. Remove one to add another.`)
      : frag(
          h('div', { class: 'g-ref-addrow' }, addBox, button({ label: 'Add', variant: 'primary', onClick: addNow })),
          !refs.length ? h('div', { class: 'g-chips g-ref-examples', role: 'group', 'aria-label': 'Examples' }, h('span', { class: 'g-words-hint' }, 'For example:'), ...REF_EXAMPLES.map((x) => h('button', { type: 'button', class: 'g-chip', on: { click: () => actions.addRef(x) } }, x))) : null,
          dropZone
        ),
    wordsBox({
      id: 'g-signature',
      label: 'What makes it yours?',
      hint: 'The one thing about the look that no other game has. Optional.',
      value: d.signature,
      placeholder: 'For example: everything is made of folded paper, and it tears when you get hit.',
      rows: 2,
      onInput: (v) => actions.setDirectionText('signature', v)
    }),
    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        button({ label: refs.length || d.signature ? 'Continue' : 'Skip for now', variant: 'primary', iconName: 'arrow', onClick: () => actions.confirmRefs() })
      ],
      { between: true, sticky: true }
    )
  );
  return page;
}

/* ------------------------------------------------------------------------------------------------ */
/* Three looks                                                                                       */
/* ------------------------------------------------------------------------------------------------ */

export function renderLookPick(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const rec = asRecord(ctx);
  const allowed = familiesFor(lib, d.camera).flatMap((f) => stylesIn(lib, f, d.camera));
  const looks = threeLooks(lib, rec, { guess: { ...lookGuess(lib, rec), aiStyles: ((d.worldGuess || {}).artStyles) || [], aiGame: (d.worldGuess || {}).game || null }, allowed });
  const chosen = d.confirmed.artStyle ? d.artStyle : null;
  let leaving = false;
  const card = (look) =>
    h(
      'button',
      {
        type: 'button',
        class: `g-look3-card${look.id === chosen ? ' is-selected' : ''}`,
        'aria-pressed': look.id === chosen ? 'true' : 'false',
        on: {
          click: (e) => {
            if (leaving) return;
            leaving = true;
            e.currentTarget.classList.add('is-selected');
            actions.chooseLookPick(look.id);
          }
        }
      },
      lookPicture('styles', look.id, 'g-look3-pic'),
      h('span', { class: 'g-look3-why' }, look.why),
      h('span', { class: 'g-look3-name' }, look.style.label),
      h('span', { class: 'g-look3-line' }, lookLines(look))
    );
  return frag(
    eyebrow('How it looks · Art style'),
    pageTitle('Three looks for your game', { className: 'is-oneline' }),
    lead('Each one is written from what you have said so far. Pick one, or say it in your own words, or look through every style.'),
    h('div', { class: 'g-look3-grid' }, ...looks.map(card)),
    wordsBox({
      id: 'g-looktext',
      label: 'Or describe the look in your own words',
      hint: 'Kept as you write it, and used in the style guide and image prompts. The closest style is picked to match.',
      value: d.lookText,
      placeholder: 'For example: chunky clay figures, thumbprints left in, lit like a stage play.',
      rows: 2,
      onInput: (v) => actions.setDirectionText('lookText', v)
    }),
    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        h('span', { class: 'g-btnrow-group' },
          button({ label: 'See every style', onClick: () => actions.browseStyles() }),
          button({ label: 'Use my words', variant: 'primary', iconName: 'arrow', onClick: () => actions.useLookText() }))
      ],
      { between: true, sticky: true }
    )
  );
}

/* ------------------------------------------------------------------------------------------------ */
/* Keep and never                                                                                    */
/* ------------------------------------------------------------------------------------------------ */

export function renderKeepNever(ctx) {
  const { state, actions } = ctx;
  const d = state.design;
  return frag(
    eyebrow('How it looks · Rules'),
    pageTitle('What must it keep, and never be?', { className: 'is-oneline' }),
    lead('These become the rules every picture and model follows. Both are optional.'),
    wordsBox({
      id: 'g-keep',
      label: 'It must always…',
      value: d.keep,
      tag: descTag(d, 'keep'),
      placeholder: 'For example: keep the player readable against the background; one warm light in every scene.',
      onInput: (v) => actions.setDirectionText('keep', v)
    }),
    wordsBox({
      id: 'g-never',
      label: 'It must never…',
      value: d.never,
      tag: descTag(d, 'never'),
      placeholder: 'For example: no gore, no realistic guns, nothing that looks like default Fortnite.',
      onInput: (v) => actions.setDirectionText('never', v)
    }),
    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        button({ label: d.keep || d.never ? 'Continue' : 'Skip for now', variant: 'primary', iconName: 'arrow', onClick: () => actions.saveKeepNever() })
      ],
      { between: true, sticky: true }
    )
  );
}

/* ------------------------------------------------------------------------------------------------ */
/* The style guide                                                                                   */
/* ------------------------------------------------------------------------------------------------ */

const CHANGE_SCREEN = { feel: 'tone', refs: 'refs', signature: 'refs', style: 'lookpick', world: 'setting', light: 'light', colours: 'colours', characters: 'characters', finish: 'finish', keep: 'keepnever', never: 'keepnever' };
const FROM_LABEL = { yours: 'Yours', description: 'From your description', guess: 'Best guess' };

export function renderStyleGuide(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  const rec = asRecord(ctx);
  const place = settingEntry(lib, { setting: rec.setting, settingText: rec.settingText });
  const dir = artDirection(lib, rec, { place: { colours: place ? place.parts.palette : [], phrase: place ? place.parts.phrase : '' } });
  const guide = dir && dir.guide;
  if (!guide) return frag(pageTitle('Style guide'), lead('There is no look to show yet.'), buttonRow([button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() })], { sticky: true }));
  const row = (s) =>
    h('li', { class: 'g-guide-row' },
      h('div', { class: 'g-guide-head' },
        h('h2', { class: 'g-guide-title' }, s.title),
        h('span', { class: `g-from-tag is-${s.from}` }, FROM_LABEL[s.from] || ''),
        CHANGE_SCREEN[s.id] ? button({ label: 'Change', variant: 'quiet', onClick: () => actions.changeChoice(CHANGE_SCREEN[s.id]) }) : null),
      h('p', { class: 'g-guide-text' }, s.text));
  return frag(
    eyebrow('How it looks · Style guide'),
    pageTitle('Your style guide', { className: 'is-oneline' }),
    lead('The whole look on one page. It goes into your design document, and every image made for the game starts from it.'),
    h('ul', { class: 'g-guide-list' }, ...guide.sections.map(row)),
    h('details', { class: 'g-guide-block' },
      h('summary', {}, 'The words every image prompt starts with'),
      h('p', {}, `${guide.block}.`),
      h('p', {}, `Avoid: ${guide.negatives}.`),
      h('p', { class: 'g-words-hint' }, 'Pictures of the world, the player character and the common enemies are made from these later.')),
    buttonRow(
      [
        button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
        button({ label: d.confirmed.styleGuide ? 'Continue' : 'This looks right', variant: 'primary', iconName: 'arrow', onClick: () => actions.confirmStyleGuide() })
      ],
      { between: true, sticky: true }
    )
  );
}
