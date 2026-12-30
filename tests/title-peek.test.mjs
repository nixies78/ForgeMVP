/**
 * The titles under "What should it look like?" (2026-12-30): books only for their pictures, a search link on each, and the picture from Wikipedia while
 * one is pointed at. No network: Wikipedia's answers are written out here.
 *
 * Run:  node tests/title-peek.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { findPicture, isPictureOfIt, isThatTitle, knownPicture, searchUrl } from '../public/js/guide/title-peek.js';
import { titlePicturesOn } from '../server/title-pictures.mjs';
import { checkTitles } from '../server/scene-ideas.mjs';
import { cleanBrief } from '../server/look-brief.mjs';
import { loadWorldLists } from '../server/world-read.mjs';
import { lookSaid, wordsLeft } from '../public/js/look-words.js';

const thumb = (file, width = 330, height = 440) => ({ source: `https://upload.wikimedia.org/x/${file}`, width, height });
const page = (index, title, description, file, w, h) => ({ index, title, description, pageimage: file, thumbnail: file ? thumb(file, w, h) : undefined, fullurl: `https://en.wikipedia.org/wiki/${title.replace(/ /g, '_')}` });
const wiki = (...pages) => { const asked = []; return { asked, fetchImpl: async (url, o) => { asked.push([String(url), o]); return { ok: true, status: 200, json: async () => ({ query: { pages: Object.fromEntries(pages.map((p, i) => [i, p])) } }) }; } }; };

test('the search link has the title, its kind and "art style", or who drew the book', () => {
  assert.equal(new URL(searchUrl({ t: 'Tron', k: 'film' })).searchParams.get('q'), 'Tron film art style');
  assert.equal(new URL(searchUrl({ t: 'The Divine Comedy', k: 'book', by: 'Gustave Doré' })).searchParams.get('q'), 'The Divine Comedy Gustave Doré illustrations');
  assert.match(searchUrl({ t: 'Tom & Jerry', k: 'tv' }), /^https:\/\/www\.google\.com\/search\?.*Tom\+%26\+Jerry/);
});

test('the page has to be that title and that kind', () => {
  const film = { t: 'Dune', k: 'film' };
  assert.equal(isThatTitle({ title: 'Dune (novel)', description: '1965 novel by Frank Herbert' }, film), false);
  assert.equal(isThatTitle({ title: 'Dune (2021 film)', description: '2021 film' }, film), true);
  assert.equal(isThatTitle({ title: 'The Fall of the House of Usher', description: 'series' }, { t: 'The Fall', k: 'tv' }), false);
  assert.equal(isThatTitle({ title: 'Aeon Flux (film)', description: '2005 film' }, { t: 'Aeon Flux', k: 'tv' }), false);
  assert.equal(isThatTitle({ title: 'Æon Flux', description: 'American animated television series' }, { t: 'Æon Flux', k: 'tv' }), true);
});

test('logos, icons and strips are no picture of how it looks', () => {
  const t = { t: 'Superhot', k: 'game' };
  assert.equal(isPictureOfIt({ pageimage: 'Superhot_logo.png', thumbnail: thumb('a.png') }, t), false);
  assert.equal(isPictureOfIt({ pageimage: 'Superhot.svg', thumbnail: thumb('a.svg.png') }, t), false);
  assert.equal(isPictureOfIt({ pageimage: 'Banner.png', thumbnail: thumb('a.png', 330, 100) }, t), false);
  assert.equal(isPictureOfIt({ pageimage: 'Cover.png', thumbnail: { source: 'https://elsewhere.example/a.png', width: 330, height: 440 } }, t), false);
  assert.equal(isPictureOfIt({ pageimage: 'Superhot_cover.png', thumbnail: thumb('a.png') }, t), true);
});

test('only the title and its kind are sent, and it is asked once a visit', async () => {
  const w = wiki(page(1, 'Hades (video game)', '2020 video game', 'Hades_cover_art.jpg'));
  const t = { t: 'Hades', k: 'game' };
  const got = await findPicture(t, w);
  assert.equal(got.title, 'Hades (video game)');
  assert.match(got.page, /^https:\/\/en\.wikipedia\.org\//);
  await findPicture(t, w);
  assert.equal(w.asked.length, 1);
  assert.equal(new URL(w.asked[0][0]).searchParams.get('gsrsearch'), 'Hades video game');
  assert.deepEqual([w.asked[0][1].credentials, w.asked[0][1].referrerPolicy], ['omit', 'no-referrer']);
  assert.equal(knownPicture(t), got);
});

test('the exact name comes first, and two of one name give none', async () => {
  const max = await findPicture({ t: 'Mad Max', k: 'film' }, wiki(page(1, 'Mad Max: Fury Road', '2015 film', 'Fury.jpg'), page(2, 'Mad Max (film)', '1979 film', 'Max.jpg')));
  assert.equal(max.title, 'Mad Max (film)');
  const two = await findPicture({ t: 'Ghost in the Shell', k: 'film' }, wiki(page(1, 'Ghost in the Shell (2017 film)', '2017 film', 'a.jpg'), page(2, 'Ghost in the Shell (1995 film)', '1995 anime film', 'b.jpg')));
  assert.equal(two, null, 'nobody can say which was meant');
});

test('when Wikipedia says wait, nothing is asked until then, and it is not called "no picture"', async () => {
  let n = 0, clock = 1000;
  const refuse = { fetchImpl: async () => { n += 1; return { ok: false, status: 429, headers: { get: () => '20' } }; }, now: () => clock };
  await assert.rejects(findPicture({ t: 'Furi', k: 'game' }, refuse), { code: 'busy' });
  await assert.rejects(findPicture({ t: 'Cuphead', k: 'game' }, refuse), { code: 'busy' });
  assert.equal(n, 1);
  assert.equal(knownPicture({ t: 'Furi', k: 'game' }), undefined, 'so it can be asked again');
  clock += 21000;
  assert.equal((await findPicture({ t: 'Furi', k: 'game' }, { ...wiki(page(1, 'Furi', '2016 video game', 'Furi_cover.jpg')), now: () => clock })).title, 'Furi');
});

test('the hover picture is off on the live site until somebody switches it on', () => {
  assert.equal(titlePicturesOn({}, false), false);
  assert.equal(titlePicturesOn({ K_SERVICE: 'forge' }, true), false);
  assert.equal(titlePicturesOn({}, true), true);
  assert.equal(titlePicturesOn({ FORGE_TITLE_PICTURES: 'on', K_SERVICE: 'forge' }, false), true);
  assert.equal(titlePicturesOn({ FORGE_TITLE_PICTURES: 'off' }, true), false);
});

test('a book is offered only for the pictures in it, with who drew them', async () => {
  const ENV = { FORGE_AI_PROVIDER: 'genmedia', GENMEDIA_API_KEY: 'test-key', GENMEDIA_BASE_URL: 'https://genmedia.test/api/v1' };
  const list = [{ t: 'Good Omens', k: 'book' }, { t: 'The Divine Comedy', k: 'book' }, { t: 'Watchmen', k: 'book' }, { t: 'Moby Dick', k: 'book' }];
  const answer = JSON.stringify({ list: [[1, true, 12, 0, ''], [2, true, 12, 3, 'Gustave Doré'], [3, true, 16, 3, 'Dave Gibbons'], [4, true, 12, 3, 'various artists']] });
  const json = (o) => ({ ok: true, status: 200, json: async () => o, text: async () => JSON.stringify(o) });
  const fetchImpl = async (url, init) => (init && init.method === 'POST' ? json({ id: 'j1' }) : String(url).includes('/jobs/') ? json({ status: 'completed', media_item_ids: ['j1'] }) : json({ text: answer }));
  const rated = await checkTitles(list, { model: 'm', env: ENV, fetchImpl, pollMs: 1 });
  assert.deepEqual(list.map((x) => [rated(x), rated.by(x)]), [[99, ''], [12, 'Gustave Doré'], [16, 'Dave Gibbons'], [99, '']]);
});

test('who drew the book is told to the look-up and to no painter', () => {
  const look = 'The Divine Comedy (book, pictures by Gustave Doré)';
  const got = cleanBrief({ titles: [{ typed: look, name: 'The Divine Comedy', is: 'an illustrated poem', known: true, style: 'Fine engraved lines by Doré' }, { typed: 'Gustave Doré', name: 'Gustave Doré', is: 'an artist', known: true, style: 'engraving' }],
    surfaces: 'Rough paper', made: 'Engraved by Gustave Doré in fine black lines on paper', colours: 'Only black, greys and white', light: 'One hard beam from above, as Doré does', shapes: 'Gnarled and twisting', materials: 'Ink', detail: 'Dense', air: 'Hazy', avoid: 'Flat fills', touches: [], label: 'Ink engraving', lightLabel: 'One hard beam', ids: {} }, { look }, loadWorldLists());
  assert.deepEqual(got.titles, ['The Divine Comedy']);
  assert.doesNotMatch(JSON.stringify([got.made, got.light, got.about[0].style]), /Dor[eé]/);
  assert.equal(lookSaid({ lookText: look, lookBrief: { look, titles: ['The Divine Comedy'] } }), '');
  assert.equal(wordsLeft('Hellboy (book, pictures by Mike Mignola)', { titles: ['Hellboy'] }), '');
});
