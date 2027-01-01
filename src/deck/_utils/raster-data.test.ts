import assert from 'node:assert';
import test from 'node:test';

import {ImageInterpolation} from './image-interpolation.js';
import {ImageType} from './image-type.js';
import {getRasterPoints} from './raster-data.js';

const POSITIONS = [[0, 0], [1, 0], [2, 0]];

function getValues(data: Uint8Array, imageType: ImageType, imageInterpolation: ImageInterpolation): number[] {
  const imageProperties = {
    image: {data, width: 3, height: 1},
    image2: null,
    imageSmoothing: 0, imageInterpolation, imageWeight: 0, imageType, imageUnscale: [0, 255] as [number, number], imageMinValue: null, imageMaxValue: null,
  };
  return getRasterPoints(imageProperties, [0, -1, 2, 1], POSITIONS).features.map(d => Math.round(d.properties.value));
}

test('getRasterPoints', async t => {
  await t.test('reads Uint8 data with 1 band, without nodata', () => {
    assert.deepStrictEqual(getValues(new Uint8Array([0, 51, 102]), ImageType.SCALAR, ImageInterpolation.NEAREST), [0, 51, 102]);
    assert.deepStrictEqual(getValues(new Uint8Array([51, 51, 51]), ImageType.SCALAR, ImageInterpolation.CUBIC), [51, 51, 51]);
  });

  await t.test('reads vector Uint8 data with 2 bands, without nodata', () => {
    assert.deepStrictEqual(getValues(new Uint8Array([3, 4, 6, 8, 0, 0]), ImageType.VECTOR, ImageInterpolation.NEAREST), [5, 10, 0]);
  });

  await t.test('reads Uint8 data with 4 bands, nodata in the alpha channel', () => {
    assert.deepStrictEqual(getValues(new Uint8Array([0, 0, 0, 255, 51, 0, 0, 255, 0, 0, 0, 0]), ImageType.SCALAR, ImageInterpolation.NEAREST), [0, 51, NaN]);
  });
});
