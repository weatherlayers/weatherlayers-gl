import assert from 'node:assert';
import test from 'node:test';

import {ImageInterpolation} from './image-interpolation.js';
import {getPixelSmoothInterpolate} from './pixel.js';

const image = {data: new Float32Array([10, 20, 30, 40]), width: 4, height: 1};

function getValues(imageInterpolation: ImageInterpolation, imageSmoothing: number, isRepeatBounds: boolean, uvXs: number[]): number[] {
  return uvXs.map(uvX => {
    const pixel = getPixelSmoothInterpolate(image, null, imageSmoothing, imageInterpolation, 0, isRepeatBounds, uvX, 0.5);
    return Math.round(pixel[0] * 100) / 100;
  });
}

test('getPixelSmoothInterpolate', async t => {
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
});
