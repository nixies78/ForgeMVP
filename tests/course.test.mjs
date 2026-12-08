import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isVideoId, embedUrl, thumbUrl, readLessons } from '../public/js/course.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(await readFile(path.join(root, 'public/data/course.json'), 'utf8'));

test('the course data lists the four lessons in order, each with a title and a one-line description', () => {
  const lessons = readLessons(data);
  assert.deepEqual(lessons.map((l) => l.id), ['project-setup', 'basic-navigation', 'basic-actor-manipulation', 'player-spawner']);
  for (const l of lessons) {
    assert.ok(l.title && l.description, l.id);
    assert.ok(l.description.length < 120 && !l.description.includes('\n'), `${l.id} description is one short line`);
  }
});

test('every youtube value in the data file is empty or a real-looking video id, and the lessons without a link are shown as coming soon', () => {
  for (const l of data.lessons) assert.ok(l.youtube === '' || isVideoId(l.youtube), l.id);
  const byId = Object.fromEntries(readLessons(data).map((l) => [l.id, l.youtube]));
  assert.equal(byId['project-setup'], 'O3BNIQh06j0');
  assert.equal(byId['basic-actor-manipulation'], '_cJbnqGPs_M');
  assert.equal(byId['basic-navigation'], '');
  assert.equal(byId['player-spawner'], '');
});

test('a bad id or a whole link is refused rather than put in the page', () => {
  assert.equal(isVideoId('https://youtu.be/O3BNIQh06j0'), false);
  assert.equal(isVideoId('a"><script>'), false);
  assert.equal(readLessons({ lessons: [{ title: 'x', youtube: 'bad id!' }] })[0].youtube, '');
  assert.deepEqual(readLessons(null), []);
  assert.deepEqual(readLessons({ lessons: [{ description: 'no title' }] }), []);
});

test('the player uses the no-cookie address and the thumbnail is the only thing the page loads before a click', () => {
  assert.match(embedUrl('O3BNIQh06j0'), /^https:\/\/www\.youtube-nocookie\.com\/embed\/O3BNIQh06j0/);
  assert.match(thumbUrl('O3BNIQh06j0'), /^https:\/\/i\.ytimg\.com\/vi\/O3BNIQh06j0\//);
});

test('course.html is a page of the app: the shared header with a Course link, its module, and no video files in the repo', async () => {
  const html = await readFile(path.join(root, 'public/course.html'), 'utf8');
  assert.match(html, /href="course\.html">Course<\/a>/);
  assert.match(html, /src="js\/course\.js"/);
  assert.match(html, /id="lessons"/);
  assert.doesNotMatch(html, /<iframe|<video|\.mp4/);
  for (const page of ['index.html', 'randomise.html', 'design-chat.html']) {
    assert.match(await readFile(path.join(root, 'public', page), 'utf8'), /href="course\.html">Course<\/a>/, page);
  }
});
