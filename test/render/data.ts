import type {ScalarBands, VectorBands} from '../../src/deck/_utils/image-bands.js';
import {ImageType} from '../../src/deck/_utils/image-type.js';
import type {TextureData} from '../../src/deck/_utils/texture-data.js';
import type {Palette} from 'cpt2js';

const WIDTH = 36;
const HEIGHT = 18;

export const GLOBAL_BOUNDS: [number, number, number, number] = [-180, -90, 180, 90];
export const LOCAL_BOUNDS: [number, number, number, number] = [-40, -30, 80, 60];
export const MERCATOR_BOUNDS: [number, number, number, number] = [-180, -85.051129, 180, 85.051129];

export const VIEW_STATE = {longitude: -20, latitude: 20, zoom: 2};
export const ANTIMERIDIAN_VIEW_STATE = {longitude: 180, latitude: 20, zoom: 2};

export const VECTOR_PALETTE: Palette = [
  [0, [0, 0, 255, 255]],
  [8, [0, 255, 0, 128]],
  [16, [255, 60, 0, 255]],
  [22, [255, 255, 255, 40]],
];

export const SCALAR_PALETTE: Palette = [
  [970, [0, 0, 255]],
  [1010, [0, 160, 0]],
  [1045, [255, 0, 0]],
];

function isNodata(x: number): boolean {
  return x > 20 && x < 25;
}

// wind, low resolution, so that differences in interpolation are visible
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

// pressure, highs and lows of different strength, [x, y, value difference]
const PRESSURE_SYSTEMS: [number, number, number][] = [
  [7, 4, 38], [15, 6, -42], [22, 4, 30], [29, 6, -34],
  [9, 11, -26], [17, 12, 24], [25, 11, -20], [32, 12, 28],
];

export function createScalarImage({nodata = true}: {nodata?: boolean} = {}): TextureData {
  const data = new Float32Array(WIDTH * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      data[y * WIDTH + x] = nodata && isNodata(x) ? NaN : PRESSURE_SYSTEMS.reduce(
        (value, [systemX, systemY, difference]) => value + difference * Math.exp(-((x - systemX) ** 2 + (y - systemY) ** 2) / 8),
        1010
      );
    }
  }
  return {data, width: WIDTH, height: HEIGHT};
}

const VECTOR_IMAGE_UNSCALE: [number, number] = [-20, 20];
export const SCALAR_IMAGE_UNSCALE: [number, number] = [960, 1060];

// the same values in 8 bits, no data is in the alpha channel
export function createUint8x4Image(image: TextureData, [min, max]: [number, number]): TextureData {
  const {width, height} = image;
  const bandsCount = image.data.length / (width * height);
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    for (let band = 0; band < bandsCount; band++) {
      data[i * 4 + band] = Math.round((image.data[i * bandsCount + band] - min) / (max - min) * 255);
    }
    data[i * 4 + 3] = Number.isNaN(image.data[i * bandsCount]) ? 0 : 255;
  }
  return {data, width, height};
}

// the same values in 8 bits without no data, e.g. from GeoTIFF
function createUint8x1Image(image: TextureData, unscale: [number, number]): TextureData {
  return {...image, data: createUint8x4Image(image, unscale).data.filter((_, i) => i % 4 === 0) as Uint8Array};
}

function createUint8x2Image(image: TextureData, unscale: [number, number]): TextureData {
  return {...image, data: createUint8x4Image(image, unscale).data.filter((_, i) => i % 4 < 2) as Uint8Array};
}

function createUint8x3Image(uint8x4Image: TextureData): TextureData {
  return {...uint8x4Image, data: uint8x4Image.data.filter((_, i) => i % 4 < 3) as Uint8Array};
}

// the same values in float16, values around 1000 are rounded to 0.5 or 1
export function createFloat16Image(image: TextureData): TextureData {
  return {...image, data: new Float16Array(image.data)};
}

