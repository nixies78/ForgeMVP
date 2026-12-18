/**
 * Shared screen furniture: headings, choice cards, buttons, notices and image slots.
 *
 * Everything here exists because v1 did not have it: it copy-pasted nav and breadcrumb markup into
 * seven render functions, so a change to either meant seven edits (UEFN_GUIDE_V2_HANDOFF.md,
 * Part 7 item 14). One definition per component, used by every screen.
 */

import { h, icon, richText } from '../dom.js';

/* ----------------------------------- headings ----------------------------------- */

/* The document outline is: <h1> the screen's own title (which is also where focus lands after every
 * screen change), <h2> for sections inside a screen, <h3> for a card's title. It was h2/h3/h4 while the
 * hero owned the page's h1; the architecture spec v2 removes the hero, so the screen title is the only
 * h1 in the document again. */

/** The small uppercase label above a title. Metadata, 10/14, bold, tracked out. */
export function eyebrow(value) {
  return h('p', { class: 'g-eyebrow' }, value);
}

/** A screen's main title. Sentence case in Inter, per the architecture spec (v2). */
export function pageTitle(value, options = {}) {
  return h(
    'h1',
    { class: `g-title${options.small ? ' is-compact' : ''}${options.className ? ` ${options.className}` : ''}`, tabindex: '-1', id: options.id || 'screen-title' },
    value
  );
}

/** A section heading inside a screen. */
export function sectionHeading(value, options = {}) {
  return h('h2', { class: `g-section${options.small ? ' is-small' : ''}` }, value);
}

export function cardTitle(value) {
  return h('h3', { class: 'g-cardtitle' }, value);
}

export function lead(value) {
  return h('p', { class: 'g-lead' }, value);
}

export function paragraph(value) {
  return h('p', { class: 'g-body' }, value);
}

/**
 * A link that leaves the app, marked as one.
 *
 * Every external link in the guide opens in a new tab, and a reader who is not told that has the page
 * change under them with no way back but the browser's own button. The mark is the standard one - a box
 * with an arrow leaving it - and it is drawn by `icon()` so it inherits the link's colour and needs no
 * asset and no extra request.
 *
 * `label` is the page's own title, not its address: a bare URL in a list of citations is a thing the
 * reader has to decode before they can decide whether to follow it.
 */
export function externalLink(href, label, className = null) {
  return h(
    'a',
    { href, class: className, target: '_blank', rel: 'noreferrer noopener' },
    label,
    icon('external', 14)
  );
}

/** A breadcrumb line: "Combat › Elimination / Deathmatch · Question 2 of 4".
 *  A crumb is a link exactly when it has somewhere to go; the trail's last item is where the user
 *  already is, so it is text. The trail itself comes from state.js's trailFor(). */
export function crumbs(items) {
  const children = [];
  items.forEach((item, i) => {
    if (i) children.push(h('span', { class: 'g-crumb-sep', 'aria-hidden': 'true' }, '›'));
    if (item.href || item.route) {
      children.push(h('a', { class: 'g-crumb', href: item.href || '#' }, item.label));
    } else {
      children.push(h('span', { class: 'g-crumb is-current' }, item.label));
    }
  });
  return h('nav', { class: 'g-crumbs', 'aria-label': 'Breadcrumb' }, ...children);
}

/* ----------------------------------- buttons ----------------------------------- */

const VARIANTS = {
  primary: 'g-btn g-btn-primary',
  secondary: 'g-btn g-btn-secondary',
  quiet: 'g-btn g-btn-quiet',
  alert: 'g-btn g-btn-alert'
};

/**
 * A button. Renders as an <a> when given `href`, so links stay links: right-clickable, shareable,
 * and correct for keyboard and screen-reader users.
 *
 * `iconOnly` hides the label rather than dropping it, so the control keeps the same accessible name
 * and tooltip as the labelled version and only the pixels change. It is a presentation flag, not a
 * second kind of button.
 *
 * `isFinal` marks the action that closes the step - the one the screen is actually for. It is a state
 * rather than a variant, so it can sit on any of them, and there is one a screen: guide.css gives it a
 * glow so the marker is legible with no pointer over it. A screen that changes what its last step is
 * (the sign-off panel signs, and then the design is finished and the next thing is the build) moves the
 * marker to whatever now closes it, rather than showing two.
 */
