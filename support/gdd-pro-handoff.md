# The finished design document: handoff (2026-12-08)

Job from the hub (Edward's words): skip the sign-off page; end the guide on a professional game design document, shown like paper, with a
PDF download, an AI chat that edits it (undoable), and "I'm happy, sign off" leading to a Downloads page.

## What exists (all uncommitted)
- `public/js/gdd-pro.js` the model: cover, exec, mechanics, art, levels, business, production (team/timeline/assets), tech, appendix; `completeness`
  (the "how close is it" meter: answers / AI / rules / missing); `editable` paragraphs (ids `pro_*`, plus the older `hook`, `artLead` ...).
- `public/js/gdd-pro-tech.js` rules for classes, interfaces, devices with counts, patterns (singleton-style manager, state machine, observer,
  factory, pool). Counts scale with `timeAvailable` and are worded as targets. Devices not in `dataset.deviceLibrary` are marked unverified.
- `public/js/gdd-pro-art.js` the cover picture as shapes (one drawing for SVG and PDF), by category and palette. No image files, no model, $0.
- `public/js/gdd-pdf.js` `structure: 'pro'` (cover + chapters + sign page), new blocks meter / timeline / classes / callout, `proPageMap`.
  `public/js/pdf-writer.js` gained `poly`, `disc`, `clipStart`/`clipEnd`. `tools/gdds/png.mjs` now ignores q/Q/W/h so it can paint these pages.
- `public/js/guide/screens/document.js` the screen (route stays `#/signoff`; the old page is `renderSignoff`, still exported, mapped as `signoffclassic`),
  `downloads.js` (`#/downloads`), `public/css/gdd-pro.css` (paper, print A4, 390 wide), `public/js/gdd-markdown.js`.
- `server/gdd-edit.mjs` + route `/api/gdd-edit` (server.js): the edit chat. Same provider switch as the other AI routes. Two tries, ids checked.
- app.js actions: `downloadPdf('pro')`, `downloadMarkdown`, `downloadRecord`, `approveDocument`, `askDocEdit`, `undoDocEdit`, `goToScreen`.
- Tests: `tests/gdd-pro.test.mjs` (in `npm test`), `tests/guide.test.mjs` count of screen modules is now 24.

## How to look at it
- Local: `http://127.0.0.1:8651/` (the PIN gate is off for --live). Use a chat hand-over URL with `go=detailed` (see `.local/url.mjs`).
- PDFs and page pictures: `.local/gen-pro.mjs` then `.local/png-pages.mjs <type> <pages...>` (writes `.local/pro-samples/`).

## Not done / weak
- Cover images from GenMedia: not used (no GenMedia address in this environment); the cover is vector art from the palette. Spend $0.
- The AI parts (fuller prose, edit chat) were only tested with mocks; no key was available here.
- PDF fonts are Helvetica, Times or Courier only. The preview PNGs use a stand-in font, so look at spacing, not letter shapes.
- The editable fields in the chat are the text paragraphs; tables and diagrams are rules-built and cannot be edited by the chat.
- A page is not guaranteed to hold one chapter: long chapters (technical breakdown) run to several pages.
