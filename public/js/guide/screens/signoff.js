/**
 * Screen - Sign-off: the whole game design document, reviewed, changed and signed on one page.
 *
 * Every way into Forge ends here (support/gdd-design-record.md, section 6). The page shows the document as
 * it will print, built by public/js/gdd-document.js from the design record, and lets the creator:
 *
 *   - name or rename the game;
 *   - change any choice, through the screen that made it (the derived and assembled parts follow);
 *   - rewrite any assembled paragraph in place, or put Forge's text back;
 *   - answer the document's own questions (who it is for, the market), or leave them open;
 *   - sign it, which records who, when and a version number, and download it as a PDF, with a one-page
 *     brief beside it.
 *
 * There is no per-section ticking: reading this page is the review (design-record decision 8). Any change
 * after signing takes the signature off, so a signed document is always the one that was read.
 */

import { h, frag , richText } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle, panel } from '../render/ui.js';
import { dropdown } from '../render/dropdown.js';
import { buildGddDocument, EDITABLE, AUTHORED_QUESTIONS } from '../../gdd-document.js';
import { FIELD_LABELS, VALUE_LABELS, missingSteps, valueLabel, isRealBrand } from '../../design-record.js';
import { settingName } from '../../gdd-library.js';
import { lookLabel, looksOf } from '../../design-looks.js';
import { ideaFor } from '../../name-banks.js';
import { recordFromState } from '../state.js';
import { stampOf } from '../../business/engine.js';
import { isLight } from '../../project-scope.js';

