/**
 * The home screen's three interactive heroes.
 *
 * Each of the three ways in carries a miniature of what it does rather than a photograph of a metaphor:
 * a questionnaire whose answer ticks through, three reels that spin, and a conversation that arrives a
 * message at a time. The behaviour and the numbers were worked out on `public/concepts/12-interactive-heroes`
 * and this is that miniature ported onto the real cards, so the two can be compared side by side.
 *
 * Three rules carry over from the concept and matter here:
 *
 *   - **Nothing inside a miniature is a control.** The card is the button. Everything built here is
 *     `aria-hidden` and `tabindex="-1"`, sits behind `pointer-events: none`, and no event is ever attached to
 *     anything but the card itself. The behaviour that matters is driven by `:hover`/`:focus-visible` on the
 *     card through one class, which is also what keeps the miniature honest for a keyboard.
 *   - **Nothing plays on load.** The owner's decision: a page visited repeatedly should be quiet until the
 *     pointer or the keyboard asks a card to answer. So the class is only ever added on interaction.
 *   - **The photograph is the fallback, not the design.** Each miniature is built with the card's existing
 *     picture behind it. If the miniature is never built - no script, an older browser, an error - the card
 *     shows the photograph it always did rather than an empty band.
 *
 * The reels are the only part that needs script, because which value lands in the window has to be decided
 * somewhere. The questionnaire ticks and the chat sequence are pure CSS keyframes hung off the card's class.
 */

/* What may appear on each reel, as ART rather than words.
 *
 * Each entry is a slug into the shared picture library at `concepts/_media/randomiser`, the same library the
 * randomiser concepts draw from, and the word it stands for. The library is the authority on what exists, so the
 * entries are taken from it rather than invented: a slug with no picture is an empty window on the landing.
 *
 * The word is kept because it is the picture's alt text and its fallback. A picture that never arrives then
 * degrades to the value it stood for rather than to a blank drum.
 *
 * Five a reel, and the three families the library is organised into are the three reels: flavours, game types and
 * brands. */
const ART_ROOT = 'concepts/_media/randomiser/';

const REELS = {
  flavour: [
    { slug: 'neon-city', word: 'Neon' },
    { slug: 'arctic', word: 'Arctic' },
    { slug: 'jungle', word: 'Jungle' },
    { slug: 'underwater', word: 'Underwater' },
    { slug: 'wild-west', word: 'Wild West' }
  ],
  type: [
    { slug: 'racing', word: 'Racing' },
    { slug: 'parkour-obby', word: 'Parkour' },
    { slug: 'prop-hunt', word: 'Prop Hunt' },
    { slug: 'box-fight', word: 'Box Fights' },
    { slug: 'escape-room', word: 'Escape' }
  ],
  brand: [
    { slug: 'star-wars', word: 'Star Wars' },
    { slug: 'lego', word: 'Lego' },
    { slug: 'tmnt', word: 'TMNT' },
    { slug: 'squid-game', word: 'Squid Game' },
    { slug: 'fall-guys', word: 'Fall Guys' }
  ]
};

/** Which folder under the art root each column's pictures live in. */
const ART_FOLDER = { flavour: 'flavours', type: 'game-types', brand: 'brands' };

/** The order the reels read in, left to right. */
const COLUMNS = ['flavour', 'type', 'brand'];

/* A spin short enough to be over before it outstays its welcome: the drum travels a strip every 170ms and
 * the three stop 120ms apart, so the whole thing is done in about 1.05s. */
const ROLL_PER_STRIP = 170; // ms for the drum to travel one strip while spinning
const STOPS = [520, 640, 760]; // each reel stops a beat after the one before
const SETTLE = 300; // ms for a reel to come to rest

/** Nine cells a strip; the window shows row 2. */
const ROWS = 9;
const WINDOW_ROW = 2;

const REDUCED = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

/* ----------------------------------- building blocks ----------------------------------- */

