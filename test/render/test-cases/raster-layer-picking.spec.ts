import {expect, test} from 'vitest';
import {ImageInterpolation} from '../../../src/deck/_utils/image-interpolation.js';
import {ImageType} from '../../../src/deck/_utils/image-type.js';
import type {RasterPointProperties} from '../../../src/deck/_utils/raster-data.js';
import {RasterLayer} from '../../../src/deck/layers/raster-layer/raster-layer.js';
import {createVectorImage, GLOBAL_BOUNDS, VECTOR_PALETTE} from '../data.js';
import {renderTestCase} from '../deck-test-utils.js';
import {createTestContext} from '../render-test-suite.js';

// pixels are 10 degrees apart from -180, the first and last row are at the poles
const PIXEL = {x: 17, y: 7};
const POSITION: [number, number] = [-10, 90 - 7 * 180 / 17];
const NODATA_POSITION: [number, number] = [40, 0];

const ctx = createTestContext('webgl');

test('raster-picking:webgl', async () => {
  const image = createVectorImage();
  await renderTestCase({
    name: 'raster-layer-picking',
    viewState: {longitude: 0, latitude: 0, zoom: 1},
    layers: [new RasterLayer({
      id: 'raster',
      image,
      imageType: ImageType.VECTOR,
      bounds: GLOBAL_BOUNDS,
      imageInterpolation: ImageInterpolation.NEAREST,
      palette: VECTOR_PALETTE,
      pickable: true,
    })],
  }, ctx);

  const pickRaster = async (position: [number, number]): Promise<RasterPointProperties | undefined> => {
    const [x, y] = ctx.deck!.getViewports()[0].project(position);
    const info = await ctx.deck!.pickObjectAsync({x, y});
    return (info as {raster?: RasterPointProperties} | null)?.raster;
  };

  const pixelIndex = PIXEL.y * image.width + PIXEL.x;
  const u = image.data[pixelIndex * 2];
  const v = image.data[pixelIndex * 2 + 1];

  // value and direction are encoded in 8 bits, in the palette range 0-22 and in 0-360 degrees
  const raster = await pickRaster(POSITION);
  expect(Math.abs(raster!.value - Math.hypot(u, v))).toBeLessThan(22 / 255);
  expect(Math.abs(raster!.direction! - (270 - Math.atan2(v, u) * 180 / Math.PI + 360) % 360)).toBeLessThan(360 / 255);

  expect(await pickRaster(NODATA_POSITION)).toBeUndefined();
});
