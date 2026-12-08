/**
 * gdd-mockups-raster.js - turns the mock-up pictures (SVG text) into JPEG files the PDF can carry. Browser only: it uses the
 * browser's own drawing (an <img> of the SVG, a canvas, toBlob). At 2x the picture is 2560 x 1440, sharp at A4 width.
 */

import { MOCK_W, MOCK_H } from './gdd-mockups.js';

function toImage(svgText) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('a mock-up picture could not be drawn'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
  });
}

/** { MockHud: { width, height, data: Uint8Array } ... } for every screen that has a picture. A picture that fails is left out. */
export async function rasteriseMockups(mock, scale = 2) {
  const out = {};
  for (const s of (mock && mock.screens) || []) {
    if (!s.svg) continue;
    try {
      const img = await toImage(s.svg);
      const canvas = document.createElement('canvas');
      canvas.width = MOCK_W * scale;
      canvas.height = MOCK_H * scale;
      const c = canvas.getContext('2d');
      c.fillStyle = '#000';
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
      if (!blob) continue;
      out[`Mock${s.id}`] = { width: canvas.width, height: canvas.height, data: new Uint8Array(await blob.arrayBuffer()) };
    } catch (e) { /* the document falls back to the framed placeholder */ }
  }
  return out;
}