function span(className, text) {
  const el = document.createElement('span');
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/**
 * A cell's picture, with the value it stands for as its alt text.
 *
 * `replaceChildren` rather than assigning `textContent`: the cell holds an `<img>`, and setting `textContent`
 * beside one leaves the picture in place and appends the word next to it.
 *
 * The cells used to hold words, and this replaced the function that wrote them. The word did not go with it - it
 * is the picture's alt text and its fallback, so a picture that never arrives degrades to the value it stood for
 * rather than to an empty drum.
 *
 * `loading="eager"` because the drum is a strip of pictures that has to be ready to move: a lazily loaded cell is
 * one the roller has already passed by the time its art arrives.
 */
function putPicture(cell, folder, entry) {
  const img = document.createElement('img');
  img.src = `${ART_ROOT}${folder}/${entry.slug}.webp`;
  img.alt = entry.word;
  img.loading = 'eager';
  img.decoding = 'async';
  cell.replaceChildren(img);
}

/** The AI spark, drawn once and reused. Decoration: the words carry the meaning. */
function sparkIcon(size = 14) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'g-hero-spark');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute(
    'd',
    'M12 1.6c.5 4.6 2.3 7.3 4.6 8.7 1.4.8 3.2 1.2 5.8 1.7-2.6.5-4.4.9-5.8 1.7-2.3 1.4-4.1 4.1-4.6 8.7-.5-4.6-2.3-7.3-4.6-8.7-1.4-.8-3.2-1.2-5.8-1.7 2.6-.5 4.4-.9 5.8-1.7 2.3-1.4 4.1-4.1 4.6-8.7Z'
  );
  svg.append(path);
  return svg;
}

/**
 * The stage: a 3/2 band that clips its miniature, with the card's own picture behind it.
 *
 * The picture is set as a CSS background rather than as an <img> so the band does not have to know whether a
 * miniature was built. If one is, it paints over the picture; if none is, the picture is what shows.
 */
function stage(fallbackSrc) {
  const el = span('g-hero-stage');
  if (fallbackSrc) el.style.backgroundImage = `url("${String(fallbackSrc).replace(/"/g, '%22')}")`;
  return el;
}

/* ----------------------------------- the questionnaire ----------------------------------- */

/**
 * The questionnaire: one question and three answers, with the tick cycling through them.
 *
 * The tick and the option's highlight are in the SAME keyframes on purpose. They were animated separately
 * once, with different delays, and all three answers sat ticked at once - three answers to a question that
 * takes one.
 */
function buildQuestionnaire() {
  const root = span('g-hero-q');
  root.append(span('g-hero-q-title', 'How do players win?'));

  [
    ['A', 'Last one standing'],
    ['B', 'Most points'],
    ['C', 'First to the finish']
  ].forEach(([letter, label]) => {
    const opt = span('g-hero-opt');
    opt.append(span('g-hero-key', letter), span('g-hero-opt-label', label), span('g-hero-tick', '✓'));
    root.append(opt);
  });

  return root;
}

/* ----------------------------------- the reels ----------------------------------- */

/**
 * The reels: three drums in a cabinet, with no lever and no button. They spin because the card is hovered, and
 * which value lands is decided by script.
 */
function buildReels(root) {
  const node = span('g-hero-reels');
  const drums = [];

  COLUMNS.forEach((column) => {
    const reel = span('g-hero-reel');
    const strip = span('g-hero-strip');
    for (let i = 0; i < ROWS; i += 1) strip.append(span('g-hero-cell'));
    reel.append(strip);
    node.append(reel);
    drums.push({ reel, strip, column });
  });

  root.append(node);
  return drums;
}

/**
 * Wire the reels up.
 *
 * Everything in here is scoped to one card, so the three cards on the home screen cannot interfere with each
 * other, and the only listeners are on the card itself.
 */
