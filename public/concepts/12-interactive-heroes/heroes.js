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
 * What may appear on each reel. Five entries a reel, each short enough to fit the
 * 68px window: one word, or two that wrap cleanly onto a second line.
 *
 * The reels are independent lists rather than whole combinations, because the window
 * is what it is - "Cyberpunk" and "Underwater" are nine and ten characters and do not
 * fit at this size, however much the drum would like them to. Nine characters is the
 * practical ceiling, so every entry here is inside it.
 */
const REELS = {
  type: ['Racing', 'Parkour', 'Prop Hunt', 'Box Fights', 'Escape'],
  flavour: ['Neon', 'Arctic', 'Desert', 'Jungle', 'Under\nwater'],
  brand: ['Star Wars', 'Lego', 'Marvel', 'Fortnite', 'Indiana'],
};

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
   * One cell height in pixels - the unit the roll and the landing are both in.
   *
   * `getPropertyValue` on a custom property comes back as the raw specified token, so
   * this returns '96px' and has to be parsed. It reads the number from the stylesheet
   * rather than hard-coding it, because a value that disagrees with the CSS is a drum
   * landing between two cells.
   */
  const cellPx = () => {
    const raw = getComputedStyle(reels[0]).getPropertyValue('--cell').trim();
    const value = parseFloat(raw);
    return Number.isFinite(value) ? value : 96;
  };

  /**
   * Fill a strip so the window row carries `value`.
   *
   * The rows either side of the window take the NEXT entry in that reel's own list,
   * so what passes through the drum while it turns is the vocabulary the reel is
   * actually made of, rather than filler that appears nowhere.
   *
   * An entry may carry the break it wants as `\n`, which becomes a <br>. That is
   * needed for "Underwater": it is ten characters and does not fit 68px, and
   * `overflow-wrap: anywhere` - the obvious fix - broke it as "Cyberp/unk", mid-word,
   * which reads as a typo rather than as wrapping.
   */
  function load(reel, value, next) {
    [...reel.querySelectorAll('.cell')].forEach((cell, i) => {
      const offset = i - WINDOW_ROW;
      const word = offset === 0 ? value : next[Math.abs(offset) % next.length];
      const lines = String(word).split('\n');
      cell.textContent = lines[0];
      lines.slice(1).forEach((line) => {
        cell.append(document.createElement('br'), document.createTextNode(line));
      });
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
  function spin(reel, strip, stopIn) {
    strip.style.setProperty('--travel', '0px');

    const cells = cellPx() * ROWS;
    const roll = strip.animate(
      [{ transform: `translateY(${-WINDOW_ROW * cellPx()}px)` },
       { transform: `translateY(${-WINDOW_ROW * cellPx() - cells}px)` }],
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
        const travelled = -WINDOW_ROW * cellPx() - (progress * cells);
        roll.cancel();
        strip.style.setProperty('--travel', `${travelled}px`);

        const land = strip.animate(
          [{ transform: `translateY(${travelled}px)` },
           { transform: `translateY(${-WINDOW_ROW * cellPx() - cells}px)` }],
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

    const landings = reels.map((reel, i) => {
      load(reel, values[i], next[i]);
      reel.classList.add('is-rolling');
      return spin(reel, reel.querySelector('.strip'), STOPS[i]);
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
