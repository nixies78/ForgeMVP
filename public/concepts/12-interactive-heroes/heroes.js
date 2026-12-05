/* ============================================================================
   Concept 12 - interactive heroes

   The questionnaire and the chat are animated entirely in CSS: the card carries
   `:hover` and `:focus-visible` and the keyframes hang off those. That is the
   cheapest mechanism available and it is why they survive this file failing to
   load - the stage then just sits at its finished state.

   The reels need script, because which value lands in the window has to be
   decided somewhere and the result text has to agree with it.

   There is no key handling anywhere on this page: no A/B/C shortcuts, and
   nothing inside a stage takes focus. Every control in a stage is tabindex="-1"
   and aria-hidden="true" in the markup, and this file only ever listens on the
   card itself.
   ========================================================================= */

/**
 * What may appear on each reel, as a slug and the word it stands for.
 *
 * These are ART, not words: each reel shows the picture for its value, and the
 * pictures live in the shared library at concepts/_media/randomiser. That library is
 * the authority on what exists, so the entries here are drawn from it rather than
 * invented - a value with no picture is an empty window on the landing.
 *
 * The slugs are the SAME three families the library is organised into (game types,
 * flavours, brands), so the reel and the library stay in step: adding a picture to
 * the library is all it takes to make one available here.
 *
 * Five a reel. The words are kept because they are the alt text and the fallback: if
 * a picture fails to arrive, the cell shows the word rather than an empty drum.
 */
/* Where the pictures live, as a path relative to THE PAGE - not to this file. The
   script is inlined into index.html, so its fetches resolve against the document's own
   URL: from concepts/12-interactive-heroes/index.html, `../_media/randomiser/` is
   concepts/_media/randomiser/. A path written as if from the script's own folder went
   three levels too far up and 404'd every picture. */
const ART_ROOT = '../_media/randomiser/';

const REELS = {
  type: [
    { slug: 'racing', word: 'Racing' },
    { slug: 'parkour-obby', word: 'Parkour' },
    { slug: 'prop-hunt', word: 'Prop Hunt' },
    { slug: 'box-fight', word: 'Box Fights' },
    { slug: 'escape-room', word: 'Escape' },
  ],
  flavour: [
    { slug: 'neon-city', word: 'Neon' },
    { slug: 'arctic', word: 'Arctic' },
    { slug: 'jungle', word: 'Jungle' },
    { slug: 'underwater', word: 'Underwater' },
    { slug: 'wild-west', word: 'Wild West' },
  ],
  brand: [
    { slug: 'star-wars', word: 'Star Wars' },
    { slug: 'lego', word: 'Lego' },
    { slug: 'tmnt', word: 'TMNT' },
    { slug: 'squid-game', word: 'Squid Game' },
    { slug: 'fall-guys', word: 'Fall Guys' },
  ],
};

/** Which folder under the art root each column's pictures live in. */
const ART_FOLDER = { type: 'game-types', flavour: 'flavours', brand: 'brands' };

const COLUMNS = ['type', 'flavour', 'brand'];

/* A spin short enough to be over before it outstays its welcome: the drum travels a
   strip every 170ms and the three stop 120ms apart, so the whole thing is done in
   1.2s. It was 380/320/520 - two and a quarter seconds - which is a long time to hold
   a pointer still on a card you are only looking at. */
const ROLL_PER_STRIP = 170;   // ms for the drum to travel one strip while spinning
const STOPS = [520, 640, 760];  // each reel stops a beat after the one before
const SETTLE = 300;           // ms for a reel to come to rest

/** The row the window shows, zero-based. */
const ROWS = 9;
const WINDOW_ROW = 2;

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');

