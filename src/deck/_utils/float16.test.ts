import assert from 'node:assert';
import test from 'node:test';

import {f16round} from './float16.js';

test('f16round', async t => {
  await t.test('is the same as native without native support', () => {
    const nativeF16round = Math.f16round;
    const values = [0, 1, 1.28, 2049, 2051, -2051, -9999, 65504, 65519, 65520, 1e20, -3.4e38, 2 ** -14, 2 ** -24, 2 ** -25, 1e-5, 1e-10, Infinity, -Infinity, NaN];
    const expected = values.map(value => nativeF16round(value));

    Math.f16round = undefined as unknown as typeof Math.f16round;
    try {
      assert.deepStrictEqual(values.map(value => f16round(value)), expected);
    } finally {
      Math.f16round = nativeF16round;
    }
  });
});
