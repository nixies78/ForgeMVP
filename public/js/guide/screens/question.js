/**
 * Screen 4 — Question: one question per screen, in the order the game type declares them.
 *
 * The footer is v1's: [ ← Back ] … [ Change game type ] [ Change category ]. What is different is
 * what Back does. In v1 the answers were positional and the "previous" step popped the last answer,
 * so going back destroyed work; here Back moves to the previous question and every answer stays,
 * including the one you just looked at.
 *
 * Questions are keyed by `qId`, which is also what makes editing a single answer from the summary
 * possible.
 */

import { h, frag, plural } from '../dom.js';
import { questions, questionIndex, askedCount } from '../state.js';
import { UI } from '../content.js';
import { button, buttonRow, eyebrow, pageTitle, panel, paragraph } from '../render/ui.js';
import { answerIcon } from '../choice-icon.js';
export function renderQuestion(ctx) {
  const { data, state, actions } = ctx;
  const list = questions(data, state);
  const type = data.gameTypes[state.gameTypeKey];
  const cat = data.gameCategories.find((c) => c.id === (type && type.category));
  const question = list.find((q) => q.id === state.qId) || list[0];
  if (!question) return paragraph('This game type has no questions.');

  const index = questionIndex(data, state, question.id);
  const answered = state.answers.find((a) => a.qId === question.id);
  const isLast = index >= list.length - 1;

  /* One pick per drawn screen. A click or tap on a card, Space or Enter answers the question and moves on
   * (chooseOption); once that has happened this screen takes no more picks, so a second click before the next
   * screen is drawn does nothing. An arrow key changes the radio but only browses: it records, and stays. */
  let answeredHere = false;
  let intent = null;
  const pick = (option, advance) => {
    if (answeredHere) return;
    if (advance) answeredHere = true;
    actions.chooseOption(question, option, { advance });
  };
  /* The radio's click. A click on the card has already said whether it was a pick (the label's own click,
   * below); otherwise a mouse click is one (detail 1), the second click of a double-click is not (detail 2,
   * and it may land on the next screen's options), and the click the browser sends for an arrow key has no
   * detail at all. */
  const clicked = (option, event) => {
    const how = intent || (event.detail > 1 ? 'ignore' : event.detail === 1 ? 'advance' : 'browse');
    intent = null;
    if (how !== 'ignore') pick(option, how === 'advance');
  };

  return frag(
    panel({
      eyebrowText: `Question ${index + 1} of ${list.length}`,
      /* The question itself is the screen's h1: it is what the whole screen is about, and it is where
       * focus lands when the screen changes. */
      heading: pageTitle(question.prompt, { className: 'is-oneline' }),
      className: 'g-panel-question',
      children: [
        h(
          'fieldset',
          { class: `g-options${(question.options || []).length === 2 ? ' g-options-2' : ''}` },
          /* The question is the group's own name now. The legend carries the same words as the heading above it
           * because the heading is on screen and this is not: named once for the eye and once for a screen reader,
           * instead of being copied into an aria-label that was free to drift away from the heading it copied.
           * A fieldset is where "one of these, and it is the second" comes from - the browser announces it, the
           * arrow keys move between the options, and the whole group is one tab stop rather than five. */
          h('legend', { class: 'g-sr-only' }, question.prompt),
          ...(question.options || []).map((option, index) => {
            const chosen = Boolean(answered && answered.optionValue === option.value);
            const id = `q-${question.id}-${index}`;
            return frag(
              h('input', {
                type: 'radio',
                id,
                name: `q-${question.id}`,
                value: option.value,
                ...(chosen ? { checked: true } : {}),
                /* Both events, on purpose. One click on an option arrives as the radio's click and then its change;
                 * a click on the option that is already chosen arrives as a click alone. Recording is idempotent,
                 * so listening to both cannot double anything up - it only means a click is never lost, whichever
                 * of the two the browser decides to send. Whether it also moves on is decided by how it was made. */
                on: {
                  click: (event) => clicked(option, event),
                  change: () => pick(option, false),
                  keydown: (event) => {
                    /* Space and Enter answer with the focused option. Both are handled here: Space on a radio that
                     * is already chosen fires nothing, and Enter does nothing to a radio at all. */
                    if (event.key === ' ' || event.key === 'Enter') {
                      event.preventDefault();
                      pick(option, true);
                    }
                  }
                }
              }),
              h(
                'label',
                {
                  class: 'g-option',
                  for: id,
                  /* A click on the card is a pick; the second click of a double-click is not a second one. */
                  on: { click: (event) => (intent = event.detail > 1 ? 'ignore' : 'advance') }
                },
                /* The answer's picture, in the card's top-right corner (choice-icon.js): a-<qId>-<value>. */
                answerIcon(question.id, option.value),
                h(
                  'span',
                  { class: 'g-option-row' },
                  h('span', { class: 'g-option-label' }, breakAfterSlashes(option.label)),
                  /* Drawn for every option and shown by the stylesheet when the radio is checked, so the mark of
                   * the choice is not something the script adds and then remembers to take away. Hidden from a
                   * screen reader because the radio's own checked state already says it in words. */
                  h('span', { class: 'g-option-tick', 'aria-hidden': 'true' }, '✓')
                ),
                option.note ? h('span', { class: 'g-option-note' }, option.note) : null
              )
            );
          })
        ),

        answered
          ? h(
              'p',
              { class: 'g-meta-line' },
              `You chose ${answered.optionLabel}. `,
              `Pick another to change it, or press ${isLast ? 'Continue' : 'Next'} to keep it.`
            )
          : h('p', { class: 'g-meta-line' }, 'Pick the one that fits and the guide moves on. You can come back and change it.')
      ]
    }),

    buttonRow(
      [
        /* The footer says two things now, and they sit apart. The left group is every way of leaving this screen;
         * the right one is the way on. The two change buttons used to live on the right, where the primary
         * belongs, so putting Next there would have crowded three controls into one corner and mixed leaving with
         * going on. */
        h(
          'div',
          { class: 'g-btnrow-inner' },
          button({ label: UI.back, iconName: 'arrowLeft', onClick: () => actions.back() }),
          button({ label: UI.changeGameType, variant: 'quiet', onClick: () => actions.go({ screen: 'gametype' }) }),
          button({ label: UI.changeCategory, variant: 'quiet', onClick: () => actions.go({ screen: 'category' }) })
        ),

        h(
          'div',
          { class: 'g-btnrow-inner' },
          /* Picking an answer moves on by itself (chooseOption), so this button is for a reader who has come back
           * to check an answer and wants to keep it, and for anyone browsing with the arrow keys. On the last question
           * it says Continue rather than naming a step: what follows the questions depends on the game type (How it
           * plays, Brand, ...), and it used to promise Brand while going to How it plays. */
          answered
            ? button({
                label: isLast ? 'Continue' : 'Next',
                variant: 'primary',
                iconName: 'arrow',
                onClick: () => actions.nextQuestion()
              })
            : null
        )
      ],
      { between: true, sticky: true }
    ),

    h(
      'p',
      { class: 'g-meta-line g-small' },
      `${plural(askedCount(data, state), 'answer')} given · ${plural(list.length - askedCount(data, state), 'question')} left`
    )
  );
}

/* A long answer such as "No, puzzles/atmosphere only" is one unbreakable word to the browser, and beside the
 * corner icon on a phone it either ran under the picture or broke mid-word. A break opportunity after each slash
 * lets it wrap where a reader would. */
function breakAfterSlashes(text) {
  return String(text).split('/').flatMap((part, i, all) => (i < all.length - 1 ? [`${part}/`, h('wbr')] : [part]));
}
