/**
 * randomiser-tool.js - the page around the reels: the behaviour the 2c family of randomiser tool pages
 * all share.
 *
 * public/js/reel-machine.js is the machine itself - the data, the drums, the locks, the spin, the URL
 * hash. What is left over is everything that belongs to the page AROUND the machine, and that is this
 * file:
 *
 *   - the sound of the machine: the click of the lever, a tick per entry past the glass, the clack of a
 *     reel landing, and the switch that turns the lot off;
 *   - the label fitter, which shrinks a long reel name until it sits in whatever width the page gives
 *     the reel, so a name is never cut;
 *   - the result block: the one-line pitch and the three details under it, written from what the machine
 *     reports;
 *   - the two actions that are not wired up yet, and the copy on the rail's keys.
 *
 * Randomiser 2c (portrait) carries this logic inline in its own page. The designs beside it -
 * randomiser-2c-uefn-editor, randomiser-2c-spotlight, randomiser-2c-cinematic - include this module
 * instead, so that four different-looking pages are provably the same tool wearing four layouts.
 *
 * A page includes it with a module script tag:
 *
 *   <script type="module" src=../../js/randomiser-tool.js></script>
 *
 * The attribute is unquoted in this comment only, so that tests/paths.test.mjs - which reads a quoted src
 * attribute anywhere under public/ as a reference to resolve from disk, and this one is written from a page
 * three folders deep - does not chase a path that is not there from this file's own folder. The pages
 * themselves quote it.
 *
 * A page must also carry these ids and attributes - this is the contract, and the next person needs it.
 * Only the first two are required: every other lookup degrades
 * quietly, so a page is free to drop the second spin button (2c's close section is the only place it
 * lives), the sound switch, the reel counts or the whole result block. A page with no machine on it is
 * left exactly as it was, and so is a second copy of this module on the same page.
 *
 *   #reels                        the drum: [data-reel="f"|"t"|"h"], each holding [data-mount="window"]
 *                                                                                        REQUIRED
 *   #spin                         the spin button; its .btn-label takes the copy                REQUIRED
 *   #spin-again                   the second spin button, at the foot of the page
 *   #unlock-spin                  "Unlock all and spin"
 *   #sound                        the mute switch; this module drives its aria-pressed and its labels
 *   #status                       the machine's status line, and where a load failure is reported
 *   #count-f #count-t #count-h    the size of each reel, counted from the data on load
 *   #result                       the result section: un-hidden on a result, .stale while spinning
 *   #strapline                    the pitch, with the hook split onto a line of its own
 *   #d-type-h #d-type-p           the game type's name, and what it is
 *   #d-under-p                    what that type is built out of
 *   #d-hook-h #d-hook-p           the hook's name, and what it is
 *   #todo-note                    where an action that is not wired up says so
 *   [data-lock]                   the hold keys, given the padlock (tied to a reel by data-lock-for)
 *   [data-todo]                   the actions that are not wired up yet
 *   .item .name                   the label the fitter measures; the machine's renderEntry makes it
 */

import { createMachine, entryImage, PADLOCK } from './reel-machine.js';
import { endSentence } from '../concepts/randomiser-1-slots/randomiser.js';

const $ = (id) => document.getElementById(id);

/* How long each reel turns for, and how many entries a spin passes: the machine's own numbers, passed to
   it below and read by the sound so the ticks land where the entries do. */
const SPIN_MS = { f: 1300, t: 1750, h: 2200 };
const STRIP_STEPS = 14;

/* ---------- the page's contract, and the two ways out of it ----------
   The machine is looked up once, here, because two things need to agree about it: the guard below, and the
   mount. A missing document is not a fault - a module can be imported by a tool with no DOM at all - so
   that case is silent, and only a page that does have a document and does not have the machine hears
   about it. Either way: one line, and nothing else. Nothing here throws. */
const hasDocument = typeof document !== 'undefined';
const root = hasDocument ? $('reels') : null;
const spinBtn = hasDocument ? $('spin') : null;

if (hasDocument && (!root || !spinBtn)) {
  console.warn('[randomiser-tool] this page has no randomiser machine on it: #reels and #spin are both '
    + 'required. Nothing was mounted.');
}

/* `rmTool` on the deck is the mark that this module has already been here. A module can be evaluated
   twice - two script tags, or the same file reached by two different specifiers - and mounting the machine
   twice would build the drums twice and wire the keys to the second copy. */