// the same data in uint8, float16 and float32
export const VECTOR_UINT8X2_PROPS = {image: createUint8x2Image(createVectorImage({nodata: false}), VECTOR_IMAGE_UNSCALE), imageType: ImageType.VECTOR, imageUnscale: VECTOR_IMAGE_UNSCALE};
export const VECTOR_UINT8X4_PROPS = {image: createUint8x4Image(createVectorImage(), VECTOR_IMAGE_UNSCALE), imageType: ImageType.VECTOR, imageUnscale: VECTOR_IMAGE_UNSCALE};
export const VECTOR_FLOAT16X2_PROPS = {image: createFloat16Image(createVectorImage()), imageType: ImageType.VECTOR};
export const VECTOR_FLOAT32X2_PROPS = {image: createVectorImage(), imageType: ImageType.VECTOR};
export const SCALAR_UINT8X1_PROPS = {image: createUint8x1Image(createScalarImage({nodata: false}), SCALAR_IMAGE_UNSCALE), imageType: ImageType.SCALAR, imageUnscale: SCALAR_IMAGE_UNSCALE};
export const SCALAR_UINT8X4_PROPS = {image: createUint8x4Image(createScalarImage(), SCALAR_IMAGE_UNSCALE), imageType: ImageType.SCALAR, imageUnscale: SCALAR_IMAGE_UNSCALE};
export const SCALAR_FLOAT16X1_PROPS = {image: createFloat16Image(createScalarImage()), imageType: ImageType.SCALAR};
export const SCALAR_FLOAT32X1_PROPS = {image: createScalarImage(), imageType: ImageType.SCALAR};

// v, u and scalar in a single image, not in the default order to test that the bands are used
function createCombinedUint8x4Image(vectorImage: TextureData, scalarImage: TextureData): TextureData {
  const vectorUint8x4Image = createUint8x4Image(vectorImage, VECTOR_IMAGE_UNSCALE);
  const scalarUint8x4Image = createUint8x4Image(scalarImage, SCALAR_IMAGE_UNSCALE);
  const data = new Uint8Array(vectorUint8x4Image.data.length);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = vectorUint8x4Image.data[i + 1];
    data[i + 1] = vectorUint8x4Image.data[i];
    data[i + 2] = scalarUint8x4Image.data[i];
    data[i + 3] = vectorUint8x4Image.data[i + 3];
  }
  return {...vectorImage, data};
}

function createCombinedFloat32x3Image(vectorImage: TextureData, scalarImage: TextureData): TextureData {
  const data = new Float32Array(scalarImage.data.length * 3);
  for (let i = 0; i < scalarImage.data.length; i++) {
    data[i * 3] = vectorImage.data[i * 2 + 1];
    data[i * 3 + 1] = vectorImage.data[i * 2];
    data[i * 3 + 2] = scalarImage.data[i];
  }
  return {...vectorImage, data};
}

const COMBINED_UINT8X3_IMAGE = createUint8x3Image(createCombinedUint8x4Image(createVectorImage({nodata: false}), createScalarImage({nodata: false})));
const COMBINED_UINT8X4_IMAGE = createCombinedUint8x4Image(createVectorImage(), createScalarImage());
const COMBINED_FLOAT32X3_IMAGE = createCombinedFloat32x3Image(createVectorImage(), createScalarImage());
const COMBINED_FLOAT16X3_IMAGE = createFloat16Image(COMBINED_FLOAT32X3_IMAGE);
export const COMBINED_VECTOR_UINT8X3_PROPS = {...VECTOR_UINT8X4_PROPS, image: COMBINED_UINT8X3_IMAGE, imageBands: [2, 1] as VectorBands};
export const COMBINED_VECTOR_UINT8X4_PROPS = {...VECTOR_UINT8X4_PROPS, image: COMBINED_UINT8X4_IMAGE, imageBands: [2, 1] as VectorBands};
export const COMBINED_VECTOR_FLOAT16X3_PROPS = {...VECTOR_FLOAT16X2_PROPS, image: COMBINED_FLOAT16X3_IMAGE, imageBands: [2, 1] as VectorBands};
export const COMBINED_VECTOR_FLOAT32X3_PROPS = {...VECTOR_FLOAT32X2_PROPS, image: COMBINED_FLOAT32X3_IMAGE, imageBands: [2, 1] as VectorBands};
export const COMBINED_SCALAR_UINT8X3_PROPS = {...SCALAR_UINT8X4_PROPS, image: COMBINED_UINT8X3_IMAGE, imageBands: [3] as ScalarBands};
export const COMBINED_SCALAR_UINT8X4_PROPS = {...SCALAR_UINT8X4_PROPS, image: COMBINED_UINT8X4_IMAGE, imageBands: [3] as ScalarBands};
export const COMBINED_SCALAR_FLOAT16X3_PROPS = {...SCALAR_FLOAT16X1_PROPS, image: COMBINED_FLOAT16X3_IMAGE, imageBands: [3] as ScalarBands};
export const COMBINED_SCALAR_FLOAT32X3_PROPS = {...SCALAR_FLOAT32X1_PROPS, image: COMBINED_FLOAT32X3_IMAGE, imageBands: [3] as ScalarBands};