export function renderSignoff(ctx) {
  const { data, state, actions, lib } = ctx;
  const record = recordFromState(state);
  const missing = missingSteps(record, data);
  if (missing.length) {
    return frag(
      eyebrow('Design document'),
      pageTitle('A few things are still to choose'),
      lead('The design document needs every choice made before it can be put together.'),
      h('ul', { class: 'g-plain-list' }, ...missing.map((m) => h('li', {}, describeMissing(m, data, record)))),
      buttonRow([button({ label: 'Carry on', variant: 'primary', iconName: 'arrow', onClick: () => actions.continueDesign() })], { sticky: true })
    );
  }

  const d = state.design;
  const doc = buildGddDocument({ dataset: data, lib, record, edits: d.edits, authored: d.authored, signoff: d.signoff, ai: d.ai ? d.ai.data : null, front: d.front ? d.front.data : null });
  const signed = Boolean(d.signoff);

  return frag(
    eyebrow(doc.cover.eyebrow),
    pageTitle(doc.cover.name === 'Untitled game' ? 'Your game design document' : doc.cover.name),
    lead('Read it through. Change anything that is not right, then sign it off and download it.'),
    /* No notice slot here any more: the session's message — a receipt or a warning — is drawn by the shell at
     * the foot of the window (`renderFootNotice` in app.js), where a reader this far down the page can see it. */

    /* ---------- the controls: name, choices, signature, downloads ---------- */
    panel({
      eyebrowText: 'Your game',
      className: 'g-signoff-panel',
      children: [
        h(
          'div',
          { class: 'g-signoff-grid' },
          field('Game name', h('input', {
            class: 'g-input', type: 'text', maxlength: '60', value: state.gameName || '', placeholder: 'Name your game',
            'aria-label': 'Game name',
            on: { input: (e) => actions.setName(e.target.value), change: () => actions.touchDesign(true) }
          })),
          field('Who is building it', dropdownField('team', d.team, actions), guessNote(d, 'team')),
          field('Time available', dropdownField('timeAvailable', d.timeAvailable, actions), guessNote(d, 'timeAvailable')),
          field('Game logic', dropdownField('logicBy', d.logicBy, actions), guessNote(d, 'logicBy')),
          field('Assets', dropdownField('assetsBy', d.assetsBy, actions), guessNote(d, 'assetsBy'))
        ),
        nameSuggestion(ctx),
        h('dl', { class: 'g-choicelist' }, ...choiceRows(ctx, record))
      ]
    }),

    detailedPanel(ctx, record),

    /* ---------- the document ---------- */
    h(
      'article',
      { class: 'g-doc', 'aria-label': 'Game design document' },
      h(
        'header',
        { class: 'g-doc-cover' },
        h('p', { class: 'g-doc-eyebrow' }, doc.cover.eyebrow),
        h('h2', { class: 'g-doc-title' }, doc.cover.name),
        h('p', { class: 'g-doc-strap' }, doc.cover.strapline),
        h('p', { class: 'g-doc-meta' }, `${signed ? `Signed off · ${d.signoff.version}` : 'Draft'} · ${doc.meta.typeLabel} · ${doc.meta.brandLabel}`)
      ),
      ...doc.sections.map((section) => renderSection(ctx, section))
    ),

    /* ---------- sign-off ---------- */

    /* `g-signoff-final` is what marks this panel as the one that needs an action; the class above it is shared
     * with the "Your game" panel at the top of the screen, which is why the highlight cannot hang off that. */
    panel({
      eyebrowText: 'Sign-off',
      className: 'g-signoff-panel g-signoff-final',
      children: [
        signed
          ? h('p', { class: 'g-signoff-done' }, `Signed off by ${d.signoff.signedBy} on ${formatDate(d.signoff.signedOn)} · ${d.signoff.version}`)
          : h('p', { class: 'g-meta-line' }, 'Signing records who agreed this design, the date and a version number. Change anything afterwards and it needs signing again.'),
        signed
          ? null
          : h(
              'div',
              { class: 'g-signoff-grid' },
              field('Signed off by', h('input', {
                class: 'g-input', type: 'text', maxlength: '60', id: 'signedBy', value: state.signerName || '', placeholder: 'Your name',
                on: { input: (e) => actions.setSigner(e.target.value) }
              }))
            ),
        /* One row, one primary, and the primary last: the action that finishes this step. Before signing
         * that is the signature; afterwards the design is finished, so the same slot holds the way on to
         * UEFN. Downloading a signed document is the record of the step rather than the next one, so it is
         * secondary; the one-page brief and Save are quiet. Nothing sits after the primary, because the eye
         * should end on the commitment - which is the order the shell's own header rule uses as well
         * (Forge--architecture_specification_v1.md: secondary before primary, primary rightmost).
         *
         * Editing the design after signing clears the signature (invalidateSignoff), so this row reads its
         * shape from `signed` in all three states rather than owning a transition between them. */
        buttonRow([
          button({
            iconName: 'document',
            title: 'PDF',
            label: signed ? 'Download design document' : 'Download a draft',
            variant: 'secondary',
            onClick: () => actions.downloadPdf('full')
          }),
          button({ iconName: 'document', title: 'PDF', label: 'Download one-page brief', variant: 'quiet', onClick: () => actions.downloadPdf('brief') }),
          button({ iconName: 'save', label: state.gameId ? 'Save changes' : 'Save to this browser', variant: 'quiet', onClick: () => actions.saveGame(state.gameName) }),
          signed
            ? button({ label: 'Start building in UEFN', variant: 'primary', iconName: 'arrow', isFinal: true, onClick: () => actions.startBuilding() })
            : button({
                label: 'Sign off this design',
                variant: 'primary',
                iconName: 'check',
                isFinal: true,
                onClick: () => actions.signOff()
              })
        ])
      ]
    })
  );
}

/* ---------------------------------------------------------------------------------------------- */

/**
 * The detailed design (2026-12-07): the AI-drafted version of the document, asked for at the end of the business case or from
 * here. It says plainly what it is (an AI draft), when it was written, and when the answers have changed since.
 */
