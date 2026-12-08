# Hand-off: the queue of 2026-12-08 (HUD mock-ups, document panel, Randomiser go, covers, walkthrough videos)

All in the working tree, nothing committed. npm test passes.

- Mock-ups: public/js/gdd-scene-render.js (browser only). renderMock / renderMockups / mockJpegs. Uses sceneModel (js/style/style.js), the scene pictures in public/scenes, figures, and the UI kit drawn as an SVG foreignObject image (kit CSS inlined; attributes with invalid XML names are stripped in serialise()). gdd-mockups.js keeps only the text and spec. The PDF build (guide/app.js) calls mockJpegs.
- Document page: guide/screens/document.js sidePanel; css/gdd-pro.css (.gdd-layout, .gdd-side).
- Randomiser go: randomise-page.js handOverUrl adds go=quick; guide/app.js quickFill; guide/quick-fill.js (bestGuessAnswers, mergeAiRecord, settleAsGuesses). The AI is asked through /api/design-chat with a fixed message; a 40 s cap, then the rules fill.
- Covers: gdd-covers.js chooseCover.
- Walkthrough videos: content.js WALKTHROUGH_STEPS.lesson -> data/course.json; screens/walkthrough.js videoSlot.

## AI chat to the document
- js/design-chat-director.js: pure; picture options (artOptions, paletteOptions), the script (next, choose), presume, summary.
- js/design-chat.js: pickerBlock/finishBlock render; decorate() puts pictures into an AI reply; goScripted()/scriptReply() when the request is unavailable; fillRest() at the finish; data-finish goes to handoverHref(record,'detailed').
- js/design-fields.js: new fields (palette, menus, minimap, build group); server/design-chat.mjs checks team/timeAvailable/logicBy/assetsBy.
- tests/design-chat-flow.test.mjs.
