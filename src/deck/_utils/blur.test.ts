import assert from 'node:assert';
import test from 'node:test';

import {blur} from './blur.js';

test('blur', async t => {
  await t.test('averages all 3x3 pixels', () => {
    // powers of 2, each pixel contributes to the sum differently
    const data = new Float32Array([1, 2, 4, 8, 16, 32, 64, 128, 256]);
    assert.strictEqual(blur(data, 3, 3)[4], Math.fround(511 / 9));
  });

  await t.test('keeps pixels at the edges', () => {
    const data = new Float32Array([1, 2, 4, 8, 16, 32, 64, 128, 256]);
    const result = blur(data, 3, 3);
    assert.deepStrictEqual([...result.slice(0, 4), ...result.slice(5)], [1, 2, 4, 8, 32, 64, 128, 256]);
  });
});
