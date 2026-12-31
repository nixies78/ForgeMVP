/**
 * hud.js - the three example screens of the look pages: title, menu and playing. Drawn over the game's own picture, in its colours,
 * lettering and menu style. Every part can be switched off.
 *
 * Everything here returns markup. Whatever the creator typed goes through e() first.
 */
import { C } from './colour.js';
import { I } from './icons.js';
import { KIT } from './kit.js';
import { S } from './now.js';
import { TITLE } from './title.js';

export const HUD = (() => {
  const i = I.i, e = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bar = (v, c = 'm', w = 22, ic = '') => `<span class="hbar" style="width:${w}cqw">${ic ? i(ic) : ''}<b><i class="c-${c}" style="--v:${v}%"></i></b></span>`;
  const chip = (ic, t, big) => `<span class="hchip${big ? ' big' : ''}">${ic ? i(ic) : ''}<em>${e(t)}</em></span>`;
  const slot = (ic, k, cd, c = 'm') => `<span class="hslot c-${c}">${i(ic)}${cd ? `<u style="--cd:${cd}%"></u>` : ''}${k ? `<small>${k}</small>` : ''}</span>`;
  const mapSvg = (road) => `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="var(--d)"/><path d="M-5 70C20 60 30 80 50 62s30-8 60-30v70H-5z" fill="var(--s)" opacity=".55"/><path d="M10-5C22 25 5 45 28 58s42-8 52 12 8 30 20 40" fill="none" stroke="var(--l)" stroke-width="${road ? 7 : 3}" opacity=".55"/><circle cx="66" cy="34" r="5" fill="var(--a)"/><path d="M50 42l7 17-7-4-7 4z" fill="var(--l)"/></svg>`;
  const face = () => S.hero().src ? `<img src="${e(S.hero().src)}" alt="">` : i('person');
  const h = () => S.words();
  const KEYS = { shooter: ['hammer', 'bolt', 'flame', 'skull'], def: ['sword', 'bolt', 'flame', 'shield', 'heart', 'star'] };

  /* id, name, where, picture, on to begin with */
  const PLAY = {
    shooter: () => [
      ['cross', 'Crosshair', 'left:50%;top:50%;translate:-50% -50%', '<span class="hret"></span>'],
      ['health', 'Health', 'left:3%;bottom:5%', `<div class="hpanel row"><strong class="num">86</strong>${bar(86, 'm', 17, 'heart')}</div>`],
      ['armour', 'Armour', 'left:3%;bottom:17%', `<div class="hpanel thin">${bar(45, 's', 17, 'shield')}</div>`],
      ['ammo', 'Ammo', 'right:3%;bottom:5%', `<div class="hpanel row"><span class="lab">${e(h().item)}</span><strong class="num">24</strong><span class="dim">/ 96</span></div>`],
      ['wave', 'Wave or goal', 'left:3%;top:5%', `<div class="hpanel"><span class="lab">${e(h().goal)}</span><strong>${e(h().goal2 || 'Stay alive')}</strong></div>`],
      ['compass', 'Compass', 'left:50%;top:5%;translate:-50% 0', '<div class="hcomp"><span>NW</span><i></i><span>N</span><i></i><b>NE</b><i></i><span>E</span><i></i><span>SE</span></div>'],
      ['map', 'Minimap', 'right:3%;top:5%', `<div class="hmap">${mapSvg()}</div>`, false],
      ['hit', 'Hit marker', 'left:50%;top:50%;translate:-50% -50%', '<svg class="hx big" viewBox="0 0 40 40"><path d="M6 6l8 8M34 6l-8 8M6 34l8-8M34 34l-8-8" stroke="var(--a)" stroke-width="3"/></svg>', false],
      ['streak', 'Score pop-up', 'left:62%;top:40%', '<div class="hpop">+250</div>'],
    ],
    adventure: () => [
      ['compass', 'Compass', 'left:50%;top:5%;translate:-50% 0', '<div class="hcomp"><span>W</span><i></i><span>NW</span><i></i><b>N</b><i></i><span>NE</span><i></i><span>E</span></div>'],
      ['quest', 'Quest tracker', 'right:3%;top:14%', `<div class="hpanel"><span class="lab">${i('star')} Quest</span><strong>${e(h().goal)}</strong><span class="dim">${e(h().goal2)}</span></div>`],
      ['bars', 'Health and stamina', 'left:3%;bottom:5%', `<div class="hpanel thin col">${bar(78, 'm', 21, 'heart')}${bar(54, 's', 17, 'bolt')}</div>`],
      ['item', 'Item in hand', 'right:3%;bottom:5%', `<div class="hslots">${slot('bag', '', 0, 's')}${slot('flame', '', 0, 'a')}</div>`],
      ['map', 'Minimap', 'left:3%;top:5%', `<div class="hmap">${mapSvg()}</div>`, false],
      ['prompt', 'Button hint', 'left:58%;top:58%', `<div class="hprompt"><b>E</b> ${e(h().prompt)}</div>`],
      ['place', 'Place name', 'left:50%;top:22%;translate:-50% 0', `<div class="hplace"><span>You have found</span><strong>${e(h().place)}</strong></div>`, false],
      ['coins', 'Money', 'right:3%;top:5%', chip('coin', h().score)],
    ],
    abilities: () => [
      ['hot', 'Ability bar', 'left:50%;bottom:4%;translate:-50% 0', `<div class="hslots">${['sword', 'bolt', 'flame', 'shield', 'star', 'leaf'].map((x, n) => slot(x, n + 1, [0, 60, 0, 30, 0, 80][n], n === 4 ? 'a' : 'm')).join('')}</div>`],
      ['life', 'Health', 'left:15%;bottom:4%', '<div class="horb c-m"><i style="--v:72%"></i><b>720</b></div>'],
      ['mana', 'Energy', 'right:15%;bottom:4%', '<div class="horb c-s"><i style="--v:48%"></i><b>240</b></div>'],
      ['buffs', 'Status effects', 'left:50%;bottom:17%;translate:-50% 0', `<div class="hslots tiny">${slot('flame', '', 40, 'a')}${slot('heart', '', 0, 's')}${slot('eyes', '', 70)}</div>`],
      ['map', 'Minimap', 'right:3%;top:5%', `<div class="hmap">${mapSvg()}</div>`],
      ['unit', 'Bars over enemies', 'left:60%;top:34%', bar(62, 'a', 9)],
      ['quest', 'Goal', 'left:3%;top:5%', `<div class="hpanel"><span class="lab">Goal</span><strong>${e(h().goal)}</strong></div>`],
      ['level', 'Level bar', 'left:0;right:0;bottom:0', '<div class="hxp"><i style="width:64%"></i></div>'],
    ],
    command: () => [
      ['res', 'Resources', 'left:50%;top:3%;translate:-50% 0', `<div class="hpanel row wide">${chip('coin', '1,240')}${chip('tree', '380')}${chip('person', '46 / 60')}${chip('hammer', '3')}<span class="lab">Year 12</span></div>`],
      ['map', 'Minimap', 'left:2%;bottom:3%', `<div class="hmap sq">${mapSvg()}</div>`],
      ['unit', 'What you selected', 'left:50%;bottom:3%;translate:-50% 0', `<div class="hpanel row"><span class="hface">${i('shield')}</span><div><strong style="display:block">Watchtower</strong>${bar(80, 'm', 16)}<span class="dim">Range 6 · Level 2</span></div></div>`],
      ['build', 'Build buttons', 'right:2%;bottom:3%', `<div class="hgrid">${['hammer', 'tree', 'shield', 'sword', 'coin', 'flame', 'gear', 'key', 'bag'].map((x) => slot(x, '', 0, 's')).join('')}</div>`],
      ['alert', 'Alerts', 'left:2%;top:14%', `<div class="hpanel row">${i('bolt')}<strong>The north gate needs repair</strong></div>`],
      ['speed', 'Game speed', 'right:2%;top:3%', `<div class="hslots tiny">${slot('pause')}${slot('arrow', '', 0, 'a')}</div>`],
    ],
    cards: () => [
      ['hand', 'Your cards', 'left:50%;bottom:0;translate:-50% 0', `<div class="hhand">${['sword', 'shield', 'flame', 'bolt', 'heart'].map((x, n) => `<span style="--r:${(n - 2) * 7}deg;--y:${Math.abs(n - 2) ** 2 * .7}cqw"><b>${[1, 1, 2, 0, 3][n]}</b>${i(x)}<em>${['Strike', 'Guard', 'Burn', 'Quick', 'Mend'][n]}</em></span>`).join('')}</div>`],
      ['draw', 'Draw pile', 'left:2.5%;bottom:4%', `<div class="hpile">${i('card')}<b>18</b></div>`],
      ['disc', 'Discard pile', 'right:2.5%;bottom:4%', `<div class="hpile alt">${i('card')}<b>7</b></div>`],
      ['energy', 'Energy', 'left:12%;bottom:15%', '<div class="horb c-a sm"><i style="height:100%"></i><b>3/3</b></div>'],
      ['end', 'End turn', 'right:3%;bottom:24%', '<div class="hbtn a">End turn</div>'],
      ['intent', 'What the enemy will do', 'left:66%;top:20%', `<div class="hpanel row">${i('sword')}<strong>12</strong></div>`],
      ['foe', 'Enemy health', 'left:63%;top:60%', bar(70, 'm', 14)],
      ['me', 'Your health', 'left:3%;top:5%', `<div class="hpanel row">${bar(82, 'm', 16, 'heart')}<strong>66 / 80</strong></div>`],
      ['gold', 'Money and floor', 'right:3%;top:5%', `<div class="hpanel row">${chip('coin', '142')}<span class="lab">Floor 6</span></div>`],
    ],
    turns: () => [
      ['order', 'Turn order', 'left:50%;top:4%;translate:-50% 0', `<div class="hslots">${['person', 'skull', 'shield', 'leaf', 'skull'].map((x, n) => slot(x, '', 0, n ? 's' : 'a')).join('')}</div>`],
      ['cmd', 'What to do', 'left:3%;bottom:5%', '<div class="hmenu"><b>Attack</b><span>Skill</span><span>Item</span><span>Defend</span></div>'],
      ['party', 'Your party', 'right:3%;bottom:5%', `<div class="hpanel col">${[[h().who, 84, 60], ['Companion', 52, 90], ['Healer', 100, 30]].map((q) => `<div class="hparty"><strong>${e(q[0])}</strong>${bar(q[1], 'm', 10)}${bar(q[2], 's', 7)}</div>`).join('')}</div>`],
      ['dmg', 'Damage numbers', 'left:60%;top:34%', '<div class="hpop">128</div>'],
      ['target', 'Enemy name', 'left:56%;top:22%', `<div class="hpanel thin"><strong>${e(h().foe || 'Rival')}</strong>${bar(66, 'a', 13)}</div>`],
      ['tip', 'What a move does', 'left:21%;bottom:5%', '<div class="hpanel thin"><span>Hits one enemy. No cost.</span></div>'],
    ],
    arcade: () => S.board() ? [
      ['board', 'The board', 'left:50%;top:50%;translate:-50% -50%', board()],
      ['next', 'Next piece', 'left:68%;top:8%', `<div class="hpanel"><span class="lab">Next</span>${piece('T')}${piece('L')}</div>`],
      ['hold', 'Held piece', 'right:68%;top:8%', `<div class="hpanel"><span class="lab">Hold</span>${piece('I')}</div>`],
      ['score', 'Score', 'right:68%;top:46%', `<div class="hpanel"><span class="lab">Score</span><strong class="num sm">${e(h().score)}</strong></div>`],
      ['lines', 'Rows cleared', 'right:68%;top:67%', '<div class="hpanel"><span class="lab">Rows</span><strong class="num sm">37</strong></div>'],
      ['level', 'Level', 'left:68%;top:67%', '<div class="hpanel"><span class="lab">Level</span><strong class="num sm">4</strong></div>'],
      ['timer', 'Timer', 'right:3%;top:16%', chip('', '02:41'), false],
      ['pause', 'Pause', 'right:3%;top:5%', `<div class="hround">${i('pause')}</div>`],
    ] : S.sort() === 'sport' ? [
      ['score', 'Score', 'left:50%;top:5%;translate:-50% 0', '<div class="hpanel row"><span class="lab">You</span><strong class="num sm">2 : 1</strong><span class="lab">Them</span></div>'],
      ['timer', 'Timer', 'left:3%;top:5%', chip('', '02:41')],
      ['pause', 'Pause', 'right:3%;top:5%', `<div class="hround">${i('pause')}</div>`],
      ['prompt', 'Button hint', 'left:42%;top:66%', '<div class="hprompt"><b>E</b> Hit it</div>'],
      ['power', 'How hard', 'left:50%;bottom:5%;translate:-50% 0', bar(60, 'a', 26), false],
    ] : S.sort() === 'tricks' ? [
      ['score', 'Score', 'left:3%;top:5%', chip('star', '12,480', true)],
      ['timer', 'Timer', 'left:50%;top:5%;translate:-50% 0', chip('', '01:24')],
      ['pause', 'Pause', 'right:3%;top:5%', `<div class="hround">${i('pause')}</div>`],
      ['combo', 'Tricks in a row', 'left:50%;bottom:14%;translate:-50% 0', '<div class="hcombo"><b>4</b><span>tricks</span></div>'],
      ['balance', 'Balance', 'left:50%;bottom:5%;translate:-50% 0', bar(55, 'a', 26)],
    ] : [
      ['hearts', 'Lives', 'left:3%;top:5%', `<div class="hhearts">${i('heart')}${i('heart')}${i('heart', 'off')}</div>`],
      ['score', 'Found so far', 'left:50%;top:5%;translate:-50% 0', chip('star', h().score, true)],
      ['timer', 'Timer', 'right:11%;top:5%', chip('', '02:41'), false],
      ['pause', 'Pause', 'right:3%;top:5%', `<div class="hround">${i('pause')}</div>`],
      ['prompt', 'Button hint', 'left:42%;top:66%', '<div class="hprompt"><b>E</b> Hold on</div>'],
      ['prog', 'How far you are', 'left:50%;bottom:5%;translate:-50% 0', bar(35, 'a', 26), false],
    ],
    versus: () => [
      ['p1', 'Player 1 health', 'left:3%;top:5%', `<div class="hvs"><span class="hface">${face()}</span><div><strong>${e(h().who)}</strong>${bar(76, 'm', 30)}<span class="pips"><i class="on"></i><i class="on"></i><i></i></span></div></div>`],
      ['p2', 'Player 2 health', 'right:3%;top:5%', `<div class="hvs r"><span class="hface">${i('person')}</span><div><strong>Rival</strong>${bar(48, 's', 30)}<span class="pips"><i class="on"></i><i></i><i></i></span></div></div>`],
      ['timer', 'Round timer', 'left:50%;top:4%;translate:-50% 0', '<div class="htimer">47</div>'],
      ['s1', 'Big move, player 1', 'left:3%;bottom:5%', `<div class="hpanel row"><span class="lab">${e(h().item)}</span>${bar(100, 'a', 18)}</div>`],
      ['s2', 'Big move, player 2', 'right:3%;bottom:5%', `<div class="hpanel row">${bar(40, 'a', 18)}<span class="lab">Big move</span></div>`],
      ['combo', 'Combo count', 'left:6%;top:36%', '<div class="hcombo"><b>7</b><span>hits!</span></div>'],
      ['call', 'Round call', 'left:50%;top:42%;translate:-50% 0', '<div class="hcall">Round 3</div>', false],
    ],
    vehicle: () => [
      ['speed', 'Speed', 'right:3%;bottom:5%', '<div class="hdial"><svg viewBox="0 0 100 100"><path d="M20 82A42 42 0 1180 82" fill="none" stroke="var(--d)" stroke-width="11"/><path d="M20 82A42 42 0 0168 12" fill="none" stroke="var(--a)" stroke-width="11"/></svg><b>184</b><span>km/h</span></div>'],
      ['gear', 'Gear', 'right:21%;bottom:5%', '<div class="hpanel"><span class="lab">Gear</span><strong class="num">4</strong></div>'],
      ['map', 'Track map', 'left:3%;bottom:5%', `<div class="hmap">${mapSvg(true)}</div>`],
      ['pos', 'Position', 'left:3%;top:5%', '<div class="hcombo"><b>2</b><span>of 12</span></div>'],
      ['lap', 'Lap', 'right:3%;top:5%', '<div class="hpanel"><span class="lab">Lap 2 of 3</span><strong>1:24.08</strong></div>'],
      ['boost', 'Boost', 'left:50%;bottom:5%;translate:-50% 0', `<div class="hpanel thin">${bar(70, 'a', 24, 'bolt')}</div>`],
    ],
    survival: () => [
      ['edge', 'Edges darken when hurt', 'inset:0', '<div class="hedge"></div>'],
      ['wrist', 'Health on the body', 'left:41%;top:56%', '<div class="hwrist"><i></i><i></i><i></i><i class="off"></i></div>'],
      ['prompt', 'Button hint', 'left:57%;top:60%', '<div class="hprompt"><b>E</b> Listen</div>'],
      ['ammo', 'Count on the tool', 'left:62%;bottom:16%', '<div class="hdig">06</div>'],
      ['map', 'Map in your hand', 'left:8%;bottom:-3%', `<div class="hpaper">${mapSvg()}</div>`, false],
      ['breath', 'Breath', 'left:50%;bottom:5%;translate:-50% 0', bar(60, 'l', 16), false],
    ],
    story: () => [
      ['talk', 'What they say', 'left:50%;bottom:4%;translate:-50% 0', `<div class="htalk"><strong>${e(h().who)}</strong><p>${e(h().say)}</p></div>`],
      ['face', 'Who is talking', 'left:5%;bottom:26%', `<div class="hbust">${face()}</div>`],
      ['pick', 'Choices', 'right:5%;top:24%', '<div class="hmenu"><b>Ask about the bridge</b><span>Say nothing</span><span>Tell the truth</span></div>'],
      ['tools', 'Save, skip and log', 'right:4%;top:4%', '<div class="htools"><span>Save</span><span>Skip</span><span>Log</span></div>'],
      ['prompt', 'Look closer', 'left:46%;top:42%', `<div class="hround">${i('eye')}</div>`],
    ],
  };
  const SH = { I: ['1111'], T: ['111', '010'], L: ['100', '111'], S: ['011', '110'], O: ['11', '11'] }, CO = { I: 'a', T: 'm', L: 's', S: 'x', O: 'l' };
  const piece = (k) => `<div class="hpiece" style="--n:${SH[k][0].length}">${SH[k].map((r) => [...r].map((c) => `<i class="${c === '1' ? 'c-' + CO[k] : ''}"></i>`).join('')).join('')}</div>`;
  const board = () => { const R = ['..........', '..........', '...ppp....', '....p.....', '..........', '..........', '..........', '..........', '..........', 's.........', 'sss....xx.', 'aaaa..xxll', 'mm.sss.all', 'mmxxs..all', '.xxllaaaam'.replace('.', 'm')]; return `<div class="hboard">${R.map((r) => [...r].map((c) => `<i class="${c === '.' ? '' : 'c-' + c}"></i>`).join('')).join('')}</div>`; };

  const TITLES = () => [
    ['logo', 'Logo', 'left:50%;top:39%;translate:-50% -50%;width:70%', `<div class="hlogo">${TITLE.now()}</div>`],
    ['start', 'Press to start', `left:50%;bottom:20%;translate:-50% 0`, '<div class="hstart">Press any button</div>'],
    ['modes', 'Quick buttons', 'left:50%;bottom:7%;translate:-50% 0', `<div class="hrow"><div class="hbtn a">${e(h().menu[0])}</div><div class="hbtn">Settings</div></div>`, false],
    ...(h().line ? [['line', 'One-line pitch', 'left:50%;top:67%;translate:-50% 0', `<div class="hline">${e(h().line)}</div>`]] : []),
    ['ver', 'Version number', 'right:2%;bottom:3%', '<span class="hver">Version 0.1</span>'],
    ['age', 'Age rating', 'left:2%;bottom:3%', `<span class="hage">${S.age()}+</span>`],
  ];
  const MENU = () => { const m = S.hero(), L = h().menu; return [
    ['items', 'Menu list', 'left:6%;top:30%', `<div class="hmenu lg">${L.map((x, n) => n ? `<span>${e(x)}</span>` : `<b>${e(x)}</b>`).join('')}</div>`],
    ['logo', 'Small logo', 'left:4%;top:5%;width:25%', `<div class="hlogo l">${TITLE.now()}</div>`],
    ...(m.src ? [['hero', 'Your character', 'right:7%;top:12%', `<div class="hpanel herocard"><img src="${e(m.src)}" alt=""><strong>${e(h().who)}</strong></div>`]] : []),
    ['save', 'Last save', 'left:6%;bottom:6%', `<div class="hpanel thin row">${i('key')}<span>${e(h().place)}</span></div>`],
    ['help', 'Button hints', 'right:4%;bottom:5%', '<div class="htools"><span>Choose</span><span>Back</span></div>'],
    ['coins', 'Money', 'right:4%;top:4%', chip('coin', '340'), false],
  ]; };
  const parts = (scr) => (scr === 'title' ? TITLES() : scr === 'menu' ? MENU() : (PLAY[S.layout()] || PLAY.arcade)()).map(([id, name, pos, html, on = true]) => { const key = scr + ':' + (scr === 'play' ? S.layout() + ':' : '') + id, p = S.parts()[key]; return { key, name, pos, html, on: p ?? on }; });
  const vars = (r = S.hudRoles()) => { const txt = C.contrast(r.light, r.dark) >= 4.5 ? r.light : C.on(r.dark); return `--d:${r.dark};--m:${r.main};--l:${txt};--a:${r.accent};--s:${r.second};--x:${r.extra};--on-m:${C.on(r.main, r.dark)};--on-a:${C.on(r.accent, r.dark)};--on-s:${C.on(r.second, r.dark)};--hf:'${S.font()}'`; };
  /* Single colour: grey menus, with the colour only on the choice you are on, and on one thing while playing. */
  const POP = { shooter: 'health', adventure: 'bars', abilities: 'life', command: 'unit', cards: 'me', turns: 'party', arcade: 'hearts', versus: 'p1', vehicle: 'boost', survival: 'wrist' };
  function popped(p, scr) {
    const r = S.popRoles(); if (!r) return p; const k = KIT(S.skin(), r), v = vars(r), id = p.key.split(':').pop();
    if (p.html.includes('class="hmenu')) return { ...p, html: p.html.replace('<b>', `<b class="${k}" style="${v}">`) };
    if (id === 'board') return { ...p, html: p.html.replace('class="hboard"', `class="hboard" style="--p:${r.main}"`) };
    return scr === 'play' && id === POP[S.layout()] ? { ...p, html: `<div class="pop ${k}" style="${v}">${p.html}</div>` } : p;
  }
  function stage(scr, o = {}) {
    const tint = S.pal().c, src = scr === 'play' ? S.play() : S.world();
    return `<div class="hud skin-${S.skin()} ${KIT(S.skin(), S.hudRoles())} scr-${scr} set-${S.palType()}" style="${vars()}"><canvas class="bg" data-src="${e(src)}" data-c="${tint.join()}" data-mode="${S.palType()}" data-w="${o.w || 960}"></canvas>${parts(scr).filter((p) => p.on).map((p) => popped(p, scr)).map((p) => o.edit ? `<button type="button" class="hp" data-a="part:${p.key}" style="${p.pos}" title="Hide: ${e(p.name)}" aria-label="Hide ${e(p.name)}">${p.html}</button>` : `<div class="hp" style="${p.pos}">${p.html}</div>`).join('')}</div>`;
  }
  return { stage, parts, vars, face };
})();
