/**
 * gdd-cover-art.js - paints a cover picture with the game's own colours (browser only).
 *
 * A cover picture is a grey image in four flat tones (public/covers/<id>.webp). Each tone is replaced by one of the four
 * colours from `toneColours`, so any palette recolours any picture. Used for the cover on screen, the picker thumbnails and the
 * cover page of the PDF (as a JPEG).
 */

const loaded = new Map();
function pixelsOf(src) {
  if (!loaded.has(src)) {
    loaded.set(src, new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0);
        resolve({ w: c.width, h: c.height, data: x.getImageData(0, 0, c.width, c.height).data });
      };
      img.onerror = () => resolve(null);
      img.src = src;
    }));
  }
  return loaded.get(src);
}

const rgb = (hex) => { const n = parseInt(String(hex).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

/** A canvas of the picture painted with `tones` (four hex colours, darkest tone first), `width` px wide. Null if the file is missing. */
export async function paintCover(src, tones, width = 0) {
  const px = await pixelsOf(src);
  if (!px) return null;
  const pal = tones.map(rgb);
  const out = document.createElement('canvas');
  out.width = px.w;
  out.height = px.h;
  const x = out.getContext('2d');
  const img = x.createImageData(px.w, px.h);
  for (let i = 0; i < px.data.length; i += 4) {
    const t = Math.min(3, Math.max(0, Math.round(px.data[i] / 85)));
    const c = pal[t];
    img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  if (!width || width >= px.w) return out;
  const small = document.createElement('canvas');
  small.width = width;
  small.height = Math.round((px.h * width) / px.w);
  small.getContext('2d').drawImage(out, 0, 0, small.width, small.height);
  return small;
}

/** { width, height, data: Uint8Array } JPEG for the PDF's cover page, or null. */
export async function coverJpeg(src, tones) {
  const canvas = await paintCover(src, tones);
  if (!canvas) return null;
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  return blob ? { width: canvas.width, height: canvas.height, data: new Uint8Array(await blob.arrayBuffer()) } : null;
}
