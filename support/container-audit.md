# Which container each page uses

Measured at 1440px in a browser, one page at a time, plus a static pass over every `max-width` in
`public/css/`. Re-run with `node .scratch/audit-containers.mjs` and `node .scratch/audit-css-widths.mjs`.

The question it answers is whether every page shares one container. It does not.

## The inventory

| container | how it is declared | pages |
|---|---|---|
| **1112px of content** (a 1240px box with the shell's inset inside it) | `var(--sh-content-max)` — one token, four rules in shell.css | all 14 app screens: home, category, gametype-dev, question, brand, restriction, summary, summary-new, experience, walk-core, walk-look, walk-beginner, soon, signoff |
| **1136px of content** | `.wrap`, shared from `public/concepts/_shared/chrome.css` | the mockups (test-enforced), `mockups/index.html`, and the content of `design-chat.html` and `randomise.html` |
| 1180px | an inline `<main>` rule in the page itself | `feedback.html` |
| 1100px | an inline `<main>` rule in the page itself | `library-review.html` |
| 1040px | `main.wide` in the legacy `styles.css` | `admin.html`, `chat.html` |
| 880px | `main` in the legacy `styles.css` | none today — every page with a bare `<main>` overrides it — but a new page with a bare `<main>` would silently get 880px |

So: six numbers, two of them token-driven, one of them enforced by a test.

## What is actually assured

**Inside the app, yes.** All 14 screens render the same three containers — `.sh-header-inner`,
`.sh-app-head-inner`, `.sh-app-body` — and every one of them reads `var(--sh-content-max)`. No screen declares
a container of its own, and the content box is 1112px on all of them at 1440px, measured. Changing the token
moves all 14 together, which is why the 1136px experiment was a one-line change.

**Inside the mockups, yes, and it is enforced.** `.wrap` is 1136px, defined once and linked by every mockup,
with `npm run verify` failing any page whose column is not 1136px of content.

**Across the whole site, no.** The four remaining numbers are literals on individual older pages, and three of
them are invisible to a search of `public/css/` because they live in inline styles inside the HTML.

## Container and measure are two different things

Consistency of container does not mean every page reads at the same width, and it should not. The app already
has the token for the other job: `--fn-measure: 68ch`, used by fifteen rules in `guide.css` (`.g-body`,
`.g-lead`, `.g-list`, `.g-tip`, `.g-device-purpose`, …). A reading page gets a tighter column by using the
measure token inside the shared container, which is what the sign-off document's 34rem does — about 73
characters against the 110 the page shipped with.

So "signoff needs a tighter column" and "every page should share one container" are both satisfiable at once,
and the repo already has both mechanisms. What is missing is only that four old pages sit on numbers of their
own.

## Done: the four legacy pages are on the token

`feedback.html` (1180), `library-review.html` (1100), `admin.html` and `chat.html` (1040) now read the same
container as every app screen:

- `feedback.html` and `library-review.html` carry their own inline styles, so each links `css/shell.css` for
  the geometry and its `main` rule reads `var(--sh-content-max)`, with `var(--sh-inset)` for the gutter.
- `admin.html` and `chat.html` drop `class="wide"`, link `css/shell.css`, and take their container from the
  `main` rule in `styles.css`, which now reads the token in place of its 880px default. The `main.wide`
  1040px rule went with the class, and the padding reads `var(--sh-inset)` too, so a bare `<main>` cannot
  pick up a width nobody chose again.
- `shell.css` is safe to link from a page that is not the app: its only non-class selectors are `:root`,
  `body.g-app` and `[hidden]`, and its `:root` block is variable declarations only. The two tokens needed
  here — `--sh-content-max: 1240px` and `--sh-inset: clamp(16px, 5vw, 64px)` — are literals, so they resolve
  without the palette that the frame's other tokens alias onto.

Verified at 1440px: all four measure a 1240px box holding 1112px of content, identical to all fourteen app
screens, and the summary below now lists two numbers where it listed six. `npm test` passes (289 tests over
15 files), and `after--feedback.png`, `after--library-review.png`, `after--admin.png` and `after--chat.png`
in `support/container-audit/` are the four pages as they now render.

## Still open

1. `design-chat.html` and `randomise.html`: their content is the mockups' `.wrap` at 1136px while their header
   and footer are the shell's 1240px — the last place where one page uses two containers.
2. The app's own number: 1112 against the mockups' 1136. Measured, safe either way, in
   `support/exp--content-width-1136/README.md`.
3. The check that keeps it this way: `tests/browser-check.mjs` fails a mockup whose column is not 1136px of
   content, and asserts nothing about the column of any page that is not a mockup.
