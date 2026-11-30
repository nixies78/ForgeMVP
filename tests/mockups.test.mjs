/**
 * Tests for the concept pages under public/concepts/: the things about them that only their source can
 * answer, and that a browser will not complain about out loud.
 *
 * The one here is the outline word in the item shop's hero. Its edge is drawn by a filter that erodes a
 * copy of the painted word and subtracts it, and it has to be, because the obvious technique is a trap:
 * `-webkit-text-stroke` traces the glyph's contours exactly as the font stores them, and these letterforms
 * are built from shapes that overlap - filling hides the joins, stroking draws every one - so the word
 * came out webbed with thin contours crossing the heavier letters. It is not an instance problem either:
 * the same file declared as a single weight renders within three bytes of the variable one, and a stroked
 * word in a static face is clean.
 *
 * Two ways of getting this wrong are silent - going back to a text stroke, and pointing at a filter that
 * is not in the page, which renders the word solid with nothing in the source looking amiss - so both are
 * checked here rather than left to whoever looks at the page next.
 *
 * Run:  node tests/mockups.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';

const CONCEPTS = path.join(process.cwd(), 'public', 'concepts');

/** The page with its comments removed, so prose about a technique does not read as the technique. */
const bare = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '');

test('the outline word is drawn from its silhouette, not from the glyph outlines', async () => {
  const page = bare(await readFile(path.join(CONCEPTS, '11-item-shop', 'index.html'), 'utf8'));

  const rule = page.match(/\.stroke\s*\{([^}]*)\}/);
  assert.ok(rule, 'the item shop still has a .stroke rule for its outline word');
  assert.doesNotMatch(
    rule[1],
    /-webkit-text-stroke/,
    'the outlined word draws its edge from the painted shape: a text stroke traces the glyph contours, ' +
      'and the joins between the shapes these letterforms are built from show up as contours crossing them'
  );

  const used = (rule[1].match(/filter:\s*url\(#([\w-]+)\)/) || [])[1];
  assert.ok(used, '.stroke is drawn by a filter');

  /* Every filter the page refers to must be defined in the page: a dangling reference paints the word
   * solid, or not at all, and the source still looks perfectly reasonable. */
  const referred = [...new Set([...page.matchAll(/url\(#([\w-]+)\)/g)].map((match) => match[1]))];
  const defined = new Set([...page.matchAll(/<filter id="([\w-]+)"/g)].map((match) => match[1]));
  assert.deepEqual(
    referred.filter((id) => !defined.has(id)),
    [],
    `every filter the page refers to is defined in it (defined: ${[...defined].join(', ') || 'none'})`
  );

  const body = page.match(new RegExp(`<filter id="${used}"[^>]*>([\\s\\S]*?)</filter>`))[1];
  assert.match(body, /feMorphology[^>]*operator="erode"/, 'the keyline is the word minus a smaller copy of it');
  assert.match(body, /feComposite[^>]*operator="out"/, 'and subtracting one from the other is what leaves an edge');
  assert.doesNotMatch(
    body,
    /operator="dilate"/,
    'eroding keeps the keyline inside the letterforms, so the word holds the exact silhouette of the ' +
      'headline above it; dilating grows the word instead'
  );

  /* Narrow windows get a thinner keyline, because that is what the 1.4px stroke width used to be. A
   * filter radius is not a CSS property, so it is a second filter, and it has to exist as well. */
  assert.match(page, /filter:\s*url\(#keyline-thin\)/, 'narrow windows are given the thinner keyline');
  assert.match(
    page.match(/<filter id="keyline-thin"[^>]*>([\s\S]*?)<\/filter>/)[1],
    /operator="erode"/,
    'and it is built the same way, only smaller'
  );
});
