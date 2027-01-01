import assert from 'node:assert';
import test from 'node:test';

import {validateImageUnscale} from './image-unscale.js';

test('validateImageUnscale', async t => {
  const uint8x1 = {data: new Uint8Array(1), width: 1, height: 1};
  const uint8x4 = {data: new Uint8ClampedArray(4), width: 1, height: 1};
  const float32x1 = {data: new Float32Array(1), width: 1, height: 1};

  await t.test('accepts uint8 data', () => {
    validateImageUnscale(uint8x1, [0, 255]);
    validateImageUnscale(uint8x4, [0, 255]);
  });

  await t.test('accepts missing image or imageUnscale', () => {
    validateImageUnscale(null, [0, 255]);
    validateImageUnscale(float32x1, null);
  });

  await t.test('throws for float data', () => {
    assert.throws(() => validateImageUnscale(float32x1, [0, 255]), /Uint8 data only/);
  });
});
