/**
 * Screen 9 — Walkthrough: the build steps, with the generated device plan inside step 4.
 *
 * v1's five steps, kept in order, with the beginner-only Basic Navigation step filtered by the
 * experience level. Two things are deliberately not hardcoded any more: the step bodies live in
 * js/guide/content.js rather than inside this render function, and the atmosphere devices come from
 * the role flag in the data instead of an id checked inline.
 */

import { h, frag, plural, richText } from '../dom.js';
import { effectiveLayoutTip } from '../data.js';
import { embedUrl, readLessons, thumbUrl } from '../../course.js';
import { rebuildDevices, universalPolishDevices } from '../resolve.js';
import { UI, WALKTHROUGH_STEPS, WALKTHROUGH_BRAND_LINE, aiTipsFor } from '../content.js';
import { walkthroughSteps } from '../state.js';
import { button, buttonRow, eyebrow, imageSlot, lead, pageTitle, panel, paragraph, sectionHeading } from '../render/ui.js';
import { deviceGroups, notesList, planSummary } from '../render/devices.js';

export function renderWalkthrough(ctx) {
  const { data, state, actions } = ctx;
  const steps = walkthroughSteps(state.experienceLevel, WALKTHROUGH_STEPS);
  const index = Math.min(Math.max(state.stepIndex, 0), steps.length - 1);
  const step = steps[index];
  const type = data.gameTypes[state.gameTypeKey];
  const brand = data.brandsById.get(state.brandKey);
  const next = steps[index + 1];

  return frag(
    eyebrow(`Build · Step ${index + 1} of ${steps.length}`),

    tracker(ctx, steps, index),

    panel({
      heading: pageTitle(step.title, { small: true }),
      className: 'g-panel-step',
      children: [
        videoSlot(step),
        ...step.body.map((line) => paragraph(line)),
        /* Tips for how the creator said they make the logic and the assets (About you). */
        ...aiTipsFor((state.design || {}).logicBy, (state.design || {}).assetsBy, step.id).map((tip) =>
          h('p', { class: 'g-meta-line g-ai-tip' }, h('strong', {}, 'AI option: '), tip)
        ),
        stepConditional(ctx, step, { brand, type })
      ]
    }),

    buttonRow(
      [
        button({ label: UI.back, iconName: 'arrowLeft', onClick: () => actions.back() }),
        h(
          'div',
          { class: 'g-btnrow-inner' },
          button({ label: UI.editGameType, variant: 'quiet', onClick: () => actions.go({ screen: 'gametype' }) }),
          next
            ? button({
                label: `Next: ${next.title}`,
                variant: 'primary',
                iconName: 'arrow',
                onClick: () => actions.go({ screen: 'walkthrough', stepIndex: index + 1 })
              })
            : button({
                label: UI.finish,
                variant: 'primary',
                iconName: 'arrow',
                onClick: () => actions.finishWalkthrough()
              })
        )
      ],
      { between: true, sticky: true }
    )
  );
}

/** The step tracker: done / now / upcoming. State is text as well as styling, never colour alone. */
function tracker(ctx, steps, index) {
  const { actions } = ctx;
  return h(
    'nav',
    { class: 'g-tracker', 'aria-label': 'Build steps' },
    h(
      'ol',
      { class: 'g-tracker-list' },
      ...steps.map((step, i) => {
        const state = i === index ? 'current' : i < index ? 'done' : 'upcoming';
        const marker = state === 'current' ? 'Now' : state === 'done' ? 'Done' : 'Next';
        return h(
          'li',
          { class: `g-tracker-item is-${state}` },
          h(
            'a',
            {
              class: 'g-tracker-link',
              href: `#/walk/${i}`,
              'aria-current': state === 'current' ? 'step' : null,
              on: {
                click: (event) => {
                  event.preventDefault();
                  actions.go({ screen: 'walkthrough', stepIndex: i });
                }
              }
            },
            h('span', { class: 'g-tracker-num' }, String(i + 1)),
            h('span', { class: 'g-tracker-title' }, step.title),
            h('span', { class: 'g-tracker-marker' }, marker)
          )
        );
      })
    )
  );
}