export function detailedPanel(ctx, record) {
  const { state, actions } = ctx;
  const ai = state.design.ai;
  const working = (state.gddAi || {}).status === 'working';
  if (!ai) {
    return panel({
      eyebrowText: 'Detailed design',
      className: 'g-signoff-panel g-detail-panel',
      children: [
        h('p', { class: 'g-meta-line' }, working
          ? 'Writing the detailed document… this takes about 20 seconds.'
          : 'This is the rules-only document. An AI can draft a more detailed one from everything you have answered and your business case. It is marked as a draft and you can rewrite any part.'),
        buttonRow([
          /* A light purpose has no business case (project-scope.js isLight). */
          isLight(ctx.state.design) ? null : button({ label: 'Open the business case', variant: 'quiet', onClick: () => actions.changeChoice('business') }),
          button({ label: working ? 'Writing…' : 'Generate the detailed game design document', variant: 'secondary', iconName: 'document', disabled: working, onClick: () => actions.generateDetailed() })
        ])
      ]
    });
  }
  const stale = ai.stamp !== stampOf(record);
  return panel({
    eyebrowText: 'Detailed design',
    className: 'g-signoff-panel g-detail-panel',
    children: [
      h('p', { class: 'g-meta-line' }, `The "Detailed design" section is an AI draft${ai.model ? ` (${ai.model})` : ''}, written ${ai.at || 'today'}${ai.cached ? ' from the saved answers' : ''}. Check every line: you can rewrite any paragraph.`),
      stale ? h('p', { class: 'g-biz-line is-amber' }, 'Your answers have changed since this draft was written. Regenerate it to match, or keep it as it is.') : null,
      buttonRow([
        button({ label: working ? 'Writing…' : 'Regenerate the AI draft', variant: 'secondary', disabled: working, onClick: () => actions.generateDetailed({ nonce: true }) }),
        button({ label: 'Remove the AI draft', variant: 'quiet', onClick: () => actions.removeAiDraft() })
      ])
    ]
  });
}

/**
 * "Try X instead": one idea at a time from the name banks (name-banks.js), the same ideas in the same order as the
 * "Name your game" screen, the tones taking turns. Each click takes the idea and offers the next one.
 */
function nameSuggestion(ctx) {
  const { state, actions } = ctx;
  const idea = ideaFor(ctx.nameBanks, recordFromState(state), state.design.nameIdeaStep || 0, state.gameName);
  if (!idea) return null;
  const named = Boolean(String(state.gameName || '').trim());
  return h(
    'p',
    { class: 'g-meta-line g-name-hint' },
    named ? 'Want another? ' : 'No name yet. ',
    h('button', { class: 'g-linkbtn', type: 'button', on: { click: () => actions.useNameIdea(idea) } }, named ? `Try "${idea.name}" instead` : `Try "${idea.name}"`),
    ` (${idea.label.toLowerCase()})`
  );
}

function field(label, control, note = null) {
  return h('label', { class: 'g-field' }, h('span', { class: 'g-field-label' }, label, note), control);
}

/**
 * Team and time start as Forge's best guess from the game type's size (design-record.js profileDefaults), marked
 * the way "How it plays" marks a guess, until the creator picks one. The mark goes as soon as they do.
 */
function guessNote(d, fieldName) {
  return d[fieldName] && !(d.confirmed || {})[fieldName] ? h('span', { class: 'g-option-marker g-guess' }, 'Best guess') : null;
}

/**
 * The one control on this page the app draws itself. A native <select> hands its open list to the operating
 * system, and the list arrives wearing the system's grey sheet and its blue highlight - the two things the
 * owner photographed. The field around it is unchanged: the trigger carries .g-input like the game-name input
 * above it, so only the list is new. See .g-dropdown in guide.css and render/dropdown.js.
 */
function dropdownField(fieldName, value, actions) {
  return dropdown({
    value: value || '',
    ariaLabel: FIELD_LABELS[fieldName],
    options: [
      { value: '', label: 'Not given' },
      ...Object.entries(VALUE_LABELS[fieldName]).map(([v, label]) => ({ value: v, label }))
    ],
    onChange: (next) => actions.setDesignField(fieldName, next || null)
  });
}

