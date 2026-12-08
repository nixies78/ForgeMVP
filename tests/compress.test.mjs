import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { pickEncoding, shouldCompress, cacheControlFor, compressed } from '../server/compress.mjs';

test('the browser\'s Accept-Encoding picks Brotli, then gzip, and honours a refusal', () => {
  assert.equal(pickEncoding('gzip, deflate, br'), 'br');
  assert.equal(pickEncoding('gzip'), 'gzip');
  assert.equal(pickEncoding('br;q=0, gzip'), 'gzip');
  assert.equal(pickEncoding('identity'), null);
  assert.equal(pickEncoding(undefined), null);
});

test('only text files of a useful size are compressed, and never a range request', () => {
  const req = (h) => ({ headers: h });
  assert.equal(shouldCompress('.js', 5000, req({ 'accept-encoding': 'gzip' })), true);
  assert.equal(shouldCompress('.js', 200, req({ 'accept-encoding': 'gzip' })), false);
  assert.equal(shouldCompress('.webp', 50000, req({ 'accept-encoding': 'gzip' })), false);
  assert.equal(shouldCompress('.js', 5000, req({ 'accept-encoding': 'gzip', range: 'bytes=0-9' })), false);
  assert.equal(shouldCompress('.js', 5000, req({})), false);
});

test('pictures are kept by the browser for a while; code and data are always rechecked', () => {
  assert.match(cacheControlFor('.webp'), /max-age=3600/);
  assert.equal(cacheControlFor('.js'), 'no-cache');
  assert.equal(cacheControlFor('.json'), 'no-cache');
});

test('the compressed copy decodes back to the original', () => {
  const src = Buffer.from('forge '.repeat(500));
  assert.equal(zlib.gunzipSync(compressed('t|a', src, 'gzip')).toString(), src.toString());
  assert.equal(zlib.brotliDecompressSync(compressed('t|a', src, 'br')).toString(), src.toString());
});
