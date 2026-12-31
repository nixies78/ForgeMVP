/**
 * now.js - the picks the example screens are drawn from. model.js works them out for a game, use() puts them here, and hud.js and title.js
 * read them while they draw. A drawing is made in one go, so there is only ever one set.
 */
import { C } from './colour.js';

let m = {};
export const use = (model) => { m = model; return model; };

export const S = {
  /* 'full', 'limited' or 'single', and the palette: { id, name, c } */
  palType: () => m.range,
  pal: () => m.pal,
  roles: () => C.roles(m.pal.c),
  /** Limited: the strong colour is health and danger, as in the picture, and the second one is what you pick up. Single: greys. */
  hudRoles() {
    const r = C.roles(m.pal.c);
    if (m.range === 'single') return { ...r, main: '#9B9B9E', accent: '#DCDCDE', second: '#6C6C70', extra: '#B9B9BC' };
    if (m.range !== 'limited') return r;
    const p = C.parts(m.pal.c);
    return { ...r, main: p.danger, accent: p.pickup, second: p.danger };
  },
  /** Single colour: the one thing on each screen that gets the colour. */
  popRoles() { const p = m.range === 'single' && m.pal.c[3]; return p ? { ...S.hudRoles(), main: p, accent: p } : null; },
  skin: () => m.skin,
  layout: () => m.layout,
  font: () => m.font,
  titleLook: () => m.titleLook,
  titleArt: () => m.titleArt,
  logo: () => m.logo || {},
  parts: () => m.parts || {},
  hero: () => m.hero || {},
  words: () => m.words,
  board: () => Boolean(m.board),
  sort: () => m.sort || null,
  age: () => m.age,
  world: () => m.world,
  play: () => m.play
};
