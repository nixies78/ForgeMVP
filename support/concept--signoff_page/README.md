# The sign-off page: three legibility designs

Renders, not pages: every image here is the real sign-off page (`index.html#/next` after a hand-over, which
is where a complete design record lands) with a stylesheet injected over it. The markup is untouched, so
what is being judged is the actual document with actual content, and what the CSS proves is that each
direction is a stylesheet's worth of work rather than a new page.

Re-make them with `node .scratch/shot-signoff-variants.mjs [base-url]`, and the unchanged page with
`node .scratch/shot-signoff.mjs [base-url]`. Both start a browser against the app's own server; the record
they open is the game in the owner's screenshot, built from real data (`combat_box_fights`, the two Box
Fights questions answered 2v2 and limited materials, Ancient Egypt, Brutal but fair).

## The two complaints, measured

The paragraphs on the page as it stands are **110 characters to the line**. Comfortable body text is 60–75.
So the text column is not doing the job the owner suspected it was for: it is too wide to be a reading
measure and too narrow to use the panel, and the leftover width sits there doing nothing. Every design below
fixes the measure; they differ in where the leftover width goes.

| | measure | document height at 1440 | where the leftover width goes |
|---|---|---|---|
| now | 110 characters | 7179px | nowhere |
| A · document | 71 characters | 8238px | the panel shrinks to the text |
| B · two columns | 62 characters | 6430px | a second column of text |
| C · spec sheet | 73 characters | 7959px | the labels, in a column of their own |

## What all three do first

The page currently uses five type sizes, four whites and three families in one screen, and it puts editing
buttons in the reading flow at the same weight as the document text — which is what makes it read as a form
rather than as something to read. All three variants share one pass over that:

- two sizes for prose (16px/1.62 reading size, 17px lead separated by space and colour rather than by a size
  nobody can name);
- one label treatment (11px, one letterspacing, one grey) instead of five different treatments;
- the section number folded onto the heading's line rather than floating above it as a fourth element;
- "Rewrite the hook" and its siblings demoted to quiet underlined text — no 40px bordered buttons between
  paragraphs;
- boxes turned into rules: the facts strip, the pillar cards and the loop chips were each a bordered
  rectangle, so the page was a wall of boxes and none of them meant anything different from the others;
- the palette in one row of six instead of five and a stray sixth.

## The three positions

**A · The panel fits the text** (`signoff-A-*.png`). If the measure is 68 characters, the box should be 68
characters wide. The panel shrinks to 780px and centres, so the space beside the text is the page's margin
rather than a panel with nothing in it. The calmest of the three and the smallest change; nothing about the
page's structure moves.

**B · Two columns, as it prints** (`signoff-B-*.png`). The page claims to show the document as it will
print, and a printed brief sets its prose in columns. Two 62-character columns fill the panel, the words
flow, and the furniture — the facts strip, the tables, the loop, the cards, the palette, the question —
spans both columns, because half a page is not enough for any of them. The shortest page of the three by
750px. The one rule that makes it work is that a spanning block forces a column break, so the section's lead
flows with the prose instead of spanning with the heading: spanning it left the second column empty from the
heading down to the facts.

**C · The width carries the labels** (`signoff-C-*.png`). The third the owner is unsure about, spent on
something: every block becomes a label and its content, with the label in a column of its own. Nothing
floats above the text any more, every paragraph in the document starts on the same vertical line, and the
eye can run down the labels to find the part it wants. The data — the facts strip, the tables, the palette —
stays full width, because that is the part that needs the room.

Which of the three is best is the owner's call, not this note's, but the honest reading of the renders is
that C is the strongest on a document this long: it is the shape the page already has, with the width
finally doing a job, so it can be judged as an improvement on this page rather than as a different page.
A is the smallest change and the calmest to read; B is the most like the thing the page says it is.

## The rail's width, measured

The owner's question: the rail is mostly whitespace with only a couple of labels wrapping, so could it be
narrower and let the longer labels wrap? Measured, over the 16 labels in this document:

| rail width | 176px (11rem) | 160px | 152px | 144px | 128px | 112px (7rem) | 96px |
|---|---|---|---|---|---|---|---|
| labels that wrap | 2 | 3 | 3 | 3 | 3 | 3 | 4 |

So it gives up a third of its width for one extra wrapped label, and 64px comes back to the page. Below
96px it starts costing more. Wrapping is cheap in a rail in a way it is not elsewhere, because the label is
in a column of its own: a two-line label pushes nothing sideways.