/** One row per choice, each with a way back to the screen that made it. */
function choiceRows(ctx, record) {
  const { data, lib, actions } = ctx;
  const libType = lib.gameType[record.gameTypeKey];
  const brand = isRealBrand(record.brandKey) ? data.brands.find((b) => b.id === record.brandKey) : null;
  const rows = [
    ['Game type', (libType && libType.label) || data.gameTypes[record.gameTypeKey].label, 'gametype'],
    ...record.answers.filter((a) => { const q = (data.gameTypes[record.gameTypeKey].questions || []).find((x) => x.id === a.qId); return !(q && q.answered_by); }).map((a) => {
      const q = (data.gameTypes[record.gameTypeKey].questions || []).find((x) => x.id === a.qId);
      const o = q && q.options.find((x) => x.value === a.optionValue);
      return [q ? q.prompt : a.qId, o ? o.label : a.optionValue, { qId: a.qId }];
    }),
    ['How it plays', ['players', 'playerCount', 'world', 'session', 'camera', 'controls', 'win'].map((f) => valueLabel(f, record[f])).filter(Boolean).join(' · '), 'shape'],
    ['Brand', brand ? brand.label : 'Original game', 'brand'],
    ...(brand ? [] : [['Setting', settingName(lib, record), 'setting']]),
    ['Tone', (lib.tone[record.tone] || {}).label || record.tone, 'tone'],
    ...(looksOf(lib) ? [['How it looks', ['artStyle', 'palette', 'light', 'characters'].map((f) => (record[f] ? lookLabel(lib, f, record[f]) : null)).filter(Boolean).join(' · ') || 'Not chosen yet', 'look']] : []),
    ['Your UEFN experience', valueLabel('experienceLevel', record.experienceLevel), 'experience'],
    ...(isLight(record) ? [] : [['Business case', record.business ? 'Made (cards on the Business case page)' : 'Not made yet', 'business']])
  ];
  return rows.map(([label, value, target]) =>
    h(
      'div',
      { class: 'g-choicerow' },
      h('dt', {}, label),
      h('dd', {}, value),
      h('dd', { class: 'g-choicerow-act' }, button({
        label: 'Change',
        variant: 'quiet',
        onClick: () => (typeof target === 'string' ? actions.changeChoice(target) : actions.editAnswer(target.qId))
      }))
    )
  );
}

function renderSection(ctx, section) {
  return h(
    'section',
    { class: 'g-doc-section', 'aria-labelledby': `doc-${section.id}` },
    h('p', { class: 'g-doc-num' }, String(section.number).padStart(2, '0')),
    h('h3', { class: 'g-doc-h', id: `doc-${section.id}` }, section.title),
    section.lead ? h('p', { class: 'g-doc-lead' }, section.lead) : null,
    ...section.blocks.map((block) => renderBlock(ctx, block))
  );
}

function blockTitle(block) {
  return block.title ? h('h4', { class: 'g-doc-label' }, block.title) : null;
}