function wireReels(card, drums) {
  if (!drums.length) return;

  /* The starting index is drawn ONCE per page load and every hover advances it by one, so the same hover
   * twice running gives two different combinations - which is what makes the reels worth watching - but
   * nothing is redrawn or measured per frame. */
  const start = Math.floor(Math.random() * REELS.flavour.length);
  let step = 0;
  let playing = false;

  /* Set `--g-hero-cell` from the measured cell as soon as the card is laid out, not only at the next spin. The
   * resting transform positions the strip by two cells, so without a measured value the window shows its value
   * slightly high or low until the first hover. Two frames, because the card has to have been placed before its
   * cell has a height to read at all - and when it is built it may not be in the document yet. */
  requestAnimationFrame(() => requestAnimationFrame(() => {
    cellPx();
    window.addEventListener('resize', cellPx, { passive: true });
  }));

  const entryFor = (column, n) => {
    const list = REELS[column];
    return list[(start + n) % list.length];
  };

  /**
   * One cell's height in pixels, measured and written back as `--g-hero-cell`.
   *
   * The cells are square and sized by the column's width, which is a share of the card, so a fixed number cannot
   * be known here and must not be assumed: the reels used to carry `--g-hero-cell: 96px` and matching 68px
   * columns, and in a 360px card a row of fixed columns runs out over the card's own edges.
   *
   * Measuring also keeps the two in step for free. The strip's travel, the resting transform and the landing are
   * all whole numbers of cells, so a value that disagrees with the cell's real height lands the drum between two
   * values - and a measured height cannot disagree.
   *
   * The number is NOT rounded, and that matters here. Three column shares of a 315.33px strip are 93.109375px
   * each, so the pitch is fractional; `offsetTop` reported a flat 93 for every cell, and a `--g-hero-cell` of 93
   * then disagreed with the layout by 0.11px per cell - about 1.2px by the ninth cell. The drums still turned and
   * still landed on the right picture, so it showed up only as a window out of register by about two pixels.
   * `getBoundingClientRect().height` keeps the fraction, and the `var(--g-hero-cell, ...)` fallback supplies the
   * 88px for the one frame before the card has been laid out.
   *
   * It is written to the REELS container rather than to one reel, because it is the strip inside each reel that
   * reads it through the variables it inherits.
   *
   * A rect is 0 for an element that is not laid out yet, so a zero means "not measurable" and the previous value
   * is left alone rather than collapsing the drum. That case is real here: the reels are built and wired while
   * the card may still be detached from the document.
   */
  const cellPx = () => {
    const reels = drums[0] && drums[0].reel.parentElement;
    const first = drums[0] && drums[0].strip.firstElementChild;
    const measured = first ? first.getBoundingClientRect().height : 0;
    if (measured && Number.isFinite(measured) && measured > 0) {
      if (reels) reels.style.setProperty('--g-hero-cell', `${measured}px`);
      return measured;
    }
    return 88;
  };

  /**
   * Fill a strip so the window row carries `value`.
   *
   * The rows either side take the NEXT entry in that reel's own list, so what passes through the drum while
   * it turns is the vocabulary the reel is actually made of rather than filler that appears nowhere.
   */
  function load(drum, value, next) {
    const folder = ART_FOLDER[drum.column];
    [...drum.strip.children].forEach((cell, i) => {
      const offset = i - WINDOW_ROW;
      putPicture(cell, folder, offset === 0 ? value : next[Math.abs(offset) % next.length]);
    });
  }

  /**
   * Spin one reel, then bring it to rest on the value already in its window.
   *
   * The roll is one strip of travel repeated forever, and the strip is nine cells, so every position the drum
   * can reach is inside the strip: the roll wraps from the bottom of the ninth cell to the top of the first
   * and the eye cannot see the seam.
   *
   * The promise is RETURNED. An earlier version called setTimeout and returned nothing, so it resolved the
   * instant the roll started rather than when the reel came to rest - `Promise.all` then fired immediately and
   * cleared the rolling class and the lock milliseconds into a one-second spin. The reels still looked right,
   * which is why it went unnoticed.
   */
  function spin(drum, stopIn, cell) {
    const { reel, strip } = drum;
    strip.style.setProperty('--g-hero-travel', '0px');

    const cells = cell * ROWS;
    const roll = strip.animate(
      [
        { transform: `translateY(${-WINDOW_ROW * cell}px)` },
        { transform: `translateY(${-WINDOW_ROW * cell - cells}px)` }
      ],
      { duration: ROLL_PER_STRIP, iterations: Infinity, easing: 'linear' }
    );

    return new Promise((resolve) => {
      setTimeout(() => {
        /* Cut the roll wherever it has got to and hand that position to the landing as its starting frame.
         * Restarting from the resting transform instead is what makes a reel visibly jump backwards at the
         * moment it should be slowing down. */
        const progress = roll.effect.getComputedTiming().progress;
        const travelled = -WINDOW_ROW * cell - progress * cells;
        roll.cancel();
        strip.style.setProperty('--g-hero-travel', `${travelled}px`);

        const land = strip.animate(
          [
            { transform: `translateY(${travelled}px)` },
            { transform: `translateY(${-WINDOW_ROW * cell - cells}px)` }
          ],
          { duration: SETTLE, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
        );

        land.finished.then(() => {
          /* Drop the animation and the fill together: the strip's own transform is where the landing ended, so
           * this hands back to the stylesheet without moving anything. */
          land.cancel();
          strip.style.removeProperty('--g-hero-travel');
          resolve();
        });
      }, stopIn);
    });
  }

  function release() {
    drums.forEach((drum) => drum.reel.classList.remove('is-rolling'));
    playing = false;
  }

  function play() {
    /* A second hover while the reels are already rolling would restart them mid-roll and read as a stutter,
     * so let the current spin finish. */
    if (playing || (REDUCED && REDUCED.matches)) return;
    playing = true;

    const values = COLUMNS.map((column) => entryFor(column, step));
    const next = COLUMNS.map((column) => [entryFor(column, step + 1)]);
    step += 1;

    /* Measured once for the whole spin and passed to each drum, so all three travel in the same units. */
    const cell = cellPx();

    const landings = drums.map((drum, i) => {
      load(drum, values[i], next[i]);
      drum.reel.classList.add('is-rolling');
      return spin(drum, STOPS[i], cell);
    });

    Promise.all(landings).then(release).catch((error) => {
      /* The reels are decoration. If one fails the card has to stay usable, so the lock is released instead of
       * being left stuck on - which is what would make every later hover do nothing. */
      console.warn('the reels could not finish their roll', error);
      release();
    });
  }

  card.addEventListener('mouseenter', play);
  card.addEventListener('focus', play);
}

/* ----------------------------------- the chat ----------------------------------- */

/**
 * The chat: three messages, the third still arriving.
 *
 * The asker's message goes right and carries no typing dots - it is written and sent. The AI's two replies sit
 * on the left, and the third holds only its dots because it has not arrived yet.
 */
function buildChat() {
  const root = span('g-hero-chat');

  root.append(span('g-hero-bubble g-hero-ask', 'A racing map where the city floods every lap'));

  const reply = span('g-hero-bubble g-hero-reply');
  reply.append(sparkIcon(), span('g-hero-said', 'Love it. Solo racers, or teams?'));
  root.append(reply);

  const thinking = span('g-hero-bubble g-hero-reply g-hero-thinking');
  thinking.append(sparkIcon());
  const dots = span('g-hero-dots');
  for (let i = 0; i < 3; i += 1) dots.append(document.createElement('i'));
  thinking.append(dots);
  root.append(thinking);

  const sparkles = span('g-hero-sparkles');
  for (let i = 0; i < 8; i += 1) sparkles.append(span('g-hero-sp'));

  return { root, sparkles };
}

/**
 * Break each typed reply into one span per character so it can be written in.
 *
 * A character at a time, as asked: a per-word reveal reads as a handful of words appearing at once, which is
 * not the same as text being written. Each character gets its own turn through the `--g-hero-ty` custom
 * property and the stylesheet turns that into a delay. The text is written out by `buildChat` and only
 * re-arranged here, so with script disabled the reply is still there to be read.
 */
function splitTyped(root) {
  root.querySelectorAll('.g-hero-said').forEach((el) => {
    const characters = [...el.textContent.trim()];
    el.replaceChildren();
    characters.forEach((character, i) => {
      const node = span('g-hero-c');
      node.style.setProperty('--g-hero-ty', i);
      // a space inside a span collapses, so a non-breaking space holds the word gap
      node.textContent = character === ' ' ? '\u00a0' : character;
      el.append(node);
    });
  });
}

/* ----------------------------------- the miniature, as one thing ----------------------------------- */

/**
 * Build a card's miniature.
 *
 * Returns `{ node, drums }` ready to append, or null when the mode has no miniature - in which case the caller
 * keeps the photograph and nothing else changes. The drums come back beside the node rather than hung off it:
 * a property stapled to a DOM element is invisible to the next reader and impossible to type.
 */
function build(kind, fallbackSrc) {
  const band = stage(fallbackSrc);

  if (kind === 'guided') {
    band.append(buildQuestionnaire());
    return { node: band, drums: null };
  }

  if (kind === 'randomise') {
    const drums = buildReels(band);
    /* Filled before anything is painted, so a window is never empty while the pictures load - and a card whose
     * script never ran at all still shows three values, because this is the same vocabulary the script would
     * land on. */
    COLUMNS.forEach((column, i) => {
      const list = REELS[column];
      [...drums[i].strip.children].forEach((cell, row) => {
        const offset = row - WINDOW_ROW;
        putPicture(cell, ART_FOLDER[column], offset === 0 ? list[0] : list[Math.abs(offset) % list.length]);
      });
    });
    return { node: band, drums };
  }

  if (kind === 'ai_chat') {
    const chat = buildChat();
    splitTyped(chat.root);
    /* Sparkles are behind the chat (z-index 0 against its 1) and reach past it on every side. An earlier pass
     * held them inside the chat column, where they sat on top of the bubbles and read as marks on the words
     * rather than as light in the room. */
    band.append(chat.sparkles, chat.root);
    return { node: band, drums: null };
  }

  return null;
}

/* ----------------------------------- mounting ----------------------------------- */

/**
 * Give every card's miniature its behaviour, and play it on the pointer or the keyboard.
 *
 * Called once per render of the screen. The screen is redrawn wholesale by the app, so this only ever decorates
 * the nodes it is handed and attaches listeners to the cards it is given - nothing here survives a redraw or
 * needs tearing down.
 */
export function mountHomeHeroes(cards) {
  cards.forEach(({ card, kind, fallbackSrc }) => {
    if (!card || !kind || card.querySelector('.g-hero-stage')) return;

    let built = null;
    try {
      built = build(kind, fallbackSrc);
    } catch (error) {
      /* Decoration must never take the screen with it: a card whose miniature could not be built keeps its
       * photograph and stays clickable. */
      console.warn(`the ${kind} miniature could not be built`, error);
      built = null;
    }
    if (!built) return;

    const { node, drums } = built;

    /* The stage goes INSIDE the card's band, not beside it.
     *
     * The band is the 3/2 box the picture used to fill, and it is the miniature's frame: putting the stage in
     * the card instead left `guide.css`'s band empty, grew the card by another band's height, and - because the
     * CSS positions the stage with `.g-choice-art > .g-hero-stage` - left the stage in normal flow with a height
     * of zero. A descendant selector is a claim about where an element lives; if the element lives somewhere
     * else, the rule silently does nothing. */
    const band = card.querySelector('.g-choice-art');
    if (!band) return;
    band.append(node);

    /* The band becomes the miniature's containing block, and its own picture steps aside. The class goes on the
     * BAND because that is what the CSS selects - a class parked on the card produced a rule that matched
     * nothing, which is how the miniature ended up resolving its position against `.sh-app` and stretching
     * across the page. */
    band.classList.add('is-positioned');

    /* The reels are wired here, while the node may still be detached. That is deliberate and safe: the
     * geometry is measured inside the spin, at the moment the pointer arrives, and by then the card has long
     * been in the document. Asking this caller to mount after attaching would buy nothing and would mean the
     * miniature had two entry points instead of one. */
    if (drums) wireReels(card, drums);

    /* The class the keyframes hang off, toggled by the card's own pointer and keyboard state. `mouseenter` says
     * nothing about what to play - the CSS decides that from the class - so this stays a one-line switchboard.
     *
     * Only these two events. There is no key handling in here: Enter and Space on the card are the card's own
     * activation, the browser fires them, and a miniature listening for keys would be a control - which is the
     * one thing nothing inside a miniature is allowed to be. */
    const on = () => card.classList.add('is-playing');
    const off = () => card.classList.remove('is-playing');

    card.addEventListener('mouseenter', on);
    card.addEventListener('mouseleave', off);
    card.addEventListener('focus', on);
    card.addEventListener('blur', off);
  });
}
