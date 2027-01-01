import assert from 'node:assert';
import test from 'node:test';

import {ImageType} from './image-type.js';
import type {ImageUnscale} from './image-unscale.js';
import {getPixelBands, getPixelDirectionValue, getPixelMagnitudeValue, hasPixelValue} from './pixel-value.js';

const IMAGE_UNSCALE: ImageUnscale = [-100, 155];

test('getPixelBands', async t => {
  await t.test('returns the first bands by default', () => {
    assert.deepStrictEqual(getPixelBands([5], ImageType.SCALAR, null), [5, 0]);
    assert.deepStrictEqual(getPixelBands([5, 6], ImageType.VECTOR, null), [5, 6]);
  });

  await t.test('selects bands', () => {
    assert.deepStrictEqual(getPixelBands([5], ImageType.SCALAR, [1]), [5, 0]);
    assert.deepStrictEqual(getPixelBands([5, 6], ImageType.SCALAR, [2]), [6, 0]);
    assert.deepStrictEqual(getPixelBands([5, 6], ImageType.VECTOR, [1, 2]), [5, 6]);
  });

  await t.test('keeps alpha of uint8x4', () => {
    assert.deepStrictEqual(getPixelBands([5, 6, 7, 255], ImageType.SCALAR, [3]), [7, 0, 0, 255]);
    assert.deepStrictEqual(getPixelBands([5, 6, 7, 255], ImageType.VECTOR, [2, 3]), [6, 7, 0, 255]);
  });
});

test('hasPixelValue', async t => {
  await t.test('has no nodata in scalar uint8x1 and vector uint8x2', () => {
    assert.strictEqual(hasPixelValue([0], IMAGE_UNSCALE), true);
    assert.strictEqual(hasPixelValue([0, 0], IMAGE_UNSCALE), true);
  });

  await t.test('reads nodata from the alpha channel in scalar and vector uint8x4', () => {
    assert.strictEqual(hasPixelValue([0, 0, 0, 255], IMAGE_UNSCALE), true);
    assert.strictEqual(hasPixelValue([0, 0, 0, 255.00000000000003], IMAGE_UNSCALE), true);
    assert.strictEqual(hasPixelValue([0, 0, 0, 254], IMAGE_UNSCALE), false); // interpolated with nodata
    assert.strictEqual(hasPixelValue([0, 0, 0, 0], IMAGE_UNSCALE), false);
  });

  await t.test('reads nodata from NaN in scalar float32x1 and vector float32x2', () => {
    assert.strictEqual(hasPixelValue([0], null), true);
    assert.strictEqual(hasPixelValue([NaN], null), false);
    assert.strictEqual(hasPixelValue([1, 2], null), true);
    assert.strictEqual(hasPixelValue([NaN, NaN], null), false);
  });
});

test('getPixelMagnitudeValue', async t => {
  await t.test('returns the scalar value', () => {
    assert.strictEqual(getPixelMagnitudeValue([5], ImageType.SCALAR, null), 5);
    assert.strictEqual(getPixelMagnitudeValue([0], ImageType.SCALAR, IMAGE_UNSCALE), -100);
    assert.strictEqual(getPixelMagnitudeValue([255, 0, 0, 255], ImageType.SCALAR, IMAGE_UNSCALE), 155);
  });

  await t.test('returns the vector length', () => {
    assert.strictEqual(getPixelMagnitudeValue([3, -4], ImageType.VECTOR, null), 5);
    assert.strictEqual(Math.round(getPixelMagnitudeValue([103, 96], ImageType.VECTOR, IMAGE_UNSCALE)), 5);
    assert.strictEqual(Math.round(getPixelMagnitudeValue([103, 96, 0, 255], ImageType.VECTOR, IMAGE_UNSCALE)), 5);
  });
});

test('getPixelDirectionValue', async t => {
  await t.test('returns the direction from which the vector comes', () => {
    assert.strictEqual(getPixelDirectionValue([0, -1], ImageType.VECTOR, null), 0); // from north
    assert.strictEqual(getPixelDirectionValue([-1, 0], ImageType.VECTOR, null), 90); // from east
    assert.strictEqual(getPixelDirectionValue([0, 1], ImageType.VECTOR, null), 180); // from south
    assert.strictEqual(getPixelDirectionValue([1, 0], ImageType.VECTOR, null), 270); // from west
    assert.strictEqual(getPixelDirectionValue([110, 100, 0, 255], ImageType.VECTOR, IMAGE_UNSCALE), 270);
  });

  await t.test('has no direction in scalar data', () => {
    assert.ok(isNaN(getPixelDirectionValue([1], ImageType.SCALAR, null)));
  });
});