export function button({
  label,
  onClick,
  variant = 'secondary',
  iconName = null,
  href = null,
  disabled = false,
  title = null,
  type = 'button',
  iconOnly = false,
  isFinal = false
}) {
  const content = [];
  if (iconName && iconName === 'arrowLeft') content.push(icon(iconName, 16));
  /* The label span carries `g-btn-label` when it is visible, so a page can restyle or clip it (the saved
   * games turn Rename and Delete into icon-only controls on a phone by clipping this span) while `g-sr-only`
   * keeps the accessible name for a genuinely icon-only button. The two are never set together. */
  content.push(h('span', { class: iconOnly ? 'g-sr-only' : 'g-btn-label' }, label));
  if (iconName && iconName !== 'arrowLeft') content.push(icon(iconName, 16));

  const props = {
    class: `${VARIANTS[variant] || VARIANTS.secondary}${isFinal ? ' is-final' : ''}${disabled ? ' is-disabled' : ''}${iconOnly ? ' is-icononly' : ''}`,
    title: title || (iconOnly ? label : null)
  };
  if (href && !disabled) {
    const a = h('a', { ...props, href }, ...content);
    if (onClick) a.addEventListener('click', onClick);
    return a;
  }
  const el = h('button', { ...props, type, disabled }, ...content);
  /* The listener goes on whether or not the control starts disabled. A native disabled button does not
   * dispatch clicks, so the attribute is the gate — and a control that is enabled later (Start Building
   * is gated on the field having a name, Save on the name having changed) has to already have somewhere
   * for its click to land. Attaching only when it starts enabled is how a button enables itself and
   * then does nothing at all, which is what Start Building did for anyone who named a game without
   * saving first. */
  if (onClick) {
    el.addEventListener('click', (event) => {
      if (el.disabled) return;
      onClick(event);
    });
  }
  return el;
}

/**
 * A row of controls: the screen's actions, or one card's own.
 *
 * `sticky` marks the row as the step's own footer, and the only rows that carry it are the ones that close
 * a step. A step can be several screens tall, and Back and Continue are then below the fold - the reader
 * has to scroll to the end of a page they have already read to find the way on. The row stays at the foot
 * of the window while the screen has content below it, and settles back into its place in the content once
 * the reader reaches the end of it. `position: sticky` is the whole mechanism (see `.g-btnrow.is-sticky` in
 * guide.css, which also covers the two foots built by hand - the name screen's and the setting screen's), so
 * it does no work on a screen that fits without scrolling and none of it is JavaScript.
 *
 * It is opt-in rather than a rule on `.g-btnrow`, because most rows on a screen are not footers: a saved
 * game's Open/Rename/Delete, a document block's controls, a panel's own actions. Pinning those would drag
 * a card's buttons off the card and hold them under the reader's nose for the whole page.
 */
export function buttonRow(children, options = {}) {
  return h('div', { class: `g-btnrow${options.between ? ' is-between' : ''}${options.sticky ? ' is-sticky' : ''}` }, ...children);
}

/* ----------------------------------- choice card ----------------------------------- */

/**
 * A large selectable card, used for design modes, categories and game types.
 *
 * Selection is conveyed by `aria-pressed` plus a text marker, never by colour alone — the palette
 * has a single accent and status colour-coding is exactly what the accessibility pass is removing.
 */
