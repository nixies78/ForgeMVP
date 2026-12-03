# Theming the prototype: promote three flavours to themes

*A plan, written on 2026-12-02 at the owner's request, to be picked up when the time comes. Nothing in it is
implemented yet. The section "What already exists" is a survey of the code as it stands, so the plan can be
checked against reality rather than remembered.*

## What was asked for

- Leave every concept page and mockup exactly as it is - untouched, in every case.
- Promote three design favourite flavours to a "theme" state, so the prototype can be shown in three looks.
- Link the three from an ad-hoc landing page handed to stakeholders.
- Have the system ready to receive a theme switcher, without building that switcher yet.

## What already exists

- **One palette, two layers.** `public/css/tokens.css` declares every raw colour once as `--ue-*` - the
  authentic Epic values, read from `support/library.html` - and then aliases them into roles: `--fn-*` for the
  workspace, `--sh-*` for the shell. The palette and the roles are the same values in two vocabularies.
- **The app names roles, never colours.** `guide.css` and `shell.css` contain zero raw colour literals, and
  `tests/guide.test.mjs` fails if either one gains one. This is the whole reason a theme is cheap here: the
  guide re-skins by swapping variables rather than by editing rules.
- **The override pattern is already proven, twice.** The print block at the foot of `tokens.css` (paper) and
  the `prefers-reduced-motion` block are both variable-set overrides that change the whole app from one
  selector. A theme is the same mechanism with a different scope.
- **A widget already carries its own tokens.** The sign-off's dropdown is built in
  `public/js/guide/render/dropdown.js` and shaped by `--fn-dropdown-radius`, `--fn-dropdown-gap`,
  `--fn-dropdown-row-h` and `--fn-dropdown-hover`. It is the worked example: a component that travels with a
  theme instead of fighting it.
- **Where the guide's styling comes from.** `public/index.html` links four sheets, in this order:
  `css/styles.css` then `css/tokens.css` then `css/guide.css` then `css/shell.css`. Anything a theme needs to
  move is in the middle two.
- **The concept pages are insulated.** None of them loads `tokens.css`, `guide.css` or `shell.css`. Each
  carries its own inline style block and links only `concepts/_shared/chrome.css` (two raw colours, both logo
  neutrals). Leaving them alone costs nothing and risks nothing - and it also means a theme can never leak
  into them by accident.

## What is missing

- **No mechanism at all.** There is no `data-theme`, no `data-flavour`, no `prefers-color-scheme` anywhere in
  the repository. The only `:root` overrides that exist are print and reduced motion. The footer's "Dev mode"
  control is a content filter (drafts against reviewed); it swaps no colours.
- **The palette stops at the guide's door.** Four places declare colours of their own:
  - `css/styles.css` - about 41 literals. The older page chrome, loaded by the guide and by other top-level
    pages.
  - `css/randomiser-tool.css` - about 145. Shared by `public/randomise.html` and by four concept pages.
  - `css/design-chat.css` - about 107.
  - `js/feedback-widget.js` - about 38, sealed inside a shadow root.
- **The wider prototype is nowhere near the token layer.** 47 of the 52 concept pages carry their own colours:
  roughly 2,661 literals across 345 distinct hex values. It is one shared accent vocabulary, restated 47
  times. That is out of scope by the first instruction, and worth knowing anyway, because it is where the
  drift lives.
- **A naming note.** The word "quietpower" appears in no file. The direction is always **"Quiet Power"** -
  Concept 8, `public/concepts/8-quiet-dark/`, together with its blue-and-indigo sibling. It is named in
  `support/mockup-directions.md` and is already the direction behind the Q2, R2, L6 and C2b sets and behind
  the live `design-chat.css`.

## The three decisions to take first

1. **Which three.** Best expressed as concept names - "concept 8 Quiet Power (lime)", "concept 8 Quiet Power
   (blue and indigo)", and whichever the third is. Each named look already exists as a page, so its palette is
   *lifted* rather than designed: no re-drawing, no new colour decisions, no design time.
2. **Colour only, or geometry as well.** A colour-only theme swaps the `--ue-*` layer and nothing else: the
   fastest and the safest. If a theme may also change radius, type or spacing, those move into the role layer
   too - still contained, and the widget tokens are already the seam for the one component that has geometry
   worth moving.
