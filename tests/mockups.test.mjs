/**
 * Tests for the concept pages under public/concepts/: the things about them that only their source can
 * answer, and that a browser will not complain about out loud.
 *
 * The first of them is a font trap. `-webkit-text-stroke` draws its outline from the font's *default*
 * instance, so a stroked word set in a variable face - one declared as a weight range - outlines the
 * letterforms of the default weight while the fill is the weight the page asked for. On
 * public/concepts/11-item-shop that drew weight-400 Inter inside a weight-800 fill, and the hero's
 * outline word came out as a tangle of thin contours crossing the heavier letters.
 *
 * The fix is a second @font-face over the same file, declared as one weight, because then there is no
 * other instance to trace. That looks exactly like a duplicate waiting to be tidied away, so this test
 * is what stops somebody tidying it away and bringing the tangle back.
 *
 * Run:  node tests/mockups.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';

const CONCEPTS = path.join(process.cwd(), 'public', 'concepts');

const text = (value) => (value || '').trim().replace(/^["']|["']$/g, '');

/** Every `@font-face` block, as {family, weight}. */
function faces(css) {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((block) => ({
    family: text((block[1].match(/font-family:\s*([^;]+);/) || [])[1]),
    weight: text((block[1].match(/font-weight:\s*([^;]+);/) || [])[1])
  }));
}

test('a stroked word is set in a font face declared as a single weight', async () => {
  const page = await readFile(path.join(CONCEPTS, '11-item-shop', 'index.html'), 'utf8');

  const rule = page.match(/\.stroke\s*\{([^}]*)\}/);
  assert.ok(rule, 'the item shop still has a .stroke rule for its outline word');
  assert.ok(/-webkit-text-stroke:/.test(rule[1]), 'and it is still drawn with a text stroke');

  const named = text((rule[1].match(/font-family:\s*([^;]+);/) || [])[1].split(',')[0]);
  assert.ok(named, '.stroke names the face it is set in');

  const declared = faces(page);
  const face = declared.find((candidate) => candidate.family === named);
  assert.ok(face, `.stroke is set in "${named}", which the page declares`);
  assert.ok(
    face.weight && !/\s/.test(face.weight),
    `"${named}" has to be declared as one weight, not a range, but it is "${face.weight}". Over a range ` +
      'the outline is traced from the font\u2019s default instance, so a heavy word is outlined as a light ' +
      'one and the light contours show through the heavy letterforms.'
  );

  /* And the range is still declared, for every other word on the page. */
  assert.ok(
    declared.some((candidate) => /\s/.test(candidate.weight)),
    'the variable face is still declared for the rest of the page'
  );
});
