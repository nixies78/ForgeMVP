/**
 * title-pictures.mjs - the switch for the picture a title shows while it is pointed at (2026-12-30, public/js/guide/title-peek.js). The page itself asks
 * Wikipedia; nothing goes through this server and nothing is kept. Many of those pictures are posters and covers somebody owns, so it is OFF unless
 * FORGE_TITLE_PICTURES=on. On the creator's own computer (--live) it is on. The image search link beside a title has no switch.
 *
 * GET /api/title-pictures  ->  { on: true | false }
 */
import { sendJson } from './genmedia.mjs';

export const TITLE_PICTURES_PATH = '/api/title-pictures';
export const titlePicturesOn = (env = process.env, local = false) => {
  const v = String(env.FORGE_TITLE_PICTURES || '').trim().toLowerCase();
  if (v) return v === 'on';
  return Boolean(local && !env.K_SERVICE);
};
export const createTitlePicturesHandler = ({ env = process.env, local = false } = {}) => (req, res) => sendJson(res, req.method === 'GET' ? 200 : 405, req.method === 'GET' ? { on: titlePicturesOn(env, local) } : { ok: false, error: 'Use GET.' });