/** The Course lessons (public/data/course.json), read once. An unreadable list is no lessons: every slot says "coming soon". */
let lessonsPromise = null;
function loadLessons() {
  if (!lessonsPromise) {
    lessonsPromise = fetch('data/course.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => readLessons(data))
      .catch(() => []);
  }
  return lessonsPromise;
}

/**
 * A step's video: the same click-to-play YouTube player the Course page uses (a thumbnail first, the player only built
 * on a click, youtube-nocookie), taken from the lesson the step names in content.js. A step with no lesson, or a
 * lesson with no video yet, shows "Video coming soon".
 */
function videoSlot(step) {
  const wrap = h('div', { class: 'g-video g-video-yt' });
  const soon = () => h('div', { class: 'g-video-soon' }, h('span', {}, 'Video coming soon'));
  wrap.append(soon());
  loadLessons().then((lessons) => {
    const lesson = lessons.find((l) => l.id === step.lesson);
    if (!lesson || !lesson.youtube) return;
    const play = h('button', { class: 'g-video-play', type: 'button', 'aria-label': `Play video: ${lesson.title}` });
    play.append(
      h('img', { src: thumbUrl(lesson.youtube), alt: '', loading: 'lazy', decoding: 'async' }),
      h('span', { class: 'g-video-icon' })
    );
    play.addEventListener('click', () => {
      wrap.replaceChildren(
        h('iframe', {
          src: embedUrl(lesson.youtube),
          title: lesson.title,
          allow: 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen',
          allowfullscreen: 'true',
          referrerpolicy: 'strict-origin-when-cross-origin'
        })
      );
    });
    wrap.replaceChildren(play);
  });
  return wrap;
}

/** Step-specific extras: the brand line, the layout tip, the device plan, the polish devices. */
function stepConditional(ctx, step, { brand, type }) {
  const { data, state } = ctx;

  if (step.id === 'create_project') {
    const branded = brand && brand.id !== 'original';
    return h(
      'div',
      { class: 'g-tip' },
      h('strong', {}, 'Template: '),
      branded
        ? WALKTHROUGH_BRAND_LINE.branded(brand.label)
        : WALKTHROUGH_BRAND_LINE.original
    );
  }

  if (step.id === 'block_out') {
    const tip = effectiveLayoutTip(data, state.gameTypeKey);
    return tip ? h('div', { class: 'g-tip' }, h('strong', {}, `For ${type ? type.label : 'this game type'}: `), richText(tip)) : null;
  }

  if (step.id === 'core_devices') {
    const plan = rebuildDevices(data, state.gameTypeKey, state.answers);
    return frag(
      planSummary(plan.counts),
      ...(plan.orphans.length
        ? [
            h(
              'div',
              { class: 'g-notice g-notice-warn', role: 'status' },
              h(
                'p',
                {},
                `${plural(plan.orphans.length, 'setting override')} could not be matched to a device in this list. ` +
                  'That is a data problem worth reporting, not something you did.'
              )
            )
          ]
        : []),
      deviceGroups(plan.coreGroups, {
        emptyText: 'This game type resolves to the category baseline, which has no devices listed yet.'
      }),
      notesList(plan.notes)
    );
  }

  if (step.id === 'look_good') {
    const plan = rebuildDevices(data, state.gameTypeKey, state.answers);
    const polish = plan.polishGroups;
    return frag(
      brand
        ? h(
            'section',
            { class: 'g-brandblock' },
            sectionHeading(`Your ${brand.label} template`, { small: true }),
            paragraph(brand.description),
            h('ul', { class: 'g-list' }, ...(brand.provides || []).map((item) => h('li', {}, richText(item)))),
            brand.caveat ? h('p', { class: 'g-caveat-text' }, richText(brand.caveat)) : null
          )
        : null,
      deviceGroups(polish, { emptyText: '' }),
      h(
        'p',
        { class: 'g-meta-line' },
        'Plus the three atmosphere devices every island gets: ' +
          universalPolishDevices(data)
            .map((d) => d.name)
            .join(', ') +
          '.'
      )
    );
  }

  /* Any step may carry one tip, which is v1's shape for beginner guidance. */
  if (step.tip) return h('div', { class: 'g-tip' }, h('strong', {}, 'Tip: '), step.tip);

  return null;
}
