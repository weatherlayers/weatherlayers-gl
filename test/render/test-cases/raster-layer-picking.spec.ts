import {expect, test} from 'vitest';
import {ImageType} from '../../../src/deck/_utils/image-type.js';
import type {RasterPointProperties} from '../../../src/deck/_utils/raster-data.js';
import type {TextureData} from '../../../src/deck/_utils/texture-data.js';
import {RasterLayer} from '../../../src/deck/layers/raster-layer/raster-layer.js';
import {GLOBAL_BOUNDS, PALETTE} from '../data.js';
import {WIDTH, HEIGHT} from '../constants.js';
import {renderTestCase, TEST_DEVICE_TYPE} from '../deck-test-utils.js';
import {createTestContext} from '../render-test-suite.js';

// constant wind of 10 m/s from the west in the western hemisphere, no data in the eastern hemisphere
function createImage(): TextureData {
  const width = 36;
  const height = 18;
  const data = new Float32Array(width * height * 2);
  for (let i = 0; i < width * height; i++) {
    const nodata = i % width >= width / 2;
    data[i * 2] = nodata ? NaN : 10;
    data[i * 2 + 1] = nodata ? NaN : 0;
  }
  return {data, width, height};
}

const ctx = createTestContext();

test.skipIf(TEST_DEVICE_TYPE !== 'webgl')(`raster-picking:${TEST_DEVICE_TYPE}`, async () => {
  await renderTestCase({
    name: 'raster-picking',
    viewState: {longitude: 0, latitude: 0, zoom: 1},
    layers: [new RasterLayer({
      id: 'raster',
      image: createImage(),
      imageType: ImageType.VECTOR,
      bounds: GLOBAL_BOUNDS,
      palette: PALETTE,
      pickable: true,
    })],
  }, ctx);

  const pickRaster = async (x: number): Promise<RasterPointProperties | undefined> => {
    const info = await ctx.deck!.pickObjectAsync({x, y: HEIGHT / 2});
    return (info as {raster?: RasterPointProperties} | null)?.raster;
  };

  // value and direction are encoded in 8 bits, in the palette range 0-22 and in 0-360 degrees
  const raster = await pickRaster(WIDTH / 4);
  expect(Math.abs(raster!.value - 10)).toBeLessThan(22 / 255);
  expect(Math.abs(raster!.direction! - 270)).toBeLessThan(360 / 255);

  expect(await pickRaster(WIDTH * 3 / 4)).toBeUndefined();
});
