import assert from 'node:assert';
import test from 'node:test';

import {ImageInterpolation} from './image-interpolation.js';
import {getImageDownscaleResolution, getPixelInterpolate} from './pixel.js';

const image = {data: new Float32Array([10, 20, 30, 40]), width: 4, height: 1};

function getValues(imageInterpolation: ImageInterpolation, imageSmoothing: number, isRepeatBounds: boolean, uvXs: number[]): number[] {
  const imageDownscaleResolution = getImageDownscaleResolution(image.width, image.height, imageSmoothing);
  return uvXs.map(uvX => {
    const pixel = getPixelInterpolate(image, null, imageDownscaleResolution, imageInterpolation, 0, isRepeatBounds, uvX, 0.5);
    return Math.round(pixel[0] * 100) / 100;
  });
}

test('getPixelInterpolate', async t => {
  await t.test('repeats across the antimeridian', () => {
    assert.deepStrictEqual(getValues(ImageInterpolation.NEAREST, 0, true, [0, 0.75, 0.9, 1]), [10, 40, 10, 10]);
    assert.deepStrictEqual(getValues(ImageInterpolation.LINEAR, 0, true, [0, 0.75, 0.875, 1]), [10, 40, 25, 10]);
  });

  await t.test('reads the previous pixels across the antimeridian with cubic interpolation', () => {
    // (40 + 4 * 10 + 20) / 6
    assert.deepStrictEqual(getValues(ImageInterpolation.CUBIC, 0, true, [0, 1]), [16.67, 16.67]);
  });

  await t.test('repeats across the antimeridian with smoothing', () => {
    const [start, end] = getValues(ImageInterpolation.LINEAR, 1, true, [0, 1]);
    assert.strictEqual(start, end);
  });

  await t.test('does not repeat local images', () => {
    assert.deepStrictEqual(getValues(ImageInterpolation.NEAREST, 0, false, [0, 1]), [10, 40]);
    assert.deepStrictEqual(getValues(ImageInterpolation.LINEAR, 0, false, [0, 0.5, 1]), [10, 25, 40]);
    assert.deepStrictEqual(getValues(ImageInterpolation.CUBIC, 0, false, [0, 1]), [11.67, 38.33]);
  });

  await t.test('keeps the number of bands', () => {
    const uint8x1 = {data: new Uint8Array([10, 20]), width: 2, height: 1};
    const uint8x2 = {data: new Uint8Array([10, 1, 20, 2]), width: 2, height: 1};
    const uint8x4 = {data: new Uint8Array([10, 1, 0, 255, 20, 2, 0, 255]), width: 2, height: 1};
    for (const imageInterpolation of Object.values(ImageInterpolation)) {
      assert.strictEqual(getPixelInterpolate(uint8x1, null, [2, 1], imageInterpolation, 0, false, 0.5, 0.5).length, 1);
      assert.strictEqual(getPixelInterpolate(uint8x2, null, [2, 1], imageInterpolation, 0, false, 0.5, 0.5).length, 2);
      assert.strictEqual(getPixelInterpolate(uint8x4, null, [2, 1], imageInterpolation, 0, false, 0.5, 0.5).length, 4);
    }
  });

  await t.test('keeps exact alpha of scalar uint8x4 with cubic interpolation, unless there is nodata', () => {
    const uint8x4 = {data: new Uint8Array([10, 0, 0, 255, 20, 0, 0, 255, 30, 0, 0, 255, 40, 0, 0, 255, 0, 0, 0, 0]), width: 5, height: 1};
    assert.strictEqual(getPixelInterpolate(uint8x4, null, [5, 1], ImageInterpolation.CUBIC, 0, false, 0.3, 0.5)[3], 255);
    assert.strictEqual(getPixelInterpolate(uint8x4, null, [5, 1], ImageInterpolation.CUBIC, 0, false, 0.9, 0.5)[3], 0);
  });

  await t.test('interpolates between two images', () => {
    const image2 = {data: new Float32Array([20, 40, 60, 80]), width: 4, height: 1};
    const getValue = (imageWeight: number) => getPixelInterpolate(image, image2, [4, 1], ImageInterpolation.NEAREST, imageWeight, false, 0, 0.5)[0];
    assert.deepStrictEqual([getValue(0), getValue(0.5), getValue(1)], [10, 15, 20]);
  });
});
