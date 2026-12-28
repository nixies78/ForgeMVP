/**
 * two-boxes.js - the two boxes the guide opens with (2026-12-28, Edward: "we're really looking to get the mechanics of the game and how it
 * plays ... maybe we have 2 boxes going").
 *
 *   playsLike   "Which games play most like yours?"   the games it is close to, for HOW THEY PLAY only
 *   desc        "What do you do in your game?"        the creator's own game: it wins where the two disagree
 *
 * Both are kept on the route, the design and the design record. Every game made before this has one description; it stays in `desc`.
 * A game named in the first box never says where the creator's game is set, what it is about or how it looks: anything that reads a
 * description for the look (the pictures, the sketches, the feeling) reads `desc` alone.
 *
 * Pure: no DOM, no network. Used by the pages and by the server.
 */

/** The most characters each box takes. */
export const MAX_LIKE = 600;
export const MAX_WORDS = 1200;

/** The text as stored: one tidy block, trimmed, within the limit. */
export const cleanWords = (text, max = MAX_WORDS) => String(text == null ? '' : text).replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);

/** What the pages, a saved game or a request hold, as { like, text }. A plain string is an old single description. */
export function boxesOf(from) {
  if (!from || typeof from !== 'object') return { like: '', text: cleanWords(from) };
  return { like: cleanWords(from.playsLike !== undefined ? from.playsLike : from.like, MAX_LIKE), text: cleanWords(from.desc !== undefined ? from.desc : from.text) };
}

/** Both boxes as one text, for finding the games they name and counting their words. */
export function bothBoxes(from) {
  const { like, text } = boxesOf(from);
  return [like, text].filter(Boolean).join('.\n');
}

/** The two boxes as an AI reads them, each with what it is for. One box alone is given under its own heading too. */
export function boxesForAi(from) {
  const { like, text } = boxesOf(from);
  return [
    like ? `BOX 1, the games it plays most like (for how they PLAY only):\n${like}` : '',
    text ? `BOX 2, what you do in the creator's own game:\n${text}` : ''
  ].filter(Boolean).join('\n\n');
}

/** "Doom, but with the wall-running from Titanfall": one thing is borrowed from the second game, so the first is the one it plays like. */
const BORROWS = /\b(with|plus|and|using|add|adding)\b[^.;\n]{2,70}?\b(from|of|out of|like in|as in)\b/i;
export const borrows = (text) => BORROWS.test(String(text || ''));

/** One line for the document and the prompts that write it, or ''. */
export const playsLikeLine = (record) => cleanWords(record && record.playsLike, MAX_LIKE);