function renderBlock(ctx, block) {
  const { state, actions } = ctx;
  switch (block.type) {
    case 'para': {
      if (!block.editId) return h('div', { class: 'g-doc-block' }, blockTitle(block), h('p', {}, block.text));
      if (state.editingSection === block.editId) {
        const area = h('textarea', { class: 'g-input g-doc-edit', rows: '5', 'aria-label': EDITABLE[block.editId] }, block.text);
        return h(
          'div',
          { class: 'g-doc-block is-editing' },
          blockTitle(block),
          area,
          buttonRow([
            button({ label: 'Keep my text', variant: 'primary', onClick: () => actions.editSection(block.editId, area.value) }),
            button({ label: "Use Forge's text", variant: 'quiet', onClick: () => actions.editSection(block.editId, null) }),
            button({ label: 'Cancel', variant: 'quiet', onClick: () => actions.setEditing(null) })
          ])
        );
      }
      return h(
        'div',
        { class: `g-doc-block g-doc-editable${block.edited ? ' is-edited' : ''}` },
        blockTitle(block),
        h('p', {}, block.text),
        h(
          'p',
          { class: 'g-doc-editbar' },
          block.edited ? h('span', { class: 'g-doc-tag' }, 'Your text') : block.aiDraft ? h('span', { class: 'g-doc-tag is-ai' }, 'AI draft') : null,
          button({ label: `Rewrite ${EDITABLE[block.editId].toLowerCase()}`, variant: 'quiet', onClick: () => actions.setEditing(block.editId) })
        )
      );
    }
    case 'facts':
      return h('dl', { class: 'g-doc-facts' }, ...block.items.map((f) => h('div', {}, h('dt', {}, f.label), h('dd', {}, f.value || '—'))));
    case 'loop':
      return h(
        'div',
        { class: 'g-doc-block' },
        h('h4', { class: 'g-doc-label' }, 'Core loop'),
        h('ol', { class: 'g-doc-loop' }, h('li', { class: 'is-entry' }, block.entry), ...block.steps.map((s) => h('li', {}, s))),
        h('ul', { class: 'g-doc-outcomes' }, ...block.outcomes.map((o) => h('li', {}, h('b', {}, o.label), ` ${o.detail}`)))
      );
    case 'cards':
      return h('div', { class: 'g-doc-block' }, blockTitle(block), h('div', { class: 'g-doc-cards' }, ...block.items.map((c) => h('div', { class: 'g-doc-card' }, h('b', {}, c.title), h('span', {}, c.line)))));
    case 'list':
      return h('div', { class: 'g-doc-block' }, blockTitle(block), h(block.ordered ? 'ol' : 'ul', { class: 'g-doc-list' }, ...block.items.map((x) => h('li', {}, richText(x)))));
    case 'titled':
      return h('div', { class: 'g-doc-block' }, blockTitle(block), h('ul', { class: 'g-doc-list' }, ...block.items.map((x) => h('li', {}, h('b', {}, `${x.title}. `), x.line))));
    case 'table':
      return h(
        'div',
        { class: 'g-doc-block' },
        blockTitle(block),
        h('div', { class: 'g-doc-tablewrap' }, h('table', { class: 'g-doc-table' },
          h('thead', {}, h('tr', {}, ...block.head.map((c) => h('th', {}, c)))),
          h('tbody', {}, ...block.rows.map((r) => h('tr', {}, ...r.map((c) => h('td', {}, c)))))
        ))
      );
    case 'swatches':
      return h('div', { class: 'g-doc-block' }, h('h4', { class: 'g-doc-label' }, 'Colour palette'), h('div', { class: 'g-doc-swatches' }, ...block.items.map((c) =>
        h('div', { class: 'g-doc-swatch' }, h('i', { style: `background:${/^#[0-9A-F]{6}$/i.test(c.hex) ? c.hex : '#888888'}` }), h('b', {}, c.name), h('code', {}, c.hex), h('span', {}, c.use))
      )));
    case 'fonts':
      return h('div', { class: 'g-doc-block' }, h('h4', { class: 'g-doc-label' }, 'Typefaces'), h('ul', { class: 'g-doc-list' }, ...block.items.map((f) =>
        h('li', {}, h('b', {}, `${f.family} `), `(${f.voice}). ${f.why} ${f.rule}`)
      )));
    case 'devices':
      return h('div', { class: 'g-doc-block' }, ...block.phases.map((phase) =>
        h(
          'details',
          { class: 'g-doc-phase' },
          h('summary', {}, h('b', {}, phase.label), ` · ${phase.devices.length} device${phase.devices.length === 1 ? '' : 's'} · ${phase.blurb}`),
          h('ul', { class: 'g-doc-devices' }, ...phase.devices.map((dev) =>
            h('li', {}, h('b', {}, dev.name), dev.purpose ? ` — ${dev.purpose}` : '',
              dev.settings.length ? h('ul', {}, ...dev.settings.map((s) => h('li', { class: s.changed ? 'is-changed' : '' }, h('span', {}, `${s.name}: `), s.text))) : null)
          ))
        )
      ));
    case 'question':
      return h(
        'div',
        { class: 'g-doc-block g-doc-question' },
        h('h4', { class: 'g-doc-label' }, AUTHORED_QUESTIONS[block.fieldId]),
        h('textarea', {
          class: 'g-input', rows: '3', placeholder: 'Your answer, or leave it as an open question',
          'aria-label': AUTHORED_QUESTIONS[block.fieldId],
          on: { input: (e) => actions.setAuthored(block.fieldId, e.target.value), change: () => actions.touchDesign() }
        }, block.text)
      );
    default:
      return null;
  }
}

export function describeMissing(step, data, record) {
  switch (step.field) {
    case 'answers': {
      const q = (data.gameTypes[record.gameTypeKey].questions || []).find((x) => x.id === step.qId);
      return q ? q.prompt : 'A question about the game type';
    }
    case 'shape': return 'How it plays: who against whom, how many, the world, the session length, the camera and the controls';
    case 'brandKey': return 'Whether it is an original game or a brand game';
    case 'brandRulesAccepted': return "The brand's usage rules";
    case 'setting': return 'Where it is set';
    case 'tone': return 'How it should feel';
    case 'experienceLevel': return 'Your UEFN experience';
    default: return FIELD_LABELS[step.field] || step.field;
  }
}

function formatDate(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}
