/**
 * The Course page (public/course.html): one card per lesson, read from public/data/course.json.
 *
 * Each card has a title, a one-line description and, when the lesson has a YouTube id, a thumbnail with a play
 * button. The player is only built when the thumbnail is clicked (youtube-nocookie, autoplay), so opening the page
 * loads no video code at all. A lesson with no id shows "Video coming soon". The helpers up top touch no DOM, so
 * tests/course.test.mjs can run them in Node.
 */

const ID = /^[A-Za-z0-9_-]{6,20}$/;

/** True for something that looks like a YouTube video id (letters, digits, - and _ only). */
export const isVideoId = (id) => typeof id === 'string' && ID.test(id);

/** The privacy-friendly embed address for an id, with autoplay (used only after a click). */
export const embedUrl = (id) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;

/** The still picture YouTube keeps for a video. */
export const thumbUrl = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/** The lessons from the data file: those with a title, each with a clean id ('' when empty or not a real id). */
export function readLessons(data) {
  const list = data && Array.isArray(data.lessons) ? data.lessons : [];
  return list
    .filter((l) => l && typeof l.title === 'string' && l.title.trim())
    .map((l, i) => ({
      id: String(l.id || `lesson-${i + 1}`),
      title: l.title.trim(),
      description: typeof l.description === 'string' ? l.description.trim() : '',
      youtube: isVideoId(l.youtube) ? l.youtube : ''
    }));
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function card(lesson, number) {
  const c = el('article', 'course-card');
  c.id = lesson.id;
  const media = el('div', 'course-media');
  if (lesson.youtube) {
    const btn = el('button', 'course-play');
    btn.type = 'button';
    btn.setAttribute('aria-label', `Play video: ${lesson.title}`);
    const img = el('img');
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = '';
    img.src = thumbUrl(lesson.youtube);
    btn.append(img, el('span', 'course-play-icon'));
    btn.addEventListener('click', () => {
      const frame = el('iframe');
      frame.src = embedUrl(lesson.youtube);
      frame.title = lesson.title;
      frame.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      media.replaceChildren(frame);
    });
    media.append(btn);
  } else {
    media.classList.add('is-soon');
    media.append(el('span', 'course-soon', 'Video coming soon'));
  }
  const body = el('div', 'course-body');
  body.append(el('p', 'eyebrow', `Lesson ${number}`), el('h2', 'course-title', lesson.title));
  if (lesson.description) body.append(el('p', 'course-desc', lesson.description));
  c.append(media, body);
  return c;
}

/** Fills the page's list. Returns the number of cards made. */
export async function renderCourse(root, url = 'data/course.json') {
  let lessons = [];
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    lessons = readLessons(await res.json());
  } catch (err) {
    root.replaceChildren(el('p', 'course-empty', `Couldn't load the lessons (${err.message}). Reload to try again.`));
    return 0;
  }
  root.replaceChildren(...lessons.map((l, i) => card(l, i + 1)));
  return lessons.length;
}

if (typeof document !== 'undefined') {
  const root = document.getElementById('lessons');
  if (root) renderCourse(root);
}