export function choice({ label, description, meta, badges = [], art = null, icon = null, onSelect, selected = false, disabled = false, as = 'button', href = null }) {
  /* Badges may arrive as descriptors or as ready-made chips, depending on whether the caller needed
   * to compute anything. Normalising here is what stops a chip being wrapped in a second, empty chip —
   * which renders as a blank pill and looks like a CSS bug. */
  const badgeNodes = badges.map((badge) => (badge instanceof Node ? badge : badgeChip(badge)));

  const children = [
    /* An optional cover, first in the card. Normally a picture: `art.src` is rendered as an image, with the alt
     * left empty unless a caller supplies one, because these pictures illustrate the thing the card already
     * names in its own heading and describing them again would only make a screen reader say it twice. They are
     * lazy and async-decoded, so a three-card screen does not block on artwork.
     *
     * `art.node` is for a cover that is built rather than loaded - the home screen's three interactive
     * miniatures - and renders instead of the image. Callers pass whichever they have: the photograph is the
     * fallback layer INSIDE the miniature's band, not a second cover, so a card never shows both.
     *
     * The band always carries `g-choice-art`. Whether it is also POSITIONED depends on what is inside it: a
     * built cover positions its own box absolutely against the band, and a band with no `position` is not a
     * containing block - the cover then resolves against whichever ancestor upstream happens to be positioned,
     * which on the real home screen is `.sh-app`, and stretches across the page. An <img> is normal flow and
     * never noticed, which is why the cover classes are decided here rather than left to the caller: the code
     * that mounts a built cover adds `is-positioned` in the same breath as it inserts the node. */
    art ? h('span', { class: 'g-choice-art' },
      art.node || h('img', { src: art.src, alt: art.alt || '', loading: 'lazy', decoding: 'async' })
    ) : null,
    /* An optional corner icon (choice-icon.js): a node the caller built, pinned to the top-right corner. */
    icon,
    h('span', { class: 'g-choice-head' },
      cardTitle(label),
      selected ? h('span', { class: 'g-choice-marker' }, '✓ Selected') : null
    ),
    description ? h('p', { class: 'g-choice-desc' }, richText(description)) : null,
    badgeNodes.length || meta ? h('span', { class: 'g-choice-foot' }, ...badgeNodes, meta ? h('span', { class: 'g-choice-meta' }, meta) : null) : null
  ];

  const props = {
    class: `g-choice${selected ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}`,
    type: 'button'
  };
  if (as === 'a' && href) {
    const a = h('a', { ...props, href, role: 'button' }, ...children);
    if (onSelect && !disabled) a.addEventListener('click', onSelect);
    return a;
  }
  const el = h('button', { ...props, disabled, 'aria-pressed': selected ? 'true' : 'false' }, ...children);
  if (onSelect && !disabled) el.addEventListener('click', onSelect);
  return el;
}

/** A small status chip: "Draft", "Basics only", "Researched". */
export function badgeChip({ text, tone = 'neutral', title = null }) {
  return h('span', { class: `g-badge g-badge-${tone}`, title }, text);
}

/* ----------------------------------- notices ----------------------------------- */

/** The session's one message slot, rendered the same way on every screen. */
export function noticeBox(notice, onDismiss) {
  if (!notice) return null;
  return h(
    'div',
    { class: `g-notice g-notice-${notice.tone || 'info'}`, role: notice.tone === 'warn' ? 'alert' : 'status' },
    h('p', { class: 'g-notice-text' }, richText(notice.text)),
    onDismiss ? button({ label: 'Dismiss', variant: 'quiet', onClick: onDismiss }) : null
  );
}

/* ----------------------------------- images ----------------------------------- */

/**
 * An image slot that degrades to a self-explaining placeholder.
 *
 * Images are convention-based, not configured: drop a correctly named file in the right folder and
 * it appears, with no code change. When it is missing the placeholder names the exact path and the
 * size the asset should be, so a non-technical contributor knows what to supply. The brief calls this
 * one of the genuinely good ideas in v1, so it is kept.
 */