3. **The blast radius.** If a theme has to cover the guide and the new landing page only, then exactly one
   sheet needs converting: `styles.css`. If a theme must also cover the Randomiser or the Design Chat, add
   `randomiser-tool.css` and `design-chat.css` - the latter is Quiet Power already, so it is the cheapest of
   the two.

## The steps

### 1. Scope the palette

Every value sits on one `:root` today. Give each theme its own scope and keep the present values as the
default, so nothing changes for anyone who has not chosen a theme:

```css
:root { /* the default look, exactly as it is now */ }

:root[data-theme='quiet-power'] {
  --ue-canvas: #101014;
  --ue-accent: #AAE755;
  /* ...only the values this theme changes, always declared whole */
}
```

Nothing in `guide.css` or `shell.css` changes at all. That is the test of whether the layering was done
properly, and it was: the roles already point at the palette, so a theme is a palette and never a rule. A
theme that omits a value inherits the default, which is safe by construction - and step 6 is what stops an
*incomplete* theme shipping half-painted.

### 2. Lift the three palettes

For each chosen look: take the concept page's own `:root` block, map its values onto the app's palette names,
and write in a comment which page it came from and the date it was taken. Do not improve a value while lifting
it. A promoted look that has drifted from the page it was promoted from is a bug nobody can see.

### 3. Convert the sheets in scope

Only if decision 3 says so. Take each raw literal to a token, one hue family at a time, and let the existing
no-raw-colour assertions hold the line as you go. `guide.css` and `shell.css` are the model to copy: both took
exactly this treatment already, which is why they are theme-ready now.

### 4. A setter, and somewhere to keep the answer

The mechanism is one line: set `data-theme` on the document element.

```js
document.documentElement.dataset.theme = name;   // and remove the attribute for the default look
```

For persistence, `public/js/guide/store.js` already keys several preferences in localStorage and has the
pattern to copy - add one more key beside them. The switcher UI can be deferred entirely: until it exists, a
landing-page link can set the attribute from the query string in a few lines. When the switcher does arrive,
the footer's "Dev mode" control is its natural neighbour, because that is where the prototype's other
presentation switch already lives.

### 5. The landing page

An ad-hoc, static page linking the three looks. Follow `public/mockups/index.html`: a hand-written index, no
build step, no dependency. Three links, each setting a theme and opening the guide. This is also the natural
home for the switcher later, so build it as the place where a theme is chosen rather than as a page that
happens to link three URLs.

### 6. Guard rails

- **A test that resolves every role under every theme.** For each theme, assert that every role the sheets
  consume resolves to a value - so an incomplete theme fails `npm test` instead of shipping half-painted.
- **Keep the two no-raw-colour assertions exactly as they are** (`guide.css`, `shell.css`). They are what
  make a theme possible at all.
- **A screenshot of each theme**, at 1440 and at 390 wide. `npm run verify` already drives headless Chrome
  over every route; the theming check belongs beside the checks already there, where the visual state of a
  theme can be seen rather than asserted in the abstract.

### 7. The switcher itself, deliberately last

Once steps 1 to 6 are done, the switcher is a control that writes one attribute and reloads nothing. It is
last because it is the only part that does not need to exist for the prototype to be shown in three looks -
and because building it first would tempt someone into putting theme logic into the screens.

## Acceptance

- `npm test` green, including the new role-resolution check under all four states: the default and the three.
- `git status` shows nothing changed under `public/concepts/` - the first instruction, checkable.
- The guide renders in all four states at 1440 and at 390 wide, with the dropdown widget, the progress ramp
  and the shell all following the theme.
- Each theme's values can be traced back to the concept page they were lifted from, in a comment.

## What this plan does not do

- No theme switcher UI, no `data-theme` writing control, no settings screen.
- No concept page, mockup or brief is edited, at any step.
- No re-design of the three looks: they are promoted, not redrawn.
- No attempt to move the four sheets that are out of scope (the Randomiser, the Design Chat, the feedback
  widget, the old page chrome) unless decision 3 puts them in.

## Where the references are

- The palette and the roles: `public/css/tokens.css`.
- The widget's token group: `--fn-dropdown-*` in `tokens.css`, consumed in `guide.css`, built in
  `public/js/guide/render/dropdown.js`.
- How the layering is currently checked: `tests/guide.test.mjs` - zero raw colours in the two sheets, and the
  palette's chain traced back to `support/library.html`.
- The library the palette comes from: `support/library.html`.
- The direction record for the concept sets: `support/mockup-directions.md`.
- The browser harness that drives the real thing: `tests/browser-check.mjs`.
