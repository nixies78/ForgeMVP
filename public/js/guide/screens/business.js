/**
 * Screen - Business case: "Here is what we roughly think your business case is" (2026-12-07).
 *
 * Edward: "implement the simplified one that creates it based on just the few details that it has ... and then at the end of
 * it have it generate a more detailed game design document." One page of seven short cards (name, audience, what makes it
 * different, description and pitch, similar games, making money, risks), filled at once by rules (public/js/business/engine.js)
 * and then, when the server has a key, by one fast AI call (server/business-fill.mjs). Each card can be edited, regenerated
 * (the AI cards) and accepted. At the foot, "Generate the detailed game design document" writes the long version.
 *
 * What a guess is: a card marked "Rules guess" came from the few details the guide holds; "AI draft" came from a model and has not
 * been checked; "Yours" is a card the creator typed or ticked. The money rules and the outfit/payout wording are never written
 * by a model.
 */

import { h, frag } from '../dom.js';
import { button, buttonRow, eyebrow, lead, pageTitle } from '../render/ui.js';
import { recordFromState } from '../state.js';
import { archOf, moneyModel } from '../../route/v2-route.js';
import { CARD_TITLES, RULES_URL, emptyBusiness, flagsFor, moneyLine, outfitWording, refByName, similarInfo } from '../../business/engine.js';

const BADGE = { rules: 'Rules guess', ai: 'AI draft', you: 'Yours' };
const REGENERATE = { name: 'names', audience: 'audience', usp: 'usp', pitch: 'pitch', similar: 'similar', risks: 'risks', money: 'money' };