/**
 * Mount the tool. Every mockup page gets this called for it, with no options, the moment the module loads.
 * A page that needs more - the app's own randomiser page (public/randomise.html) - marks its deck
 * `data-rm-mount="manual"` and calls this itself, with any of these (all optional, all additive):
 *
 *   dataUrl, imageRoot, filterReels   passed straight to createMachine (see reel-machine.js), and so is
 *   restoreHolds                      restoreHolds: false, which keeps the holds out of the URL hash, for
 *                                     a page that spins the moment it opens. See the note above loadHash
 *                                     in that module - the pitch's own values are unaffected either way.
 *   onResult(result | null)           called after the result block is written, with what the machine reported
 *
 * Resolves to the machine, or null when there is no machine to mount (or it could not load).
 */
export async function mountRandomiserTool(pageOptions = {}) {
  if (!root || !spinBtn || root.dataset.rmTool === 'on') return null;
  root.dataset.rmTool = 'on';

  /* Everything below may be absent. These are the page's optional furniture, and each one is checked at
     the point of use rather than demanded up front. */
  const spinAgainBtn = $('spin-again'), unlockBtn = $('unlock-spin');
  const soundBtn = $('sound');
  const statusEl = $('status');
  let resultShown = false;

  /** The copy on a button: inside its .btn-label span when it has one, on the button otherwise - and on
   *  nothing at all when the page does not carry that button. */
  function setLabel(btn, text) {
    const target = (btn && btn.querySelector('.btn-label')) || btn;
    if (target) target.textContent = text;
  }

  /** Write into an element by id, if that element exists. The result block is the page's, and a page is
   *  allowed to carry only part of it. */
  function write(id, text) {
    const el = $(id);
    if (el) el.textContent = text;
  }

  /* ---------- the sound of the machine ----------
     Three noises, all of them built out of a click and a band of noise: the click of the lever as a spin
     starts, a tick for every entry that goes past the glass, and the clack of a reel landing. The ticks are
     placed on the machine's own curve - a cubic-bezier(.2,.62,.28,1), the easing the module animates the
     strip with - so they start fast, thin out as the reel slows, and the last one is the clack. Nothing here
     touches the machine's motion; the sound follows it. */
  const SOUND = (() => {
    const AC = window.AudioContext || window.webkitAudioContext;
    /* The easing the module animates a reel with, and the inverse of it: given how far along the reel is,
       how far along the spin is. Bisection - the curve is monotonic, and sixteen passes is more precision
       than a tick needs. */
    const EASE = [0.2, 0.62, 0.28, 1];
    const curve = (a, b, t) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
    const at = (progress) => {
      let lo = 0, hi = 1;
      for (let i = 0; i < 16; i += 1) {
        const mid = (lo + hi) / 2;
        if (curve(EASE[1], EASE[3], mid) < progress) lo = mid; else hi = mid;
      }
      return curve(EASE[0], EASE[2], (lo + hi) / 2);
    };

    let ctx = null, master = null, on = true;

    /* A context may only be created, and may only run, once the visitor has touched the page. The first
       touch opens it - the reels that spin on load are silent, and every spin after that is not. */
    function open() {
      if (!AC) return null;
      if (!ctx) {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx.state === 'running' ? ctx : null;
    }
    addEventListener('pointerdown', open, { once: true });
    addEventListener('keydown', open, { once: true });

    /* One hit: a short burst of noise through a band pass, faded out with a hard attack. The clack is the
       same hit lower, longer and louder, with a little body under it, and that is the whole difference
       between a tick and a reel landing. */
    function hit({ gain, freq, q, dur, body = 0, bodyFreq = 150 }) {
      const c = ctx;
      const len = Math.max(1, Math.round(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
      const src = c.createBufferSource();
      src.buffer = buf;
      const band = c.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = freq;
      band.Q.value = q;
      const amp = c.createGain();
      amp.gain.value = gain;
      src.connect(band).connect(amp).connect(master);
      src.start();
      if (body) {
        const osc = c.createOscillator();
        const bodyAmp = c.createGain();
        osc.frequency.setValueAtTime(bodyFreq, c.currentTime);
        osc.frequency.exponentialRampToValueAtTime(bodyFreq * 0.6, c.currentTime + dur);
        bodyAmp.gain.setValueAtTime(body, c.currentTime);
        bodyAmp.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
        osc.connect(bodyAmp).connect(master);
        osc.start();
        osc.stop(c.currentTime + dur);
      }
    }

    const tick = (volume) => open() && hit({ gain: 0.05 * volume, freq: 2500 + Math.random() * 500, q: 1.4, dur: 0.035 });
    const clack = () => open() && hit({ gain: 0.13, freq: 850, q: 0.9, dur: 0.11, body: 0.16, bodyFreq: 150 });
    const lever = () => open() && hit({ gain: 0.08, freq: 1400, q: 1, dur: 0.06 });

    return {
      /* Every unlocked reel is given its own run of ticks and one clack, at the moment its own animation
         ends - the three reels turn for different lengths of time, so they land one after another. */
      spin(keys) {
        if (!on) return;
        open();
        lever();
        for (const key of keys) {
          const duration = SPIN_MS[key];
          for (let i = 1; i < STRIP_STEPS; i += 1) {
            const progress = i / STRIP_STEPS;
            /* 90% of the duration is the run; the last 10% is the settle onto the entry, which is shorter
               than a step and makes no sound of its own. */
            const wait = duration * 0.9 * at(progress);
            setTimeout(() => { if (on) tick(0.45 + 0.55 * progress); }, wait);
          }
          setTimeout(() => { if (on) clack(); }, duration);
        }
      },
      get on() { return on; },
      set(value) {
        on = value;
        /* A page without the switch still gets the sound, or does not: the button only says so. */
        if (soundBtn) {
          soundBtn.setAttribute('aria-pressed', String(on));
          soundBtn.setAttribute('aria-label', on ? 'Sound on' : 'Sound off');
          soundBtn.title = on ? 'Sound on' : 'Sound off';
        }
        if (on) { open(); tick(1); }
      }
    };
  })();

  /* ---------- one entry in a drum: a picture with the name under it ---------- */
  /* A label of more than three words keeps its last two together, so it breaks 3-and-2 rather than leaving
     one word on a line of its own - "Punishing, and proud of it" is not four lines and an orphan, it is two
     lines with a pair at the end. The non-breaking space is what holds them; nothing else needs to know. */
  function labelText(name) {
    const words = String(name).split(' ');
    if (words.length <= 3) return String(name);
    return [...words.slice(0, -2), words.slice(-2).join('\u00a0')].join(' ');
  }

  function renderEntry(entry, key) {
    const item = document.createElement('div');
    item.className = 'item';
    if (!entry) {
      item.classList.add('is-empty');
      const pic = document.createElement('div');
      pic.className = 'rm-pic';
      const cell = document.createElement('div');
      cell.className = 'cell';
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = 'Spin to start';
      cell.append(name);
      item.append(pic, cell);
      return item;
    }
    /* The per-kind gradient the placeholder falls back to is inherited from the item, so the class goes
       here rather than on the picture. */
    if (entry.kind) item.classList.add(`k-${entry.kind}`);
    const pic = entryImage(entry);
    const cell = document.createElement('div');
    cell.className = 'cell';
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = labelText(entry.name);
    cell.append(name);
    if (entry.kind === 'brand') {
      const tag = document.createElement('span');
      tag.className = 'kind-tag';
      tag.textContent = 'Brand';
      cell.append(tag);
    }
    item.append(pic, cell);
    return item;
  }

  /* ---------- a label that fits its reel ----------
     Reel labels are data, not copy: "Metroidvania" is one word, "Punishing, and proud of it" is five, and the
     same entry has to read in a 300px desktop reel and a 100px one on a phone. So every name is measured once
     it is on the page and scaled to fit: the longest word sets the ceiling, because a word cannot be broken
     without looking broken, and then the label as a whole comes down until it sits in two lines - but no
     further than a floor, since a name nobody can read is worse than a name that is cut.

     The measuring happens in one layout, in a box off the page: every distinct word in every label goes into
     a span of its own at the label's own font, all of them are read at once so the browser flushes once, and
     from then on a line of text is a sum of word widths. Widths scale with the font size, so one measurement
     answers every size and the search for a size is arithmetic instead of a reflow. */
  const FIT = { lines: 2, step: 0.5, floor: 10.5, floorRatio: 0.72, room: 0.99 };
  function fitNames() {
    const names = [...document.querySelectorAll('.item .name')];
    if (!names.length) return;
    /* Clearing the inline size first means the size to start from is whatever the stylesheet says at this
       width, so the phone's own base is respected and the fitter only ever shrinks. Reading a computed size
       does not lay anything out, so all of them can be read before anything is measured. */
    names.forEach((name) => { name.style.fontSize = ''; });
    const sizes = new Map(names.map((name) => [name, parseFloat(getComputedStyle(name).fontSize) || 15]));
    const reference = Math.max(...sizes.values());
    const css = getComputedStyle(names.find((name) => sizes.get(name) === reference) || names[0]);

    const tokensOf = (name) => name.textContent.trim().split(' ').filter(Boolean);
    const wanted = new Set();
    names.forEach((name) => tokensOf(name).forEach((token) => wanted.add(token)));

    const probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden;white-space:nowrap;'
      + `font-family:${css.fontFamily};font-weight:${css.fontWeight};font-size:${reference}px;letter-spacing:${css.letterSpacing};`;
    const list = [...wanted];
    probe.innerHTML = list
      .map((token) => `<span>${token.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</span>`)
      .join('');
    const pair = document.createElement('span');
    pair.textContent = 'x\u00a0x';
    probe.append(pair);
    document.body.append(probe);
    const widths = new Map();
    [...probe.children].forEach((span, i) => { if (i < list.length) widths.set(list[i], span.getBoundingClientRect().width); });
    const withGap = pair.getBoundingClientRect().width;
    pair.textContent = 'xx';
    /* A gap between two words, measured rather than guessed: a span holding nothing but a space has no width. */
    const space = Math.max(0, withGap - pair.getBoundingClientRect().width);
    probe.remove();

    for (const name of names) {
      const room = name.clientWidth * FIT.room;
      const tokens = tokensOf(name);
      if (!room || !tokens.length) continue;
      const base = sizes.get(name);
      const floor = Math.max(FIT.floor, base * FIT.floorRatio);
      /* How many lines the label may have is the stylesheet's business, not the fitter's: the same rule that
         draws the clamp sets the fitter's budget, so the two cannot disagree - two lines on a desktop reel,
         three on a phone, where 13px type in two lines would mean an ellipsis on a real label. */
      const budget = parseInt(getComputedStyle(name).webkitLineClamp, 10) || FIT.lines;
      let size = base;
      const widest = tokens.reduce((max, token) => Math.max(max, widths.get(token) || 0), 0);
      if (widest > room) size = Math.max(floor, size * (room / widest));
      /* Greedy line breaking, the way the browser does it: fill a line, wrap, repeat. */
      const linesAt = (candidate) => {
        const k = candidate / reference;
        let lines = 1;
        let line = 0;
        for (const token of tokens) {
          const width = (widths.get(token) || 0) * k;
          if (line && line + space * k + width > room) { lines += 1; line = width; }
          else line = line ? line + space * k + width : width;
        }
        return lines;
      };
      while (size > floor && linesAt(size) > budget) size = Math.max(floor, size - FIT.step);
      if (size < base - 0.01) name.style.fontSize = `${size.toFixed(2)}px`;
    }
  }

  /* ---------- the rail's copy, from the machine's state ---------- */
  /* The only copy left on the panel is on the keys and on the two buttons, because the reels say the rest
     themselves: a spinning reel is visible and a lit key is visible. */
  let wasSpinning = false;
  function onState(s) {
    setLabel(spinBtn, s.allLocked ? 'Everything is held' : s.spinning ? 'Spinning…' : 'Spin the reels');
    /* The button at the foot of the page is 2c's own - the pages with no close section have only the rail -
       so the copy goes wherever there is a button to put it on. */
    setLabel(spinAgainBtn, s.spinning ? 'Spinning…' : 'Spin the reels');
    const result = $('result');
    if (result) result.classList.toggle('stale', s.spinning);
    /* The size of each reel, in its own label. Counted from the data on load, never written into the
       markup, so the numbers stay true when the owner adds a flavour or a game type. */
    for (const [key, count] of Object.entries(s.counts)) write(`count-${key}`, count);
    /* The reels starting is the one moment the page has to hear from the machine: every way of spinning -
       the button, the one that closes the page, unlock-all - goes through here, and the sound follows the
       reels that are actually about to move. */
    if (s.spinning && !wasSpinning) SOUND.spin(s.keys.filter((k) => !s.locked[k]));
    wasSpinning = s.spinning;
  }

  function onResult(r) {
    writeResult(r);
    if (pageOptions.onResult) pageOptions.onResult(r);
  }

  function writeResult(r) {
    const result = $('result');
    /* No result block on this page: the machine is running, and there is simply nowhere to put the pitch. */
    if (!result) return;
    if (!r) {
      if (!resultShown) result.hidden = true;
      return;
    }
    resultShown = true;
    result.hidden = false;
    /* The pitch arrives as one sentence; the hook is split back off it and given its own line, so
       randomiser.js is still the only place that decides what the sentence says. */
    const hook = document.createElement('span');
    hook.className = 'hook-line';
    hook.textContent = r.hookPart;
    const strapline = $('strapline');
    if (strapline) strapline.replaceChildren(r.lead ? `${r.lead} ` : '', hook);
    write('d-type-h', r.type.name);
    /* endSentence, not a bare ".": several descriptions already end in a full stop, and ".." showed. */
    write('d-type-p', r.type.desc ? endSentence(r.type.desc) : '');
    write('d-under-p', r.parts.length ? r.parts.join(' · ') : 'No fixed shape - it is a feeling.');
    write('d-hook-h', r.hook.name);
    write('d-hook-p', r.hook.desc ? endSentence(r.hook.desc) : '');
  }

  const machine = await createMachine({
    root,
    /* The list the machine walks to disable its spin buttons, so a page without the second one passes a
       list without a hole in it rather than a null. */
    spinButtons: [spinBtn, spinAgainBtn].filter(Boolean),
    unlockButton: unlockBtn,
    status: statusEl,
    /* Only a page that mounts itself passes these; left out, the machine uses its own defaults. */
    ...(pageOptions.dataUrl ? { dataUrl: pageOptions.dataUrl } : {}),
    ...(pageOptions.imageRoot ? { imageRoot: pageOptions.imageRoot } : {}),
    ...(pageOptions.filterReels ? { filterReels: pageOptions.filterReels } : {}),
    /* A boolean whose FALSE is the whole point, so it is passed on whether it is true or false and only
       left out when the page never asked. */
    ...(pageOptions.restoreHolds === undefined ? {} : { restoreHolds: pageOptions.restoreHolds }),
    /* The same numbers the sound schedules its ticks with, so the two never drift apart. */
    spinMs: SPIN_MS,
    stripBase: STRIP_STEPS,
    renderEntry,
    onState,
    onResult
  });

  if (machine) {
    /* The hold buttons carry the padlock; the module drives their state and their label. */
    document.querySelectorAll('[data-lock]').forEach((btn) => btn.insertAdjacentHTML('afterbegin', PADLOCK));
    spinBtn.addEventListener('click', machine.spin);
    if (spinAgainBtn) spinAgainBtn.addEventListener('click', () => {
      root.scrollIntoView({ behavior: 'smooth', block: 'center' });
      machine.spin();
    });
    if (unlockBtn) unlockBtn.addEventListener('click', machine.unlockAllAndSpin);
    if (soundBtn) soundBtn.addEventListener('click', () => SOUND.set(!SOUND.on));
    document.querySelectorAll('[data-todo]').forEach((btn) => btn.addEventListener('click', () => {
      write('todo-note', `"${btn.textContent.trim()}" isn't wired up yet - this page is a design mock-up.`);
    }));

    /* The labels are fitted before the reels start, not after: fitting is a layout, and a layout in the
       middle of a spin is a stutter nobody asked for. The fonts have to be in first - a label measured in a
       fallback font is measured wrong - so the wait for them is bounded, and a late arrival is refitted only
       if the machine has stopped by then. */
    const refit = () => { if (!root.querySelector('.is-spinning')) fitNames(); };
    await Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 900))]);
    fitNames();
    document.fonts.ready.then(refit);
    let refitTimer = 0;
    addEventListener('resize', () => { clearTimeout(refitTimer); refitTimer = setTimeout(refit, 120); });

    /* The reels are already turning when the page arrives - that is the first thing this page says, and it
       says it on every visit, a refresh included. A visitor who has asked their system for less motion gets
       the machine still and the button to start it, which is the one exception.

       The cost, if it ever matters: a link carrying a result (the deep link every machine writes after a
       spin) turns that result over on the way in rather than sitting on it. */
    if (!machine.reducedMotion.matches) machine.spin();
  }
  return machine;
}

/* The mockups mount themselves; a page that marks its deck data-rm-mount="manual" calls mountRandomiserTool. */
if (root && spinBtn && root.dataset.rmMount !== 'manual') mountRandomiserTool();