export function imageSlot({ src, alt, spec, className = '', ratio = null, label = null, compact = false }) {
  const wrap = h('div', { class: `g-imgslot ${className}`.trim() });
  if (ratio) wrap.style.aspectRatio = ratio;

  const img = h('img', { src, alt, class: 'g-img', loading: 'lazy', decoding: 'async' });
  img.addEventListener('load', () => wrap.classList.add('is-loaded'));
  img.addEventListener(
    'error',
    () => {
      wrap.classList.remove('is-loaded');
      wrap.classList.add('is-missing');
      img.remove();
      if (!wrap.querySelector('.g-imgfallback')) wrap.append(fallback());
    },
    { once: true }
  );

  function fallback() {
    /* A 64 px tile cannot hold a file path and a size spec, and trying to made a wall of single
     * letters. Small slots get a monogram plus the same information as a tooltip; large slots get the
     * full, readable instruction. */
    if (compact) {
      return h(
        'div',
        { class: 'g-imgfallback is-compact', title: `${src} — needs ${spec || 'an image'}` },
        h('span', { class: 'g-imgfallback-mark' }, monogram(label || src)),
        h('span', { class: 'g-imgfallback-spec' }, 'no art')
      );
    }
    return h(
      'div',
      { class: 'g-imgfallback' },
      label ? h('span', { class: 'g-imgfallback-label' }, label) : null,
      h('code', { class: 'g-imgfallback-path' }, src),
      spec ? h('span', { class: 'g-imgfallback-spec' }, `Needs ${spec}`) : null
    );
  }

  wrap.append(img);
  return wrap;
}

/** "Star Wars" → "SW", "Original (No Brand Template)" → "ON". Used only for a missing tile logo. */
function monogram(value) {
  const words = String(value || '?')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  return (words.slice(0, 2).map((w) => w[0]).join('') || '?').toUpperCase();
}

/* ----------------------------------- misc ----------------------------------- */

/**
 * A titled block: card surface, optional right-hand slot for a badge or action.
 *
 * `heading` takes a node when the title is the screen's own <h1> (the question screen and the
 * walkthrough do this), because focus lands on the h1 after every screen change and a screen with no
 * h1 leaves a keyboard user at the top of the document.
 *
 * `collapsible` renders the panel as a native `<details>` instead of a `<section>`. The open/closed
 * state, the keyboard handling and the announcement all come from the platform, rather than from a click
 * handler plus an `aria-expanded` that has to be kept in step with a class. `open` decides how it starts.
 *
 * A `<summary>` may hold heading content and phrasing content only, which is why the collapsible head is
 * assembled from a `<span>` and the title's own heading and not from the `<div>` and `<p>` the section
 * version uses: a paragraph inside a summary is invalid, and the eyebrow is a paragraph everywhere else.
 */
export function panel({
  title,
  eyebrowText,
  heading = null,
  children,
  actions = null,
  className = '',
  collapsible = false,
  open = false
}) {
  const headingNode = heading || (title ? cardTitle(title) : null);
  const hasHead = Boolean(title || eyebrowText || actions || heading);

  if (collapsible) {
    return h(
      'details',
      { class: `g-panel g-disclosure ${className}`.trim(), open: open || null },
      hasHead
        ? h(
            'summary',
            { class: 'g-panel-head g-disclosure-head' },
            title || eyebrowText || heading
              ? h(
                  'span',
                  { class: 'g-disclosure-headtext' },
                  eyebrowText ? h('span', { class: 'g-eyebrow' }, eyebrowText) : null,
                  headingNode
                )
              : null,
            actions ? h('div', { class: 'g-panel-actions' }, ...actions) : null
          )
        : null,
      h('div', { class: 'g-disclosure-body' }, ...children)
    );
  }

  return h(
    'section',
    { class: `g-panel ${className}`.trim() },
    hasHead
      ? h(
          'header',
          { class: 'g-panel-head' },
          h('div', {}, eyebrowText ? eyebrow(eyebrowText) : null, headingNode),
          actions ? h('div', { class: 'g-panel-actions' }, ...actions) : null
        )
      : null,
    ...children
  );
}
