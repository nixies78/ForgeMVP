# What happens if the app's content column becomes 1136px

Measured, not argued. Every screen the app has, at three states of one token, at 1440px and again at the
1280px and 2560px extremes. `report.json` holds the raw numbers; `1136-content--signoff.png` and
`1136-content--summary-new.png` are the two densest screens at the proposed width.

Re-run with `node .scratch/exp-1136.mjs [base-url]`.

## The three states

| state | what the token means | content at 1440px |
|---|---|---|
| **now** | `--sh-content-max: 1240px` — a box with 64px of padding inside it | 1112px |
| **1136-content** | `--sh-content-max: calc(1136px + 2 * var(--sh-inset))` — the mockups' rule: the number is the content and the box grows by its gutters | **1136px** |
| **1136-box** | `--sh-content-max: 1136px` — the same number, with the padding still inside it | 1008px |

The third is the trap `public/concepts/_shared/chrome.css` names for the mockups: *"It used to be
unconditional, which silently turned the owner's 1136px into 1008px of content."* It is in the table because
it is the difference between the two readings of "make it 1136" — same token, two different columns, 128px
apart. Nothing about the padding is wrong; the question is only which side of it the number sits on.

## What the measurement says

| screen | content | height Δ at 1136-content | height Δ at 1136-box |
|---|---|---|---|
| home | 1112 → 1136 | +5 | +1 |
| category | 1112 → 1136 | −24 | +24 |
| gametype-dev | 1112 → 1136 | 0 | +24 |
| question | 1112 → 1136 | 0 | 0 |
| brand | 1112 → 1136 | +9 | −39 |
| restriction | 1112 → 1136 | 0 | 0 |
| summary | 1112 → 1136 | 0 | 0 |
| summary-new | 1112 → 1136 | +16 | −53 |
| experience | 1112 → 1136 | 0 | 0 |
| walk-core | 1112 → 1136 | 0 | 0 |
| walk-look | 1112 → 1136 | 0 | 0 |
| walk-beginner | 1112 → 1136 | 0 | 0 |
| soon | 1112 → 1136 | 0 | 0 |
| signoff | 1112 → 1136 | 0 | +52 |

- **No horizontal scrolling** on any screen in either state, at 1280, 1440 or 2560. At 1280 the box is 1264px
  against a 1280px window — 8px of margin each side, tight but valid.
- **No element overflows its parent** on any screen in either state, at any of the three widths. Tables and
  other deliberate scroll containers are excluded by the measurement.
- **Page height barely moves.** Unchanged on ten of fourteen screens; the worst case either way is 24px on a
  page between 1000px and 7200px tall.
- **No grid changes how many items it fits per row.** The sign-off page's 27 grids were inspected one at a
  time and every one keeps its column count: the facts strip stays 5 across, the swatch palette stays 5 and
  an orphan, the location cards stay 3 and one. The shipped orphan in the palette is a *block* width
  problem — the grid is capped by the width of its block — not a container one, which is why widening or
  narrowing the container does not move it.

## What this means for the two conventions

Above the fill point the two conventions are geometrically identical, which is worth knowing before treating
1136px and 1240px as a disagreement:

- Mockups: `.wrap` is 1136px of content with no padding inside it, centred → at 1280px the text starts 72px
  from the window edge.
- App, content-1136: a 1264px box centred with 64px of padding inside it → at 1280px the text also starts
  72px from the window edge.

The difference is that the app keeps a real gutter at every width — `--sh-inset: clamp(16px, 5vw, 64px)`,
easing from 64px to 16px on a phone — and the mockups add one only below the fill point. So the app's rule is
the mockups' rule with the gutter made unconditional, and adopting the mockups' *number* is a one-token
change: `--sh-content-max: calc(1136px + 2 * var(--sh-inset))`. The header, the breadcrumb bar and every
screen read that same token, so they move together.

The fill point is 1264px: above it the content is exactly 1136px, below it the content eases down with the
window while the gutter eases 64px → 16px. That is the behaviour the owner described from memory, and it is
what the mockups have always done.

## One consequence, in the opposite direction to the obvious guess

The gutter beside the content is `(viewport − box) / 2 + inset`, so a *smaller box* means a *bigger* gutter:

| | box at 1440 | gutter at 1440 | viewport needed for a 176px index + gap |
|---|---|---|---|
| now (1240) | 1240px | 164px | 1512px |
| 1136 as content | 1264px | 152px | 1536px |

So adopting 1136 content moves the left-hand index's breakpoint 24px the wrong way. It does not matter much
either way — the index needs about 1520px of window, not the 1560px the earlier note guessed at — but it is
the sort of number that is only worth stating because it was measured.

## Method note

The three states are measured on one page load, injecting and removing a marked `<style>` between readings,
because two page loads cannot be trusted to render identically. Navigating between two screens that differ
only by their hash does not reload the document, so an injected style leaks into the next screen's "before"
reading — the first run of this experiment reported seven screens whose "before" width was 1136px for exactly
that reason. The injection is marked with a `data-exp` attribute and removed before every reading.