export function renderBusiness(ctx) {
  const { state, actions, lib } = ctx;
  const d = state.design;
  actions.ensureBusiness();
  const biz = d.business || emptyBusiness();
  const record = recordFromState(state);
  const ai = state.bizAi || { status: 'idle' };
  const data = lib.business;

  const badge = (card) => h('span', { class: `g-biz-badge is-${biz.src[card] || 'rules'}` }, biz.accepted[card] ? 'Accepted' : BADGE[biz.src[card] || 'rules']);
  const head = (card) => h('div', { class: 'g-biz-head' }, h('h3', { class: 'g-biz-title' }, CARD_TITLES[card]), badge(card));
  const foot = (card, regenerate = true) =>
    h(
      'div',
      { class: 'g-biz-foot' },
      regenerate ? button({ label: ai.status === 'working' ? 'Working…' : 'Regenerate', variant: 'quiet', disabled: ai.status === 'working', onClick: () => actions.regenerateBusiness(card) }) : null,
      button({ label: biz.accepted[card] ? 'Accepted' : 'Accept', variant: 'secondary', iconName: biz.accepted[card] ? 'check' : null, onClick: () => actions.acceptBusiness(card) })
    );
  const area = (value, rows, onInput, label) =>
    h('textarea', { class: 'g-input g-biz-text', rows: String(rows), 'aria-label': label, on: { input: (e) => onInput(e.target.value) } }, value);

  /* ---------- the seven cards ---------- */
  const nameCard = h(
    'section', { class: 'g-biz-card', 'aria-label': CARD_TITLES.name },
    h('div', { class: 'g-biz-head' }, h('h3', { class: 'g-biz-title' }, CARD_TITLES.name), h('span', { class: 'g-biz-badge is-you' }, state.gameName ? 'Yours' : 'Not named')),
    h('input', { class: 'g-input', type: 'text', maxlength: '60', value: state.gameName || '', placeholder: 'Name your game', 'aria-label': 'Game name', on: { input: (e) => actions.typeName(e.target.value) } }),
    biz.names.length
      ? h('div', { class: 'g-biz-chips', 'aria-label': 'Name ideas' }, ...biz.names.map((n) => h('button', { type: 'button', class: `g-chip${n === state.gameName ? ' is-on' : ''}`, on: { click: () => actions.pickBusinessName(n) } }, n)))
      : h('p', { class: 'g-meta-line' }, 'Press Regenerate for four ideas.'),
    h('div', { class: 'g-biz-foot' }, button({ label: ai.status === 'working' ? 'Working…' : 'Regenerate', variant: 'quiet', disabled: ai.status === 'working', onClick: () => actions.regenerateBusiness('name') }))
  );

  const audienceCard = h(
    'section', { class: 'g-biz-card', 'aria-label': CARD_TITLES.audience },
    head('audience'),
    h('div', { class: 'g-biz-chips' }, ...data.audiences.map((a) =>
      h('button', { type: 'button', class: `g-chip${biz.audience.includes(a.id) ? ' is-on' : ''}`, title: a.help, 'aria-pressed': biz.audience.includes(a.id) ? 'true' : 'false', on: { click: () => actions.toggleAudience(a.id) } }, a.label))),
    biz.audienceWhy ? h('p', { class: 'g-biz-note' }, biz.audienceWhy) : null,
    audienceFacts(lib, biz),
    foot('audience')
  );

  const uspCard = h('section', { class: 'g-biz-card', 'aria-label': CARD_TITLES.usp }, head('usp'), area(biz.usp, 3, (v) => actions.setBusiness('usp', { usp: v }), CARD_TITLES.usp), foot('usp'));

  const pitchCard = h(
    'section', { class: 'g-biz-card', 'aria-label': CARD_TITLES.pitch },
    head('pitch'),
    h('label', { class: 'g-field' }, h('span', { class: 'g-field-label' }, 'Description'), area(biz.description, 4, (v) => actions.setBusiness('pitch', { description: v }), 'Description')),
    h('label', { class: 'g-field' }, h('span', { class: 'g-field-label' }, 'One-line pitch'), h('input', { class: 'g-input', type: 'text', maxlength: '240', value: biz.pitch, 'aria-label': 'One-line pitch', on: { input: (e) => actions.setBusiness('pitch', { pitch: e.target.value }) } })),
    foot('pitch')
  );

  const similarCard = h(
    'section', { class: 'g-biz-card', 'aria-label': CARD_TITLES.similar },
    head('similar'),
    h('ul', { class: 'g-biz-list' }, ...biz.similar.map((n) => {
      const g = refByName(lib, n);
      return h('li', {}, h('b', {}, n), g ? ` ${g.who}. Usual age about ${g.ageFrom} to ${g.ageTo} (a guess).` : ' (named by you, no audience facts)', ' ',
        h('button', { type: 'button', class: 'g-linkbtn', 'aria-label': `Remove ${n}`, on: { click: () => actions.removeSimilar(n) } }, 'Remove'));
    })),
    similarAdder(ctx, biz),
    foot('similar')
  );

  const money = moneyLine(biz.money, lib);
  const wording = biz.money.includes('custom_outfits') ? outfitWording(lib) : null;
  /* Asked here since 2026-12-28 (Edward: "do within the business side of things"); before, it was a guess among the gameplay answers. */
  const model = moneyModel(archOf(ctx.data), d.route);
  const modelPick = model
    ? h('div', { class: 'g-biz-model' }, h('p', { class: 'g-biz-ask', id: 'biz-model' }, 'How will it make money?', model.guess ? h('span', { class: 'g-biz-badge is-rules' }, 'Our guess') : null),
      h('div', { class: 'g-biz-chips', role: 'group', 'aria-labelledby': 'biz-model' }, ...model.answers.map((o) => h('button', { type: 'button', class: `g-chip${o.id === model.id ? ' is-on' : ''}`, 'data-model': o.id, 'aria-pressed': o.id === model.id ? 'true' : 'false', on: { click: () => actions.chooseBusinessModel(o.id) } }, o.label))),
      h('p', { class: 'g-meta-line' }, 'And on a Fortnite island:'))
    : null;
  const moneyCard = h(
    'section', { class: 'g-biz-card g-biz-wide', 'aria-label': CARD_TITLES.money },
    head('money'),
    modelPick,
    h('div', { class: 'g-biz-checks' }, ...data.money.map((m) => {
      const locked = m.id === 'engagement' && biz.money.includes('custom_outfits');
      const box = h('input', { type: 'checkbox', checked: biz.money.includes(m.id), disabled: locked, 'aria-label': m.label, on: { change: () => actions.toggleMoney(m.id) } });
      return h('label', { class: `g-biz-check${locked ? ' is-locked' : ''}` }, box, h('span', {}, h('b', {}, m.label), locked ? ' (off while players wear custom outfits)' : '', m.money ? h('span', { class: 'g-biz-sub', title: `${m.money} ${m.tradeoff || ''}` }, ` ${m.money.split(/(?<=[.!?])\s/)[0]}`) : null));
    })),
    h('p', { class: `g-biz-line is-${money.level}` }, money.text),
    wording
      ? h('div', { class: 'g-biz-rule' }, h('p', {}, wording.lead), h('ul', { class: 'g-biz-list' }, ...wording.points.map((p) => h('li', {}, h('b', {}, `${p.title}. `), p.line))), h('p', { class: 'g-meta-line' }, `${wording.note} ${RULES_URL}`))
      : null,
    biz.moneyNote ? h('p', { class: 'g-biz-note' }, `Why this plan (AI draft, not checked): ${biz.moneyNote}`) : null,
    h('p', { class: 'g-meta-line' }, `Check Epic's current rules before you publish: ${RULES_URL}. This is a summary, not financial advice.`),
    foot('money', true)
  );

  const flags = flagsFor(record, biz, lib);
  const risksCard = h(
    'section', { class: 'g-biz-card g-biz-wide', 'aria-label': CARD_TITLES.risks },
    head('risks'),
    h('ul', { class: 'g-biz-list' },
      ...flags.map((f) => h('li', { class: `g-biz-flag is-${f.level}` }, h('b', {}, f.level === 'red' ? 'Red flag. ' : 'Check. '), f.text)),
      ...biz.risks.map((r) => h('li', {}, h('b', {}, 'AI suggestion, not checked. '), r)),
      h('li', {}, `Check Epic's current rules before publishing (${RULES_URL}).`),
      h('li', {}, 'Make sure the name, look and music are your own and not copies of the games listed.')),
    foot('risks')
  );

  const status =
    ai.status === 'working'
      ? 'Asking the AI for a draft… the rules-only version is showing meanwhile.'
      : ai.status === 'done'
        ? `AI draft filled in (${ai.model}${ai.cached ? ', from the saved answers' : ''}). Guesses and AI text are marked; nothing is final until you accept it.`
        : ai.status === 'rules'
          ? ai.note || 'Rules-only version: no AI draft was made.'
          : 'Rules-only version. The AI draft is asked for when this page opens.';
  const detailed = state.gddAi || { status: 'idle' };

  return frag(
    eyebrow('Business case'),
    pageTitle('Here is what we roughly think your business case is'),
    lead('Built from the few details we already have. Change anything that is not right, regenerate a card, or accept it as it is.'),
    h('p', { class: `g-biz-status is-${ai.status}`, role: 'status', 'aria-live': 'polite' }, status),
    h('div', { class: 'g-biz-grid' }, nameCard, audienceCard, uspCard, pitchCard, similarCard, moneyCard, risksCard),
    h(
      'div',
      { class: 'g-biz-end' },
      h('p', { class: 'g-meta-line' }, detailed.status === 'working'
        ? 'Writing the detailed document… this takes about 20 seconds.'
        : 'The detailed document uses everything you have answered, plus these cards. An AI drafts the prose; it is marked as a draft and you can rewrite any part.')
    ),

    /* The step's footer is a sibling of that note rather than a child of it: a pinned row is clamped to the
     * box it sits in, so one inside this short div could only travel as far as the div is tall. */
    buttonRow([
      button({ label: 'Back', iconName: 'arrowLeft', onClick: () => actions.back() }),
      button({ label: 'Accept all', variant: 'secondary', iconName: 'check', onClick: () => actions.acceptAllBusiness() }),
      button({ label: 'Skip to the document', variant: 'quiet', onClick: () => actions.finishBusiness({ detailed: false }) }),
      button({
        label: detailed.status === 'working' ? 'Writing…' : 'Generate the detailed game design document',
        variant: 'primary', iconName: 'arrow', isFinal: true, disabled: detailed.status === 'working',
        onClick: () => actions.finishBusiness({ detailed: true })
      })
    ], { sticky: true })
  );
}

