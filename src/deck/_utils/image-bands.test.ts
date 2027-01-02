import assert from 'node:assert';
import test from 'node:test';

import {getImageTextureBands, validateImageBands} from './image-bands.js';
import {ImageType} from './image-type.js';

test('getImageTextureBands', async t => {
  await t.test('returns the first bands by default', () => {
    assert.deepStrictEqual(getImageTextureBands(ImageType.SCALAR, null), [1, 0]);
    assert.deepStrictEqual(getImageTextureBands(ImageType.VECTOR, null), [1, 2]);
  });

  await t.test('returns the selected bands', () => {
    assert.deepStrictEqual(getImageTextureBands(ImageType.SCALAR, [3]), [3, 0]);
    assert.deepStrictEqual(getImageTextureBands(ImageType.VECTOR, [2, 3]), [2, 3]);
  });
});

test('validateImageBands', async t => {
  const uint8x4 = {data: new Uint8Array(4), width: 1, height: 1};
  const float32x2 = {data: new Float32Array(2), width: 1, height: 1};

  await t.test('accepts valid bands', () => {
    validateImageBands(null, ImageType.SCALAR, [3]);
    validateImageBands(uint8x4, ImageType.SCALAR, null);
    validateImageBands(uint8x4, ImageType.SCALAR, [3]);
    validateImageBands(uint8x4, ImageType.VECTOR, [2, 3]);
    validateImageBands(float32x2, ImageType.SCALAR, [2]);
  });

  await t.test('throws if the number of bands does not match the image type', () => {
    assert.throws(() => validateImageBands(uint8x4, ImageType.SCALAR, [1, 2]), /must have 1 band for scalar data/);
    assert.throws(() => validateImageBands(uint8x4, ImageType.VECTOR, [1]), /must have 2 bands for vector data/);
  });

  await t.test('throws if the band is not in the image, or it is alpha', () => {
    assert.throws(() => validateImageBands(uint8x4, ImageType.SCALAR, [0]), /between 1 and 3/);
    assert.throws(() => validateImageBands(uint8x4, ImageType.SCALAR, [4]), /between 1 and 3/);
    assert.throws(() => validateImageBands(float32x2, ImageType.SCALAR, [3]), /between 1 and 2/);
  });
});