Twelve of the sixteen labels are under 70px wide. The four that are not are 101px, 169px, 209px and 453px —
and the 453px one is a whole question ("Where does it sit among the islands people already play, and how
will it make money, if at all?"). That one does not belong in a rail in any medium: a question that long is
a heading for the box under it, so it should sit above its answer, full width, in print as well as here,
leaving the rail to labels that are labels.

In print the same number is a different currency: the PDF's measure is 483pt, so 7rem is 26% of it against
16% of the panel on screen. Narrowing the rail matters more there than here — it is what stops the text
column becoming a strip on A4.

## D · The section index, and what it costs

`signoff-D-*.png`. The page is 8000px long with seven sections, and nothing on it says where you are or what
is left. The index sits in the right margin — space the document does not use — sticks below the app's own
sticky header as you read, and marks the section you are in. It is the "On this page" pattern, and the PDF
already has the equivalent as its contents page, so the page stops being the one version of the document
that cannot be navigated. It also marks the sections that have been rewritten, because the job here is
signing off what is in front of you and the first thing you want to find is your own edits. The links point
at ids the page already builds for `aria-labelledby`, so the anchors exist; the marking is about ten lines of
script — the section whose top is nearest above the reading line.

The trade: the index takes 224px, so the document panel narrows from 1112px to 856px. The text column keeps
its measure (544px, 73 characters) and the facts strip improves — five across in one row instead of four and
an orphan. What loses is the wide furniture: a table or the palette gets 592px instead of 810px, so the
palette becomes three and three rather than one row of six. Having both means widening the page's container,
which is a change to the shell rather than to this page.

The owner's read on the first three, recorded because it decides the next step: C the most legible — the
measure is what did it, not the rail — B a little better than the page as it stands but still busy, and A
wrong in principle: it narrows only the document panel, so the page runs wide, tight, wide between the
panels above and below it.

## E · The index on the left, in the page's gutter

`signoff-E-*.png`. D was wrong in the two ways the owner named: an index belongs on the left (nobody looks
for it on the right), and it must not narrow the document, because a document panel narrower than the panels
above and below it makes the page look broken.

Both are answered by where the index goes rather than by how wide it is. The shell already reserves space
either side of its content: `div.sh-app-body` is `--sh-content-max` (1240px) with auto margins and 64px of
padding, so at 1600 there is 244px of gutter each side and at 1440 there is 164px. The index lives in that
gutter, pulled out with a negative margin — the same trick the document's editable blocks already use to hang
their edit rule outside the text — so nothing inside the container moves. Measured at 1600 with the index in
place: the content box and the document panel are 1112px at x=244, exactly what they are without it.

It needs about 1560px of viewport to fit in the gutter: 176px of index plus a gap, against 244px available
at 1600 and 164px at 1440. Below that it becomes a contents strip immediately above the document — the
fallback Wikipedia uses on a narrow window — rather than a squeezed column.

## The width question: two standards, not one

The owner read 1240px in the inspector and asked whether the sign-off page was off-standard, then remembered
1136px. Both numbers are real, and they govern two different surfaces on purpose — the architecture
specification says so in as many words:

> The column is the one place they deliberately differ from the app: mockups use 1136px where the shell above
> uses 1240px (`--sh-content-max`), because a mockup is a pitch page read on its own and the narrower column
> suits it.
> — `support/Forge--architecture_specification_v2.md`

- **1136px is the mockups' column.** Defined once in `public/concepts/_shared/chrome.css` (`.wrap`), stated in
  the briefs, and enforced by `npm run verify` → `tests/browser-check.mjs`, which measures every mockup in a
  browser and fails it for a column over 1136px, for 1136px of *box* rather than content, for a gutter inside
  the column at a desktop width, and for a footer row that is not the shared column.
- **1240px is the app shell's content max.** `--sh-content-max` in shell.css, applied by `div.sh-app-body` —
  the element the inspector was reading. Its boxes are 1112px because the container carries 64px of padding:
  1240 − 128 = 1112. The document panel, both panels above and below it, and the page at 1280, 1600 and 1920
  are all 1112px.

The sign-off page is an app screen, rendered by the shell's own route table, so 1240/1112 is its standard and
nothing on it picked its own width.

For the index: the gutter is `(viewport − box) / 2 + 64px`, and the box is 1240px today and would be 1264px
if the app adopted the mockups' 1136px as its content — so the narrower-looking standard is the *bigger* box
and moves the index's breakpoint 24px the wrong way, from a 1512px window to 1536px. See
`support/exp--content-width-1136/README.md`, which measures the whole thing.

## Making the standard automatic

The owner's other question: can the style library tell an agent to build to a standard, and is something
missing for that to happen by itself. Since the width was not drift, the answer is not "use a different
agent". It is that the standards which exist are enforced, and the ones that do not exist were never written
down. Four things, in the order they are worth doing:

1. **Tokens for the dimensions still sitting as numbers in a screen's CSS** — the document's measure (34rem),
   the label rail (7.5rem), the index (11rem), the document's padding. Space and type are already tokens,
   which is why those two scales stayed consistent across everything built so far.
2. **One layout primitive** in `render/ui.js` that a screen calls for its container and its optional index,
   so a screen cannot assemble its own width. A rule an agent has to remember is weaker than a helper that is
   the only way to do the job.
3. **A test that fails on drift — which the repo already has, for mockups only.** `tests/browser-check.mjs`
   measures each mockup in a browser and fails it for a column that is not 1136px of content, naming the
   number in the message. Nothing in the test suite mentions `--sh-content-max` or 1240 at all, even though
   the same file already visits every app screen. So this is not a new process to invent: it is the check the
   mockups have, extended to screens — every screen's content box equal to the shell's, and a screen's panels
   sharing one width.
4. **A short standards block in CLAUDE.md**, which every agent loads before it reads a line of code, pointing
   at the tokens and the test rather than restating numbers.

The honest limit: none of it forces a model to comply. What it does is make the wrong thing either
unavailable (the primitive) or loud (the test). I have made my own mistakes in this session — a status chip
2px short of the space reserved for it, a rail's grid columns swapped — so the case for the test is that it
would have caught mine as well as anyone's.

## What none of them change

The words, the sections, the order, the choices, the sign-off, the downloads. Every variant is a stylesheet:
if one is picked, it is a change to `guide.css` and, for B and C, the rules above; no render module changes
unless a picked direction wants markup it cannot reach with a selector (C's label rail can reach every block
as it is built today).

## One caveat about the build

The page rendered here has seven document sections. The owner's screenshot shows nine: it opens with a
project-summary section and closes with a notes section, so the copy running on 8080 is ahead of this
checkout. The type problems are the same ones — the sections are built from the same classes — but if the
renders should show those two sections as well, point the script at that copy: `node
.scratch/shot-signoff-variants.mjs http://localhost:8080`.