/** The usual age of the similar games and the groups they share, always marked as a guess. */
function audienceFacts(lib, biz) {
  const info = similarInfo(lib, biz.similar);
  if (!info.games.length) return null;
  const shared = Object.keys(info.score).filter((a) => info.score[a] >= 2).map((a) => ((lib.business.audiences.find((x) => x.id === a) || {}).label || a).toLowerCase());
  return h('p', { class: 'g-meta-line' }, `The games you listed usually have players aged about ${info.from} to ${info.to}${shared.length ? `, and they share ${shared.join(' and ')}` : ''} (a guess, not measured data).`);
}

/** A small "add a game" control: pick from the list or type a title. */
function similarAdder(ctx, biz) {
  const { actions, lib } = ctx;
  const have = new Set(biz.similar.map((n) => n.toLowerCase()));
  const options = lib.business.refs.map((g) => g.name.replace(/ \(.*\)$/, '')).filter((n) => !have.has(n.toLowerCase()));
  const input = h('input', { class: 'g-input', type: 'text', list: 'g-biz-refs', maxlength: '40', placeholder: 'Add a game', 'aria-label': 'Add a similar game' });
  const add = () => {
    if (input.value.trim() && biz.similar.length < 5) actions.addSimilar(input.value);
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
  return h('div', { class: 'g-biz-add' }, input, h('datalist', { id: 'g-biz-refs' }, ...options.map((n) => h('option', { value: n }))), button({ label: 'Add', variant: 'quiet', onClick: add }));
}
