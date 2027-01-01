import assert from 'node:assert';
import test from 'node:test';

import {bleedImage, bleedImageCached} from './bleed.js';
import {ImageType} from './image-type.js';

test('bleedImage', async t => {
  await t.test('extends vector uint8x4 edges and sets alpha', () => {
    const image = {data: new Uint8ClampedArray([9, 8, 7, 255, 0, 0, 0, 0, 0, 0, 0, 0]), width: 3, height: 1};
    assert.deepStrictEqual([...bleedImage(image, ImageType.VECTOR, null, 1).data], [9, 8, 7, 255, 9, 8, 7, 255, 0, 0, 0, 0]);
  });

  await t.test('extends scalar float16x1 edges', () => {
    const image = {data: new Float16Array([10, 20, NaN, NaN]), width: 4, height: 1};
    const {data} = bleedImage(image, ImageType.SCALAR, null, 1);
    assert.ok(data instanceof Float16Array);
    assert.deepStrictEqual([...data], [10, 20, 20, NaN]);
  });

  await t.test('extends scalar float32x1 edges by distance', () => {
    const image = {data: new Float32Array([10, 20, 30, NaN, NaN, NaN, NaN, NaN, NaN, NaN, 80, 90]), width: 12, height: 1};
    assert.deepStrictEqual([...bleedImage(image, ImageType.SCALAR, null, 1).data], [10, 20, 30, 30, NaN, NaN, NaN, NaN, NaN, 80, 80, 90]);
    assert.deepStrictEqual([...bleedImage(image, ImageType.SCALAR, null, 3).data], [10, 20, 30, 30, 30, 30, NaN, 80, 80, 80, 80, 90]);
  });

  await t.test('extends vector float32x2 edges', () => {
    const image = {data: new Float32Array([1, -1, NaN, NaN, NaN, NaN]), width: 3, height: 1};
    assert.deepStrictEqual([...bleedImage(image, ImageType.VECTOR, null, 1).data], [1, -1, 1, -1, NaN, NaN]);
  });

  await t.test('reads nodata of float32x2 from the selected band', () => {
    const image = {data: new Float32Array([1, 5, 2, NaN]), width: 2, height: 1};
    assert.strictEqual(bleedImage(image, ImageType.SCALAR, [1], 1), image);
    assert.deepStrictEqual([...bleedImage(image, ImageType.SCALAR, [2], 1).data], [1, 5, 1, 5]);
  });

  await t.test('does not modify the source image', () => {
    const image = {data: new Float32Array([1, NaN, NaN]), width: 3, height: 1};
    bleedImage(image, ImageType.SCALAR, null, 3);
    assert.deepStrictEqual([...image.data], [1, NaN, NaN]);
  });

  await t.test('averages adjacent values, including diagonals', () => {
    const image = {data: new Float32Array([1, 2, 3, NaN, NaN, NaN]), width: 3, height: 2};
    assert.deepStrictEqual([...bleedImage(image, ImageType.SCALAR, null, 1).data], [1, 2, 3, 1.5, 2, 2.5]);
  });

  await t.test('wraps horizontally only with repeat', () => {
    const image = {data: new Float32Array([1, NaN, NaN, NaN, NaN]), width: 5, height: 1};
    assert.deepStrictEqual([...bleedImage(image, ImageType.SCALAR, null, 1, false).data], [1, 1, NaN, NaN, NaN]);
    assert.deepStrictEqual([...bleedImage(image, ImageType.SCALAR, null, 1, true).data], [1, 1, NaN, NaN, 1]);
  });

  await t.test('returns the source image if there is nothing to extend', () => {
    for (const data of [new Uint8Array([0, 1]), new Float32Array([1, 2]), new Float32Array([NaN, NaN])]) {
      const image = {data, width: 2, height: 1};
      assert.strictEqual(bleedImage(image, ImageType.SCALAR, null, 3), image);
    }
  });
});

test('bleedImageCached', async t => {
  await t.test('returns the source image if disabled', () => {
    const image = {data: new Float32Array([1, NaN]), width: 2, height: 1};
    for (const distance of [0, -1, NaN, undefined as unknown as number]) {
      assert.strictEqual(bleedImageCached(image, ImageType.SCALAR, null, distance), image);
    }
  });

  await t.test('returns the same image for the same distance', () => {
    const image = {data: new Float32Array([1, NaN, NaN, NaN]), width: 4, height: 1};
    assert.strictEqual(bleedImageCached(image, ImageType.SCALAR, null, 1), bleedImageCached(image, ImageType.SCALAR, null, 1));
    assert.notStrictEqual(bleedImageCached(image, ImageType.SCALAR, null, 1), bleedImageCached(image, ImageType.SCALAR, null, 2));
  });

  await t.test('shares the result for all bands of uint8x4', () => {
    const image = {data: new Uint8Array([1, 2, 3, 255, 0, 0, 0, 0]), width: 2, height: 1};
    assert.strictEqual(bleedImageCached(image, ImageType.SCALAR, [1], 1), bleedImageCached(image, ImageType.SCALAR, [2], 1));
  });
});
