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

/** The combinations the reels land on, in the app's own vocabulary. */
const PICKS = [
  { type: 'Racing', flavour: 'Cyberpunk', brand: 'Star Wars' },
  { type: 'Parkour Hunt', flavour: 'Arctic', brand: 'Lego' },
  { type: 'Prop Hunt', flavour: 'Neon', brand: 'Marvel' },
  { type: 'Tycoon', flavour: 'Desert', brand: 'Star Wars' },
  { type: 'Box Fights', flavour: 'Jungle', brand: 'Fortnite' },
  { type: 'Escape', flavour: 'Underwater', brand: 'Lego' },
];

const COLUMNS = ['type', 'flavour', 'brand'];

const ROLL_PER_STRIP = 620;   // ms for the drum to travel one strip while spinning
const STOPS = [760, 1040, 1320];  // each reel stops a beat after the one before
const SETTLE = 460;           // ms for a reel to come to rest

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');

function setupSlot(card) {
  const reels = [...card.querySelectorAll('.reel')];
  const result = card.querySelector('.slot-result');
  if (!reels.length) return;

  // Land on a different combination each time, wrapping rather than repeating,
  // so a run of hovers never looks stuck on one answer.
  let cursor = 0;
  let playing = false;

  /**
   * One cell height in pixels - the unit the roll and the landing are both in.
   *
   * `getPropertyValue` on a custom property comes back as the raw specified
   * token, so this returns '74px' and has to be parsed. It reads the number from
   * the stylesheet rather than hard-coding it, because a value that disagrees
   * with the CSS is a drum landing between two cells.
   */
  const cellPx = () => {
    const raw = getComputedStyle(reels[0]).getPropertyValue('--cell').trim();
    const value = parseFloat(raw);
    return Number.isFinite(value) ? value : 74;
  };

  /** The window shows row 4, so that is the row the landed value goes in. */
  const WINDOW_ROW = 3;

  /**
   * Fill a strip so row 4 - the row the window shows - carries `value`.
   *
   * Only one row is visible at a time, but the cells either side of it are not
   * empty: as the drum turns they are the rows passing through, and a strip of
   * blanks would show white paper for most of the roll. The filler repeats every
   * three rows so the loop reads as an unbroken texture.
   */
  function load(reel, value, filler) {
    [...reel.querySelectorAll('.cell')].forEach((cell, i) => {
      const offset = i - WINDOW_ROW;
      const inWindow = offset === 0;
      cell.textContent = inWindow ? value : filler[Math.abs(offset) % filler.length];
    });
  }

  /** Spin one reel, then bring it to rest on the value already in its window. */
  function spin(reel, strip, stopIn) {
    strip.style.setProperty('--travel', '0px');

    const roll = strip.animate(
      [{ transform: 'translateY(calc(var(--cell) * -3.5))' },
       { transform: 'translateY(calc(var(--cell) * -12.5))' }],
      { duration: ROLL_PER_STRIP, iterations: Infinity, easing: 'linear' }
    );

    setTimeout(() => {
      // Cut the roll wherever it has got to, read that position, and hand it to
      // the landing as its starting frame. Restarting from the strip's resting
      // transform instead is what makes a reel visibly jump backwards at the
      // moment it should be slowing down.
      const where = roll.effect.getComputedTiming().progress;
      const travelled = -3.5 * cellPx() - where * 9 * cellPx();
      roll.cancel();
      strip.style.setProperty('--travel', `${travelled}px`);

      const land = strip.animate(
        [{ transform: `translateY(${travelled}px)` },
         { transform: 'translateY(calc(var(--cell) * -12.5))' }],
        { duration: SETTLE, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }
      );
      return land.finished.then(() => {
        // Drop the animation and the fill together: the strip's own transform is
        // where the landing ended, so this hands back to the stylesheet without
        // moving anything.
        land.cancel();
        strip.style.removeProperty('--travel');
      });
    }, stopIn);
  }

  function play() {
    // A second hover while the reels are already rolling would restart them
    // mid-roll and read as a stutter, so let the current spin finish.
    if (playing || REDUCED.matches) return;
    playing = true;

    const pick = PICKS[cursor % PICKS.length];
    cursor += 1;
    const values = COLUMNS.map((column) => pick[column]);

    const landings = reels.map((reel, i) => {
      const filler = COLUMNS.map((c) => PICKS[cursor % PICKS.length][c]);
      load(reel, values[i], filler);
      reel.classList.add('is-rolling');
      return spin(reel, reel.querySelector('.strip'), STOPS[i]);
    });

    Promise.all(landings).then(() => {
      reels.forEach((reel) => reel.classList.remove('is-rolling'));
      result.textContent = `${pick.type} · ${pick.flavour} · ${pick.brand}`;
      playing = false;
    });
  }

  card.addEventListener('mouseenter', play);
  card.addEventListener('focus', play);
}

document.querySelectorAll('[data-slot]').forEach(setupSlot);
