// Builds the files of one UI kit pack (SVG parts, greyscale masks, kit.json, tokens.json, README, UEFN MCP steps, fonts note, Verse outline).
// Pure: same code runs in node (tools/build-kits.js, writes public/kits/<id>/) and in the browser (Download UI kit pack, in the creator's colours and shape).
// build(kit, { colors, shape, paletteLabel, shapeLabel, spec }) -> { files:[{path,text}], rasters:[{path,svg,w,h}], statics:[relative paths of icons/ornaments to copy] }
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./kitlib.js')); else root.Kitdocs = factory(root.KitLib); })(typeof self !== 'undefined' ? self : this, function (L) {
  'use strict';
  const ROLE_USE = { main: 'main brand colour: fills, bars, big surfaces', secondary: 'frames, trims, outlines', accent: 'buttons, highlights, ready states', background: 'screen-wide dark or light base', panel: 'panel and card faces', text: 'text and icon ink', warning: 'danger, damage, low health', success: 'positive: done, ready, confirm', life: 'hearts and health icons: always red unless you change it (not part of the 8-colour sets)' };
  const UEFN_NOT_VERIFIED = [
    'That a 9-slice (Box margin) brush can be set through the UEFN MCP. UMG widgets and brushes are reachable, but no one has run this kit through it yet. If not, use Route A (Verse UI), where 9-slice does not exist, and bake each size you need.',
    'That custom fonts can be used for UI text in UEFN. Check which fonts the editor lets you assign. The pack only gives font looks and licences, not font files.',
    'Texture size limits and the cost of many UI textures on a published island. Keep every texture a power of two where you can and check the memory figure in UEFN.',
    'Whether the Verse UI route (texture_block) accepts every part (no 9-slice, no opacity on the block). Test one panel first.',
    'The exact tool and argument names of the UEFN MCP in your build. The steps name them from the notes in the project (UMGToolSet, TextureToolset.ImportFile and so on). Call describe_tools first and use what it reports.'
  ];
  const btnOpts = id => (/^button/.test(id) ? { role: 'accent' } : {});
  const sizeOf = id => { const s = L.PART_CONTRACT.find(x => x.id === id) || (id === 'heart' ? { id, w: 64, h: 64, nine: false, use: 'Heart for a row of hearts' } : null); return s; };
  const partIds = kit => L.PART_CONTRACT.map(x => x.id).concat(kit.parts.heart ? ['heart'] : []);
  const J = o => JSON.stringify(o, null, 2) + '\n';
  const cc = s => s.replace(/(^|_)(\w)/g, (m, a, b) => b.toUpperCase());           // bar_frame -> BarFrame
  const tex = (kit, id) => 'T_UI' + cc(kit.id) + '_' + cc(id) + '_D';
  const wbp = (kit, name) => 'WBP_UI' + cc(kit.id) + '_' + name;

  // "left:34px;top:30px;transform:translateX(-50%)" -> anchors in the 1280x720 design frame
  function anchors(pos) {
    const o = {}; (pos || '').split(';').forEach(p => { const m = p.split(':'); if (m.length === 2) o[m[0].trim()] = m[1].trim(); });
    const px = k => (o[k] && /px$/.test(o[k]) ? parseFloat(o[k]) : null), pc = k => (o[k] && /%$/.test(o[k]) ? parseFloat(o[k]) : null);
    const h = pc('left') === 50 ? 'centre' : px('left') != null ? 'left' : px('right') != null ? 'right' : 'left';
    const v = px('top') != null ? 'top' : px('bottom') != null ? 'bottom' : 'top';
    return { anchor: v + '-' + h, offsetX: h === 'left' ? px('left') : h === 'right' ? px('right') : 0, offsetY: v === 'top' ? px('top') : px('bottom'), centredHorizontally: h === 'centre', rawCss: pos || '' };
  }

  function kitJson(kit, o) {
    const parts = {};
    partIds(kit).forEach(id => {
      const s = sizeOf(id), roles = L.rolesIn(kit.parts[id](s.w, s.h, L.T, Object.assign({ shape: o.shape }, btnOpts(id))));
      const m = L.sliceOf(kit, id);
      parts[id] = { use: s.use, width: s.w, height: s.h, svg: 'parts/' + id + '.svg', png: 'parts/png/' + id + '.png', nineSlice: s.nine ? { left: m, top: m, right: m, bottom: m, note: 'pixels at the source size above' } : null, tintRoles: roles, masks: roles.map(r => 'masks/png/' + id + '__' + r + '.png'), unitSize: !s.nine };
    });
    const layout = {}; Object.keys(kit.hud).forEach(k => { const v = kit.hud[k]; if (v && typeof v === 'object') layout[k] = Object.assign({ size: v.w || v.s || v.size || null, frame: v.frame || null, style: v.style || null, arrange: v.arrange || null }, anchors(v.pos)); else layout[k] = { size: v }; });
    return {
      kit: kit.id, label: kit.label, line: kit.line, designFrame: { width: 1280, height: 720, note: 'every position and size below is in this frame; scale it to the real screen' },
      shapeLanguage: o.shape, colourSet: o.paletteLabel || null, colours: Object.assign({ life: L.LIFE }, o.colors),
      font: { look: kit.font.note, targetFonts: kit.font.target, previewStandIn: kit.font.css, weight: kit.font.weight, uppercase: kit.font.transform === 'uppercase', letterSpacingEm: parseFloat(kit.font.spacing) || 0, sizeScale: kit.font.size },
      menu: kit.menu, popup: kit.popup, tags: kit.tags, hudLayout: layout, parts,
      icons: kit.icons && kit.icons.dir ? L.ICON_NAMES.map(n => ({ name: n, label: L.ICON_LABEL[n], file: 'icons/' + n + '.png', file64: 'icons/' + n + '_64.png', tintRole: 'text', note: 'white on transparent: use as a mask and tint it' + (kit.icons.pixel ? '; pixel art, scale in whole steps and use nearest filtering' : '') })) : [],
      ornaments: (kit.orn || []).map(x => ({ id: x.id, file: x.file, tintRole: x.role, size: x.size, at: x.at || 'panel corners' })),
      textures: { naming: 'T_UI' + cc(kit.id) + '_<Part>_D', example: tex(kit, 'panel'), settings: 'no mipmaps, never stream, compression: user interface (editor icon)' }
    };
  }

  function tokensJson(kit, o) {
    const out = { _note: 'Colour roles. Tint the white masks with these, or recolour the SVGs by swapping the hex values. Shades of a role are made by mixing with black (negative) or white (positive) in the SVGs, so the masks carry them as grey.', roles: {} };
    L.ROLES.concat(['life']).forEach(r => { out.roles[r] = { hex: o.colors[r] || L.LIFE, use: ROLE_USE[r] }; });
    out.shape = o.shape; out.colourSet = o.paletteLabel || null;
    return out;
  }

  function readme(kit, o, j) {
    const parts = partIds(kit), nine = parts.filter(id => j.parts[id].nineSlice);
    const rows = parts.map(id => { const p = j.parts[id]; return '| ' + id + ' | ' + p.width + 'x' + p.height + ' | ' + (p.nineSlice ? p.nineSlice.left + ' px' : 'no') + ' | ' + p.tintRoles.join(', ') + ' | ' + p.use + ' |'; }).join('\n');
    const umg = [
      ['panel, dialog, strip', 'Border (or Image) with a Brush set to Box draw-as and the margins above', 'WBP_..._Panel, _Dialog, _Strip'],
      ['bar_frame + bar_fill', 'Overlay: bar_frame image under, bar_fill image over, fill cropped by a Progress Bar (or a Size Box with a clip)', 'WBP_..._Bar'],
      ['slot, slot_ready', 'Overlay of two Images; show slot_ready when the ability is ready', 'WBP_..._Slot'],
      ['map_round, map_square', 'Image over the map render; the middle is transparent', 'WBP_..._Map'],
      ['button, button_hover, button_pressed', 'Button with the three images in its Normal, Hovered and Pressed styles (Box margins above)', 'WBP_..._Button'],
      ['keycap, marker, reticle, divider', 'Plain Image widgets', 'WBP_..._Prompt, _Marker, _Crosshair'],
      ['damage_flash', 'Full-screen Image at low opacity, faded up and down when the player is hurt', 'WBP_..._DamageFlash'],
      ['icons', 'Image widgets with the icon as the texture and a colour tint from the text role', 'inside the HUD widgets']
    ].map(r => '| ' + r.join(' | ') + ' |').join('\n');
    return '# ' + kit.label + ' - UI kit pack\n\n' +
      kit.line + '\n\n' +
      'Made by the Forge guide. Colour set: **' + (o.paletteLabel || 'default') + '**. Shape language: **' + (o.shapeLabel || o.shape) + '**.\n\n' +
      '## What is in this folder\n\n' +
      '- `parts/` the ' + parts.length + ' building blocks as SVG (`parts/png/` the same as PNG), drawn in the colours above.\n' +
      '- `masks/` the same parts as greyscale masks, one per colour role. Tint a mask with a role colour and you get that part in any colour set. Fixed ink that must not change (outlines, black shadows) stays baked into the mask.\n' +
      '- `icons/` 8 game icons (health, shield, ammo, key, gem, quest, warning, pin), white on transparent: use as masks and tint them.\n' +
      (kit.orn && kit.orn.length ? '- `' + kit.orn.map(x => x.file).join('`, `') + '` ornament masks (tint with the role named in kit.json).\n' : '') +
      '- `kit.json` every part, its size, 9-slice margins, tint roles and mask files, plus the HUD layout (anchors in a 1280x720 frame), menu type, font and colours. **Start here if you are a tool.**\n' +
      '- `tokens.json` the colour roles and their hex values.\n' +
      '- `fonts.md` which font looks to use and the licences.\n' +
      '- `SETUP-FOR-UEFN-MCP.md` numbered steps for a UEFN MCP session.\n' +
      '- `verse/` an outline of the Verse UI code (not compiled; see the notes inside).\n\n' +
      '## Parts\n\n| Part | Source size | 9-slice margin | Tint roles | Used for |\n|---|---|---|---|---|\n' + rows + '\n\n' +
      nine.length + ' parts are 9-slice: cut the picture into 3x3, keep the corners at their size and stretch the edges and middle. The margin is in pixels at the source size shown.\n\n' +
      '## Colour roles\n\n' + L.ROLES.concat(['life']).map(r => '- **' + r + '** `' + (o.colors[r] || L.LIFE) + '`: ' + ROLE_USE[r]).join('\n') + '\n\n' +
      '## How this maps to UEFN\n\n' +
      'There are two ways to draw UI in UEFN. This kit works with both.\n\n' +
      '**Route A: Verse UI (code).** Each part becomes a `texture_block` in a Verse widget. Verse UI has no 9-slice and no opacity on a texture block, so import each part at the exact size you need (the SVGs draw crisp at any size: export a PNG at the size you want) and tint with the colour tokens only where the texture is a mask.\n\n' +
      '**Route B: UMG widget blueprints (WBP).** Build widgets in the editor with brushes. 9-slice works here by setting the brush draw type to Box and entering the margins above. This is the closer fit for this kit.\n\n' +
      '| Kit part | UMG widget | Suggested widget blueprint |\n|---|---|---|\n' + umg + '\n\n' +
      '## Using the masks for tinting\n\n' +
      'Import each mask as a texture. In the widget set the image Color and Opacity to the role hex from `tokens.json`. One mask texture then serves every colour set, and a colour change is a one-line edit. Where a part has two or more roles (for example panel face and frame), stack the masks in one overlay, one image per role.\n\n' +
      (kit.native ? '## Choosing this kit means no custom UI work\n\nThis kit is a copy of what Fortnite already shows by default. UEFN islands run inside Fortnite, so leave the standard HUD as it is and build nothing. The parts in this pack are only for the pop-up and menu screens you may still add. If you want to hide or show pieces of the standard HUD (health and shield, minimap, hotbar, materials, build pieces), the HUD Controller device is the tool for that: it has settings for showing or hiding the standard pieces. UNVERIFIED: the exact setting names, which pieces it can toggle in your UEFN build, and whether it can restyle them. Check the device in the editor before relying on this. The HUD Message, Tracker and Timer devices can add messages, objectives and timers on top (also not checked here).\n\n' : '') +
      '## What could not be checked\n\n' + UEFN_NOT_VERIFIED.map(x => '- ' + x).join('\n') + '\n\n' +
      '## Fonts\n\nSee `fonts.md`. The preview in the Forge guide uses fonts installed on Windows as stand-ins; the target fonts are open-licence.\n\n' +
      '## Layout in this kit\n\n' + kit.tags.layout + '. Exact anchors and sizes are in `kit.json` under `hudLayout`. Menu type: **' + kit.menu.type + '**, pause window about ' + kit.menu.w + ' px wide; pop-up about ' + kit.popup.w + ' px wide.\n';
  }

  function setup(kit, o, j) {
    const first = 'T_UI' + cc(kit.id) + '_';
    return '# Build the ' + kit.label + ' UI kit in UEFN (steps for a UEFN MCP session)\n\n' +
      'You are given this folder. Read `kit.json` first: it lists every part, size, 9-slice margin, tint role and the HUD layout. The pictures are in `parts/png/` and `masks/png/`. Do not change the art; build the widgets from it.\n\n' +
      'Before you start, call `describe_tools` (or the equivalent) on the UEFN MCP and use the exact names and arguments it reports. The names below come from notes, not from a checked run.\n\n' +
      '## Steps\n\n' +
      '1. **Pick the route.** Prefer Route B (UMG widget blueprints) because it supports 9-slice. If the MCP cannot set a brush to Box with margins, say so and fall back to Route A (Verse UI) with parts baked at fixed sizes.\n' +
      '2. **Name things.** Textures: `' + first + '<Part>_D` (for example `' + tex(kit, 'panel') + '`). Widgets: `' + wbp(kit, '<Name>') + '`. ASCII letters, digits and underscore only. No spaces.\n' +
      '3. **Import the textures.** For every part in `kit.json` use the MCP texture import (`TextureToolset.ImportFile` in the notes) on `parts/png/<part>.png` (or the mask `masks/png/<part>__<role>.png` when you want tinting). Settings: no mipmaps, never stream, compression type user interface (editor icon). Import the icons from `icons/` the same way, and any ornament file listed under `ornaments`.\n' +
      '4. **Make the colour table.** Read `tokens.json`. Keep the 8 role colours in one place (a widget style or a Verse constants module) so a colour change is one edit.\n' +
      '5. **Build the small widgets first** with the UMG tool set: `' + wbp(kit, 'Panel') + '`, `_Strip`, `_Bar` (frame + fill), `_Slot` (slot + slot_ready), `_Button` (normal, hover, pressed), `_Prompt` (keycap + text), `_Marker`, `_Crosshair`, `_DamageFlash`. For each 9-slice part set the brush draw type to Box and enter the margins from `nineSlice` in `kit.json`. Tint mask images with the role colour.\n' +
      '6. **Compose the HUD** `' + wbp(kit, 'Hud') + '` from `hudLayout` in `kit.json`: each entry has an anchor (top-left, bottom-centre and so on), an offset from that anchor and a size, all in a 1280x720 frame. Use the anchor and scale the numbers to the real screen. Put the icons next to their bars (health, shield, ammo) and in the objective box (quest, pin).\n' +
      '7. **Compose the menus**: `' + wbp(kit, 'PauseMenu') + '` (menu type **' + kit.menu.type + '**, about ' + kit.menu.w + ' px wide, using the dialog part, buttons and divider) and `' + wbp(kit, 'Popup') + '` (about ' + kit.popup.w + ' px wide, dialog part plus two buttons).\n' +
      '8. **Text.** Use the font look in `fonts.md` (' + kit.font.note + ' ' + (kit.font.transform === 'uppercase' ? 'Upper case. ' : '') + 'Letter spacing about ' + (parseFloat(kit.font.spacing) || 0) + ' em). If the editor does not allow the target font, use the closest available one and say so.\n' +
      '9. **Test.** Add the HUD to the player screen, start a session, and check: bars shrink and grow, the ready slot glow shows, buttons change on hover and press, the damage flash fades, nothing overlaps at 16:9 and 21:9. Fix what is off and report what you changed.\n' +
      '10. **Report back** what worked, what you could not do and what you replaced.\n\n' +
      '## If something fails\n\n- No Box brush margin through the MCP: use Route A and export each part at the exact size from the SVG (`parts/<part>.svg` scales without loss).\n- Colours look wrong: check the texture is set to user interface compression and not treated as sRGB colour twice; masks should be imported as plain white shapes.\n- Fonts: see `fonts.md`.\n\n' +
      '## Not verified\n\n' + UEFN_NOT_VERIFIED.map(x => '- ' + x).join('\n') + '\n';
  }

  function fontsMd(kit) {
    return '# Fonts for ' + kit.label + '\n\n' +
      '**Look:** ' + kit.font.note + '\n\n' +
      '**Target fonts (open licence):** ' + kit.font.target.join(', ') + '. The OFL (SIL Open Font License 1.1) lets you use, embed and ship the fonts in a game, even a commercial one, as long as you keep the licence with them and do not sell the font file on its own. Download them from Google Fonts and keep the OFL text next to the files.\n\n' +
      '**What the Forge guide shows:** fonts installed on Windows as stand-ins (' + kit.font.css + '), because the project does not ship font files. The real look in your game will differ a little.\n\n' +
      '**Settings:** weight ' + kit.font.weight + (kit.font.transform === 'uppercase' ? ', upper case' : '') + ', letter spacing about ' + (parseFloat(kit.font.spacing) || 0) + ' em, size scale ' + kit.font.size + ' (1 = the base size of the layout).\n\n' +
      '**Not verified:** whether UEFN lets you set a custom font for UI text, and in which format. If it does not, pick the closest built-in font.\n\n' +
      '**Licence note:** this note is information, not legal advice. Check the licence file that comes with each font you download.\n';
  }

  function verse(kit, o, j) {
    const lines = partIds(kit).map(id => '    # ' + id + ': ' + j.parts[id].width + 'x' + j.parts[id].height + (j.parts[id].nineSlice ? ' (9-slice not available here: bake the size you need)' : '') + '\n    ' + id.replace(/_/g, '') + 'Texture<public>: texture = ' + tex(kit, id));
    return '# OUTLINE ONLY. NOT COMPILED. NOT RUN IN UEFN.\n# Shows how the ' + kit.label + ' parts would be used from Verse UI (Route A). Check every name against the real Verse digest of your UEFN build (using { /UnrealEngine.com/Temporary/UI } and friends) and fix before use.\n# Colours: ' + L.ROLES.map(r => r + ' ' + o.colors[r]).join(', ') + ', life ' + L.LIFE + '\n\n' +
      'using { /Verse.org/Colors }\nusing { /UnrealEngine.com/Temporary/UI }\n\n' +
      'ui_' + kit.id + '_kit := module:\n    # one texture per part; assign the imported textures in the editor\n' + lines.join('\n') + '\n\n' +
      '    # a bar: frame texture under, fill texture over, fill width = value * full width\n    # build with a stack_box of two texture_blocks (check the container names in your digest)\n';
  }

  function build(kit, o) {
    o = Object.assign({ shape: 'between', colors: {} }, o);
    const res = L.colorResolver(o.colors), files = [], rasters = [];
    partIds(kit).forEach(id => {
      const s = sizeOf(id), op = Object.assign({ shape: o.shape }, btnOpts(id));
      const svg = L.partSvg(kit, id, s.w, s.h, res, op);
      files.push({ path: 'parts/' + id + '.svg', text: svg });
      rasters.push({ path: 'parts/png/' + id + '.png', svg, w: s.w, h: s.h });
      L.rolesIn(kit.parts[id](s.w, s.h, L.T, op)).forEach(r => {
        const m = L.partSvg(kit, id, s.w, s.h, L.maskResolver(r), op);
        files.push({ path: 'masks/' + id + '__' + r + '.svg', text: m });
        rasters.push({ path: 'masks/png/' + id + '__' + r + '.png', svg: m, w: s.w, h: s.h });
      });
    });
    const j = kitJson(kit, o);
    files.push({ path: 'kit.json', text: J(j) }, { path: 'tokens.json', text: J(tokensJson(kit, o)) }, { path: 'README.md', text: readme(kit, o, j) },
      { path: 'SETUP-FOR-UEFN-MCP.md', text: setup(kit, o, j) }, { path: 'fonts.md', text: fontsMd(kit) }, { path: 'verse/ui_' + kit.id + '_outline.verse.txt', text: verse(kit, o, j) });
    if (o.spec) files.push({ path: 'style-spec.md', text: o.spec });
    const statics = [];
    if (kit.icons && kit.icons.dir) L.ICON_NAMES.forEach(n => { statics.push('icons/' + n + '.png', 'icons/' + n + '_64.png'); });
    (kit.orn || []).forEach(x => statics.push(x.file));
    return { files, rasters, statics, json: j };
  }

  return { build, UEFN_NOT_VERIFIED, ROLE_USE, tex, wbp };
});
