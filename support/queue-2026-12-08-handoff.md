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

### 2026-12-09: one question at a time, no business page
- Stages live in design-chat-director.js (STAGES, stageAfter, next). design-chat.js keeps chat.stage and chat.family, saved in sessionStorage; answer(text) reads a typed answer or a button for the stage; the AI is only asked at the core stage and for a change at the confirm stage (afterAi() reads the decisions back).
- The look pictures follow a chosen family; typed words are matched to a family, a style or a palette (matchChoice), otherwise the best fit stays.
- Guide: state.js no longer routes to #/business; app.js go=detailed fills and opens #/signoff; renderScreen makes a rules business case when the document has none.
