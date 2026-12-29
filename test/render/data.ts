import type {TextureData} from '../../src/deck/_utils/texture-data.js';
import type {Palette} from 'cpt2js';

const WIDTH = 36;
const HEIGHT = 18;

export const GLOBAL_BOUNDS: [number, number, number, number] = [-180, -90, 180, 90];
export const LOCAL_BOUNDS: [number, number, number, number] = [-40, -30, 80, 60];
export const MERCATOR_BOUNDS: [number, number, number, number] = [-180, -85.051129, 180, 85.051129];

export const PALETTE: Palette = [
  [0, [0, 0, 255, 255]],
  [8, [0, 255, 0, 128]],
  [16, [255, 60, 0, 255]],
  [22, [255, 255, 255, 40]],
];

function isNodata(x: number): boolean {
  return x > 20 && x < 25;
}

// low resolution, so that differences in interpolation are visible
export function createVectorImage({nodata = true, offset = 0}: {nodata?: boolean, offset?: number} = {}): TextureData {
  const data = new Float32Array(WIDTH * HEIGHT * 2);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const i = (y * WIDTH + x) * 2;
      data[i] = nodata && isNodata(x) ? NaN : 12 * Math.cos(y / 3) + 5 + offset;
      data[i + 1] = nodata && isNodata(x) ? NaN : 10 * Math.sin(x / 4) + 3 + offset;
    }
  }
  return {data, width: WIDTH, height: HEIGHT};
}

export const BYTE_IMAGE_UNSCALE: [number, number] = [-20, 20];

export function createByteVectorImage(): TextureData {
  const data = new Uint8Array(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const i = (y * WIDTH + x) * 4;
      data[i] = 128 + 90 * Math.cos(y / 3);
      data[i + 1] = 128 + 90 * Math.sin(x / 4);
      data[i + 3] = isNodata(x) ? 0 : 255;
    }
  }
  return {data, width: WIDTH, height: HEIGHT};
}

// highs and lows of different strength, [x, y, value difference]
const PRESSURE_SYSTEMS: [number, number, number][] = [
  [7, 4, 38], [15, 6, -42], [22, 4, 30], [29, 6, -34],
  [9, 11, -26], [17, 12, 24], [25, 11, -20], [32, 12, 28],
];

export function createPressureSystemsImage(): TextureData {
  const data = new Float32Array(WIDTH * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      data[y * WIDTH + x] = PRESSURE_SYSTEMS.reduce(
        (value, [systemX, systemY, difference]) => value + difference * Math.exp(-((x - systemX) ** 2 + (y - systemY) ** 2) / 8),
        1010
      );
    }
  }
  return {data, width: WIDTH, height: HEIGHT};
}
