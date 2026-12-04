# Design-mode card art — three directions

Three proposals for the pictures on the home screen's three cards. Each direction
is three images at 900 × 600, drawn by `support/make_design_mode_proposals.py`.

Nine files: `A1 A2 A3` (Answer Questions, Randomise, Chat with AI), and the same
numbering for `B` and `C`.

## What was wrong with the current three

They are three different mediums. `guided_process.jpg` is a neon circuit diagram,
`wheel_of_fortune.jpg` is a photograph, `ai_chat.jpg` is a 3D render with glossy
bubbles. Nothing about them is the app's own language, so the row of cards reads as
three unrelated pictures rather than one screen. They are also all quite literal:
each one depicts its subject, and none of them says anything about what the mode
*does*.

## The two constraints that decided most of the drawing

| Constraint | Consequence |
|---|---|
| The band is `aspect-ratio: 3/2` with `object-fit: cover`, 16px top corners, on `--fn-surface-control` | Reproduce **exactly 3:2**, and build the art on the card's own surface |
| That 3:2 is not approximate — see the measurement below | No crop allowance is needed, and none of the drawings uses one |
| It renders at **387 × 258 px** at the widest, down to **290 × 193 px** in the three-column row | Detail below roughly 2px at 900 wide disappears; a busy composition turns to mush |

### The band does not crop — measured, not assumed

I first wrote "anything within 3% of an edge can be cropped". That was wrong, and
worth correcting because it changes what the art can rely on.

`.g-choice-art` is `aspect-ratio: 3/2` — the band is 1.500 by construction at every
viewport. These images are 900 × 600 — 1.500 as well. Where the two aspect ratios
match, `object-fit: cover` has nothing to trim. Working the column widths out from
`--sh-content-max: 1240px` and `--sh-inset: 24px`, across 420px to 1600px
viewports and all three column counts, **the crop is 0.0% in every case.**

So there is no safe zone to respect. The 16px corner radius does still round the
band's top corners, but at 387px wide that bites about 4% of the height on the
left and right edges at the very top — which is why nothing important is placed
in the top corners, not because of `cover`.

Every proposal therefore sits on `#1C1C20` (`--ue-surface-panel`, which is what
the card is) so the band has no visible edge against the card, and none of them
carries text — the card already supplies a heading, a description, a badge and an
action label, and a picture that repeats them is a picture doing nothing.

## A — technical drawing

| | |
|---|---|
| Answer Questions | `A1.jpg` — a measured run: three steps along a ruled line, question → list → done, with offset crosses and dimension ticks |
| Randomise | `A2.jpg` — a graduated dial in concentric rings, one sector opened in accent with a single hand into it |
| Chat with AI | `A3.jpg` — two bubbles in drafting layout over a measured baseline, joined by a dimension line |

Hairlines, ticks and calibration marks, one accent line per image. The idea is
that the app is a *planning* tool, so the art is drawn the way a plan is drawn.
It is the quietest of the three and the most on-brand.

**The risk, stated plainly:** at the narrow end of the range the frame, ticks and
crosses are almost invisible — see `proposals-narrow-card-size.png`, where A1's
drafting furniture is barely there. This direction is strongest large and weakest
at the size the card actually uses in a narrow window.

## B — bold two-colour

| | |
|---|---|
| Answer Questions | `B1.jpg` — three flat discs that grow as they step, punch-outs for the glyphs, an accent bloom behind the last |
| Randomise | `B2.jpg` — the dial as six flat segments, thick radius flats, a solid ring and a triangle pointer |
| Chat with AI | `B3.jpg` — a solid white bubble behind, a solid accent bubble in front, sparkle and bars as content |

Flat geometry, full-bleed shapes, colour as the only decoration, and no fine
detail at all, so nothing is lost when it is small. This is the direction that
survives the 265px test best. Against it: bright multi-colour discs on three
cards in a row is loud next to the rest of the interface, which is a monochrome
dark UI with one blue accent.

## C — cinematic depth

| | |
|---|---|
| Answer Questions | `C1.jpg` — three volumes along a rising path, a check on the last, one accent bloom |
| Randomise | `C2.jpg` — the wheel as a tilted metal ring, lit near side and shadowed far side, a sphere at the hub |
| Chat with AI | `C3.jpg` — two volumetric bubbles with sheen and cast shadows, a sparkle bloom in the reply |

Soft light, real volumes, richer palette. Closest in spirit to `ai_chat.jpg`
today, so it replaces the least of the existing look, and the most polished of
the three. Against it: it is 3D render language, which is the thing that made the
current row feel mismatched in the first place.

## Regenerating

```
python support/make_design_mode_proposals.py            # all nine
python support/make_design_mode_proposals.py --only A1,C2
```

Review sheets, all in `support/`:

* `proposals-all-nine.png` — the nine at half size, for comparing directions
* `proposals-true-card-size.png` — all nine at 265 × 177 on a card
* `proposals-narrow-card-size.png` — all nine at 290 × 193, the narrowest the
  three-column row gets, which is the case that decides whether a direction
  survives
* `proposal-A-cardsize.png`, `-B-`, `-C-` — each direction as a row of three cards
* `glyph-question-test.png` — the question glyph at 120 / 34 / 22px, since it is
  the one mark that has to read at card size

Output is deterministic: the same command produces the same bytes.
