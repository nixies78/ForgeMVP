/**
 * Tests for answering a question being one step (public/js/guide/app.js chooseOption and
 * public/js/guide/screens/question.js). A pick records the answer and moves on in the same handler, with no
 * confirm state drawn in between and no timer; the "You chose ... / Next" state exists only on a question the
 * reader has come back to, or while browsing the options with the arrow keys.
 *
 * The click-through itself is checked in the browser (a MutationObserver confirms the footer and the Continue
 * button never appear on a first answer). These hold the code paths that make it so.
 *
 * Run:  node tests/guide-advance.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFile(path.join(root, rel), 'utf8');
const app = await read('public/js/guide/app.js');
const question = await read('public/js/guide/screens/question.js');
const experience = await read('public/js/guide/screens/experience.js');
const content = await read('public/js/guide/content.js');

const chooseOption = app.slice(app.indexOf('    chooseOption(question, option'), app.indexOf('    nextQuestion() {'));
const advancePath = chooseOption.slice(chooseOption.indexOf('if (advance) {'), chooseOption.indexOf('if (!changed) return;'));

test('a pick records the answer and moves on in the same handler, drawing nothing in between', () => {
  assert.match(advancePath, /actions\.nextQuestion\(\);\s*return;/, 'it goes straight to the next step');
  assert.doesNotMatch(advancePath, /renderScreen/, 'the confirm state is never drawn on the way');
  assert.ok(chooseOption.indexOf('recordAnswer(') < chooseOption.indexOf('if (advance)'), 'recorded first, then moved on');
});

test('no timer anywhere in answering: the old select-then-continue flow is gone', () => {
  for (const [name, src] of [['chooseOption', chooseOption], ['question.js', question], ['experience.js', experience]]) {
    assert.doesNotMatch(src, /setTimeout/, `${name} moves on without a timer`);
  }
  assert.doesNotMatch(app + content + question + experience, /ADVANCE_DELAY_MS/, 'the pause constant is gone');
  assert.doesNotMatch(app, /\badvancing\b/);
});

test('one pick per drawn screen, so a double-click cannot answer two questions', () => {
  assert.match(question, /if \(answeredHere\) return;\s*if \(advance\) answeredHere = true;/);
  assert.match(question, /event\.detail > 1 \? 'ignore'/, "a double-click's second click is not a pick");
});

test('arrow keys browse without moving on; clicks, Space and Enter answer', () => {
  assert.match(question, /'advance' : 'browse'/, 'the click an arrow key sends has no detail, so it browses');
  assert.match(question, /change: \(\) => pick\(option, false\)/, 'a change alone records but never moves');
  assert.match(question, /if \(event\.key === ' ' \|\| event\.key === 'Enter'\) \{\s*event\.preventDefault\(\);\s*pick\(option, true\);/);
  assert.match(chooseOption, /if \(!changed\) return;[\s\S]*renderScreen\(ctx\);/, 'browsing draws the new answer in place');
});

test('coming back to a question shows the answer given, with a way on that keeps it', () => {
  assert.match(question, /\.\.\.\(chosen \? \{ checked: true \} : \{\}\)/);
  assert.match(question, /answered\s*\?\s*button\(\{\s*label: isLast \? 'Continue' : 'Next'/, 'the button exists only once answered');
});

test('the experience tiles move on at once too, and take one pick', () => {
  assert.match(experience, /if \(leaving\) return;\s*leaving = true;\s*tile\.classList\.add\('is-selected'\);\s*actions\.chooseExperience\(level\.id\);/);
});
