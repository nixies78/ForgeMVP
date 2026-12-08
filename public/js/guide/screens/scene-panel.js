/**
 * The preview panel beside a question (the Style lab's picture, merged into the guide on 2026-12-07): the game builds up as
 * the creator answers. It reads the session's own record, so it never asks anything twice. `over` shows a thing for a moment
 * (a hovered palette, a hovered UI kit) without changing the answer.
 */

import { h } from '../dom.js';
import { createScene } from '../../style/scene.js';
import { recordFromState } from '../state.js';

/** The session as a record with its confirmed flags, as the look rules read it. */
export const previewRecord = (ctx) => ({ ...recordFromState(ctx.state), confirmed: { ...ctx.state.design.confirmed } });

/** A panel: { host, scene, refresh(over) }. Drawn once, then refreshed. */
export function scenePanel(ctx, { tabs = true, extra = null, rich = false } = {}) {
  const host = h('aside', { class: 'g-scene-col', 'aria-label': 'Preview of your game so far' });
  const scene = createScene(host, { tabs, rich });
  if (extra) host.append(extra);
  const refresh = (over = {}) => scene.update(ctx.lib, previewRecord(ctx), over);
  refresh();
  return { host, scene, refresh };
}

/** `content` (a node or fragment) with the panel beside it. Returns { node, panel }. */
export function withScene(ctx, content, options = {}) {
  const panel = scenePanel(ctx, options);
  return { node: h('div', { class: 'g-scene-layout' }, h('div', { class: 'g-scene-main' }, content), panel.host), panel };
}
