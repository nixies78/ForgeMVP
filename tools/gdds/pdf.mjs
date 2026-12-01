/**
 * pdf.mjs — the PDF writer, for Node.
 *
 * The writer itself lives in public/js/pdf-writer.js so the browser can build the same documents (the
 * sign-off page downloads a GDD with it). That module imports nothing and takes its deflate as an
 * argument; this one supplies Node's zlib.deflateSync and hands back a Buffer, so every tool and test
 * in tools/gdds sees exactly the writer it always had — same API, same bytes.
 *
 * The writer's contract and its bug history are in support/gdd-export.md, sections 5 and 6, and in the
 * comments of pdf-writer.js.
 */

import zlib from 'node:zlib';
import { buildPdf as buildPdfCore } from '../../public/js/pdf-writer.js';

export { FACES, measure, ascentOf, descentOf, toWinAnsi, wrap, blockHeight } from '../../public/js/pdf-writer.js';

/** `buildPdf` from pdf-writer.js with zlib compression, returning `bytes` as a Buffer. */
export function buildPdf(spec) {
  const result = buildPdfCore({ deflate: (data) => zlib.deflateSync(data), ...(spec || {}) });
  return { ...result, bytes: Buffer.from(result.bytes.buffer, result.bytes.byteOffset, result.bytes.length) };
}
