// "Download UI kit pack": builds the zip in the browser, in the creator's colours and shape, and saves it. No server work.
(function (root) {
  'use strict';
  const enc = new TextEncoder();
  const crcTable = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

  // store-only zip: [{name, data:Uint8Array}] -> Blob
  function zip(entries) {
    const chunks = [], central = []; let offset = 0;
    const u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    entries.forEach(e => {
      const name = enc.encode(e.name), crc = crc32(e.data), size = e.data.length;
      const head = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(size), ...u32(size), ...u16(name.length), 0, 0]);
      chunks.push(head, name, e.data);
      central.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(size), ...u32(size), ...u16(name.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(offset)]), name);
      offset += head.length + name.length + size;
    });
    const cdSize = central.reduce((a, b) => a + b.length, 0);
    const end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(entries.length), ...u16(entries.length), ...u32(cdSize), ...u32(offset), 0, 0]);
    return new Blob([...chunks, ...central, end], { type: 'application/zip' });
  }

  const svgToPng = (svg, w, h) => new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(img, 0, 0, w, h); cv.toBlob(b => b ? b.arrayBuffer().then(a => ok(new Uint8Array(a))) : no(new Error('PNG failed')), 'image/png'); };
    img.onerror = () => no(new Error('could not draw ' + w + 'x' + h + ' part'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });

  const specText = (D, c, E) => { const s = E.buildSpec(D, c.profile, c.eff); return '# Style spec (from the Style and feel route)\n\n' + s.sections.map(x => '## ' + x.name + '\n\n' + x.lines.map(l => l.text).join('\n')).join('\n\n') + '\n'; };

  // returns the number of files in the zip
  async function download(kit, c, D, E) {
    const shape = 'between', sc = null;
    const pal = c.eff.palette, P = D.presets[pal.preset];
    const r = root.Kitdocs.build(kit, { colors: pal.colors, shape, paletteLabel: (P ? P.label : 'Custom') + (pal.edited ? ' (edited)' : ''), shapeLabel: sc ? sc.label : shape, spec: specText(D, c, E) });
    const entries = r.files.map(f => ({ name: kit.id + '/' + f.path, data: enc.encode(f.text) }));
    for (const x of r.rasters) entries.push({ name: kit.id + '/' + x.path, data: await svgToPng(x.svg, x.w, x.h) });
    for (const s of r.statics) {
      const res = await fetch('/kits/' + kit.id + '/' + s);
      if (!res.ok) throw new Error('missing ' + s);
      entries.push({ name: kit.id + '/' + s, data: new Uint8Array(await res.arrayBuffer()) });
    }
    const url = URL.createObjectURL(zip(entries)), a = document.createElement('a');
    a.href = url; a.download = 'ui-kit-' + kit.id + '.zip'; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return entries.length;
  }
  // the guide's own entry: o = { colors (8 roles + life), paletteLabel, shapeLabel, spec } -> builds and saves the zip, returns the file count
  async function downloadWith(kit, o) {
    const r = root.Kitdocs.build(kit, { colors: o.colors, shape: 'between', paletteLabel: o.paletteLabel, shapeLabel: o.shapeLabel || 'In between', spec: o.spec });
    const entries = r.files.map(f => ({ name: kit.id + '/' + f.path, data: enc.encode(f.text) }));
    for (const x of r.rasters) entries.push({ name: kit.id + '/' + x.path, data: await svgToPng(x.svg, x.w, x.h) });
    for (const s of r.statics) {
      const res = await fetch('/kits/' + kit.id + '/' + s);
      if (!res.ok) throw new Error('missing ' + s);
      entries.push({ name: kit.id + '/' + s, data: new Uint8Array(await res.arrayBuffer()) });
    }
    const url = URL.createObjectURL(zip(entries)), a = document.createElement('a');
    a.href = url; a.download = 'ui-kit-' + kit.id + '.zip'; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return entries.length;
  }
  root.KitPack = { download, downloadWith, zip, crc32 };
})(window);