function setupSlot(card) {
  const reels = [...card.querySelectorAll('.reel')];
  if (!reels.length) return;

  /**
   * Which entry each reel lands on, and how far through the list this run is.
   *
   * The starting index is drawn ONCE per page load and every hover advances it by
   * one, so the same hover twice running gives two different combinations - which is
   * what makes the reels worth watching - but nothing is redrawn or measured per
   * frame. It also means the first hover cannot land on the combination already in
   * the windows, which is what made the very first version look broken.
   */
  const start = Math.floor(Math.random() * REELS.type.length);
  let step = 0;

  const entryFor = (column, n) => {
    const list = REELS[column];
    return list[(start + n) % list.length];
  };

  let playing = false;

  /**
   * One cell height in pixels, measured and written back as `--cell`.
   *
   * The cells are square and sized by the column's width, which is a share of the card,
   * so a fixed number cannot be known here and must not be assumed: the reels used to
   * carry `--cell: 136px` and a matching column width, and in a 360px card that row was
   * wider than the band and ran out over the card on both sides.
   *
   * Measuring also keeps the two in step for free. The strip's travel, the resting
   * transform and the landing are all whole numbers of cells, so a value that disagrees
   * with the cell's real height lands the drum between two values - and a measured
   * height cannot disagree.
   *
   * It is written to the CONTAINER the reels sit in, so all three strips inherit it.
   * Writing it to `reels[0]` - which is the first REEL, not the container, whatever this
   * comment used to claim - set the variable on one drum only. The other two fell back
   * to the stylesheet's 88px while their cells were 87px, so their strip was a pixel
   * taller than the cell inside it and their drums rested about two pixels out of
   * register with their own windows. It survived every test that asked only whether the
   * right value landed, because it did.
   *
   * A rect is 0 for an element that is not laid out yet, so a zero means "not
   * measurable" and the previous value is left alone rather than collapsing the drum.
   */
  const cellPx = () => {
    const container = reels[0].parentElement;
    const measured = reels[0].querySelector('.cell')?.getBoundingClientRect().height;
    if (measured && Number.isFinite(measured) && measured > 0) {
      if (container) container.style.setProperty('--cell', `${measured}px`);
      return measured;
    }
    const fallback = parseFloat(getComputedStyle(reels[0]).getPropertyValue('--cell'));
    return Number.isFinite(fallback) && fallback > 0 ? fallback : 88;
  };

  /**
   * The picture for one value.
   *
   * Built as an <img> with the word as its alt, so a picture that never arrives
   * degrades to the word it stands for rather than to an empty window - which is the
   * state the markup already carries, since every cell is written out with its word
   * in it.
   */
  function picture(folder, entry) {
    const img = document.createElement('img');
    img.src = `${ART_ROOT}${folder}/${entry.slug}.webp`;
    img.alt = entry.word;
    img.loading = 'eager';
    img.decoding = 'async';
    return img;
  }

  /**
   * Fill a strip so the window row carries `value`.
   *
   * The rows either side of the window take the NEXT entry in that reel's own list,
   * so what passes through the drum while it turns is the vocabulary the reel is
   * actually made of, rather than filler that appears nowhere.
   *
   * The word is derived from the same entry as the picture, so a cell cannot end up
   * showing one value's art with another value's alt text - which is what the markup's
   * hand-written placeholders did the moment the vocabulary changed.
   *
   * `replaceChildren` rather than assigning `textContent`: the cells hold an <img>
   * now, and `textContent` would leave the picture in place and append the word beside
   * it.
   */
  function load(reel, folder, value, next) {
    [...reel.querySelectorAll('.cell')].forEach((cell, i) => {
      const offset = i - WINDOW_ROW;
      const entry = offset === 0 ? value : next[Math.abs(offset) % next.length];
      const img = picture(folder, entry);
      cell.replaceChildren(img);
    });
  }

  /**
   * Spin one reel, then bring it to rest on the value already in its window.
   *
   * The roll is one strip of travel repeated forever, and the strip is nine cells,
   * so every position the drum can reach is inside the strip: the roll wraps from
   * the bottom of the ninth cell to the top of the first and the eye cannot see
   * the seam. That is what keeps the drum dense without painting blank paper.
   */
  function spin(reel, strip, stopIn, cell) {
    strip.style.setProperty('--travel', '0px');

    const cells = cell * ROWS;
    const roll = strip.animate(
      [{ transform: `translateY(${-WINDOW_ROW * cell}px)` },
       { transform: `translateY(${-WINDOW_ROW * cell - cells}px)` }],
      { duration: ROLL_PER_STRIP, iterations: Infinity, easing: 'linear' }
    );

    /* The promise has to be RETURNED. The first version called setTimeout and returned
       nothing, so it resolved the instant the roll was started rather than when the
       reel came to rest: `Promise.all` then fired immediately and cleared `is-rolling`
       and `playing` milliseconds into a one-second spin. The reels still looked right,
       which is why it went unnoticed - but `playing` was not a lock at all, so a
       second hover mid-spin restarted the reels, and anything measuring the spin by
       `is-rolling` measured nothing. */
    return new Promise((resolve) => {
      setTimeout(() => {
        // Cut the roll wherever it has got to and hand that position to the landing
        // as its starting frame. Restarting from the resting transform instead is
        // what makes a reel visibly jump backwards at the moment it should be
        // slowing down.
        const progress = roll.effect.getComputedTiming().progress;
        const travelled = -WINDOW_ROW * cell - (progress * cells);
        roll.cancel();
        strip.style.setProperty('--travel', `${travelled}px`);

        const land = strip.animate(
          [{ transform: `translateY(${travelled}px)` },
           { transform: `translateY(${-WINDOW_ROW * cell - cells}px)` }],
          { duration: SETTLE, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
        );
        land.finished.then(() => {
          // Drop the animation and the fill together: the strip's own transform is
          // where the landing ended, so this hands back to the stylesheet without
          // moving anything.
          land.cancel();
          strip.style.removeProperty('--travel');
          resolve();
        });
      }, stopIn);
    });
  }

  function play() {
    // A second hover while the reels are already rolling would restart them mid-roll
    // and read as a stutter, so let the current spin finish.
    if (playing || REDUCED.matches) return;
    playing = true;

    const values = COLUMNS.map((column) => entryFor(column, step));
    const next = COLUMNS.map((column) => [entryFor(column, step + 1)]);
    step += 1;

    /* Measured once for the whole spin and passed to each reel, so all three drums
       travel in the same units even if the card is resized mid-spin. */
    const cell = cellPx();

    const landings = reels.map((reel, i) => {
      load(reel, ART_FOLDER[COLUMNS[i]], values[i], next[i]);
      reel.classList.add('is-rolling');
      return spin(reel, reel.querySelector('.strip'), STOPS[i], cell);
    });

    Promise.all(landings).then(() => {
      reels.forEach((reel) => reel.classList.remove('is-rolling'));
      playing = false;
    }).catch((error) => {
      /* The reels are decoration. If one fails the card has to stay usable, so the
         card is released instead of being left locked with `playing` stuck true -
         which is what would make every later hover do nothing. */
      console.warn('the reels could not finish their roll', error);
      reels.forEach((reel) => reel.classList.remove('is-rolling'));
      playing = false;
    });
  }

  card.addEventListener('mouseenter', play);
  card.addEventListener('focus', play);

  /* Set `--cell` now as well as at each spin, so the window shows its value from the
     first paint. The resting transform positions the strip by two cells, and with no
     measured `--cell` yet it falls back to a guess - which put the value slightly high
     or low in the window until the first hover. Two frames, because the drum has to
     have been laid out before its cell has a height to read. */
  requestAnimationFrame(() => requestAnimationFrame(() => {
    cellPx();
    window.addEventListener('resize', cellPx, { passive: true });
  }));
}

/**
 * Play a miniature's sequence once, from the beginning.
 *
 * Removing the class, forcing a reflow and adding it back is how a CSS sequence is
 * restarted: taking the class off and putting it straight back in the same frame is
 * no change at all as far as the engine is concerned, so the animation would not
 * re-run on a second hover. Reading `offsetWidth` between the two forces a style
 * recalculation and makes the second add a real change. Concept 6 replays its chat
 * the same way - but it only ever replays it on hover, never at load, which is the
 * case that was failing here.
 *
 * `fromLoad` waits two frames before starting. On the first load the class is added
 * in the same task as the markup being parsed, and the animation then begins from a
 * page that has never been painted - which is what made the sequence play once and
 * then refuse to play again on reload. Two frames guarantee the page has painted, so
 * the animation is starting from a state the engine has actually committed.
 *
 * The sequences run ONCE. They are not loops: a loop restarts the conversation while
 * the pointer is still resting on the card, and the point of a miniature is to show
 * what the thing does, not to keep doing it.
 */
function replay(el, fromLoad) {
  const start = () => {
    el.classList.remove('play');
    void el.offsetWidth;
    el.classList.add('play');
  };
  if (fromLoad) requestAnimationFrame(() => requestAnimationFrame(start));
  else start();
}

/** The chat: three messages in sequence, at concept 6's delays. */
function setupChat(card) {
  const chat = card.querySelector('.chat');
  if (!chat) return;

  const restart = () => replay(chat);
  card.addEventListener('mouseenter', restart);
  card.addEventListener('focus', restart);

  /* Play it once on load as well, so the sequence is not something the visitor has
     to discover by accident - the first thing on screen is the conversation
     arriving. After that every hover replays it from the top. */
  replay(chat, true);
}

/**
 * Break each typed reply into one span per character so it can be written in.
 *
 * A character at a time, as asked: a per-word reveal reads as a handful of words
 * appearing at once, which is not the same as text being written. Each character
 * gets its own turn through the `--ty` custom property and the stylesheet turns
 * that into a delay.
 *
 * The text is written out in the markup and only re-arranged here, so with script
 * disabled the reply is still there to be read - the characters simply never get
 * their animation, and they stay visible.
 *
 * Spaces get a span of their own rather than being dropped between spans, so the
 * line still breaks at spaces and the timing does not jump at the end of a word.
 */
function splitReply() {
  document.querySelectorAll('[data-typed]').forEach((el) => {
    const characters = [...el.textContent.trim()];
    el.textContent = '';
    characters.forEach((character, i) => {
      const span = document.createElement('span');
      span.className = 'c';
      span.style.setProperty('--ty', i);
      // a space inside a span collapses, so a non-breaking space holds the word gap
      span.textContent = character === ' ' ? '\u00a0' : character;
      el.append(span);
    });
  });
}

/* Started immediately rather than from a DOMContentLoaded listener, because this
   script is inlined at the end of the body: everything above it is already parsed, so
   there is nothing to wait for, and waiting would only add a beat before the chat
   starts.
   No `export` and no `import` anywhere in this file. It is inlined into the page as a
   classic script, because a module script is blocked by the browser when the page is
   opened over file:// - which is how the page was being read when the chat appeared
   and then vanished and the reels did nothing. */
(() => {
  // the <html class="no-script"> fallback comes off now that the script is running
  document.documentElement.classList.remove('no-script');

  splitReply();
  document.querySelectorAll('.card').forEach(setupChat);
  document.querySelectorAll('[data-slot]').forEach(setupSlot);
})();
