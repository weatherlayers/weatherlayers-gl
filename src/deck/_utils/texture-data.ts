import type {TypedArrayWithDimensions} from 'geotiff';
import {isFloat16Array} from './float16.js';
import {getLibrary} from './library.js';
import {Queue} from './queue.js';

export type TextureDataArray = Uint8Array | Uint8ClampedArray | Float16Array | Float32Array;

export interface TextureData {
  data: TextureDataArray;
  width: number;
  height: number;
}

export type FloatDataArray = Float32Array;

export interface FloatData {
  data: FloatDataArray;
  width: number;
  height: number;
}

export interface LoadOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface CachedLoadOptions<T> extends LoadOptions {
  cache?: Map<string, T | Promise<T>> | false;
}

export type LoadFunction<T> = (url: string, options?: LoadOptions) => Promise<T>;
export type CachedLoadFunction<T> = (url: string, options?: CachedLoadOptions<T>) => Promise<T>;

const DEFAULT_CACHE = new Map<string, any>();

// uint8 data can't store NaN, expand uint8x1, uint8x2, uint8x3 to uint8x4 with nodata in the alpha channel, same as in PNG
function maskUint8Data(data: Uint8Array | Uint8ClampedArray, bandsCount: number, nodata: number | null): Uint8Array | Uint8ClampedArray {
  if (bandsCount > 3) {
    // no space for alpha
    return data;
  }
  if (bandsCount < 3 && nodata == undefined) {
    // nothing to mask, but uint8x3 is always expanded, because WebGPU has no uint8x3 texture format
    return data;
  }

  const pixelsCount = data.length / bandsCount;
  const maskedData = new Uint8Array(pixelsCount * 4);
  for (let i = 0; i < pixelsCount; i++) {
    let hasValue = false;
    for (let band = 0; band < bandsCount; band++) {
      const value = data[i * bandsCount + band];
      maskedData[i * 4 + band] = value;
      hasValue ||= value !== nodata; // nodata is in all bands
    }
    maskedData[i * 4 + 3] = hasValue ? 255 : 0;
  }
  return maskedData;
}

// expand uint8x2, uint8x3 with alpha in the last band to uint8x4, same as in PNG
function expandUint8Data(data: Uint8Array | Uint8ClampedArray, bandsCount: number): Uint8Array | Uint8ClampedArray {
  if (bandsCount !== 2 && bandsCount !== 3) {
    return data;
  }

  const pixelsCount = data.length / bandsCount;
  const expandedData = new Uint8Array(pixelsCount * 4);
  for (let i = 0; i < pixelsCount; i++) {
    for (let band = 0; band < bandsCount - 1; band++) {
      expandedData[i * 4 + band] = data[i * bandsCount + band];
    }
    expandedData[i * 4 + 3] = data[i * bandsCount + bandsCount - 1];
  }
  return expandedData;
}

function maskFloatData(data: Float16Array | Float32Array, nodata: number): Float16Array | Float32Array {
  const maskedData = data.slice();
  for (let i = 0; i < maskedData.length; i++) {
    if (maskedData[i] === nodata) {
      maskedData[i] = NaN;
    }
  }
  return maskedData;
}

const imageDecodeQueue = new Queue();

async function loadImage(url: string, options?: LoadOptions): Promise<TextureData> {
  // if custom headers are provided, load the url as blob
  let blobUrl: string | undefined;
  if (options?.headers || options?.signal) {
    const response = await fetch(url, {headers: options.headers, signal: options.signal});
    if (!response.ok) {
      throw new Error(`URL ${url} can't be loaded. Status: ${response.status}`);
    }
    const blob = await response.blob();
    blobUrl = URL.createObjectURL(blob);
  }

  // otherwise, load the url as image, to allow for a lower CSP policy
  const image = new Image();
  try {
    await new Promise((resolve, reject) => {
      image.addEventListener('load', resolve);
      image.addEventListener('error', reject);
      image.crossOrigin = 'anonymous';
      image.src = blobUrl ?? url;
    });
  } catch (e) {
    throw new Error(`URL ${url} can't be loaded.`, {cause: e});
  } finally {
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
    }
  }

  // decode images in a global queue to ensure only a single decode runs at a time
  // fixes "Image can't be decoded" error by avoiding multiple parallel decodes to hit a memory limit
  // see https://issues.chromium.org/issues/40676514
  try {
    await imageDecodeQueue.run(() => image.decode());
  } catch (e) {
    throw new Error(`Image ${url} can't be decoded.`, {cause: e});
  }

  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0);
  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  const {data, width, height} = imageData;

  const textureData = {data, width, height};
  return textureData;
}

async function loadGeotiff(url: string, options?: LoadOptions): Promise<TextureData> {
  const GeoTIFF = await getLibrary('geotiff');

  let geotiff;
  try {
    geotiff = await GeoTIFF.fromUrl(url, {
      allowFullFile: true,
      blockSize: Number.MAX_SAFE_INTEGER, // larger blockSize helps with errors, see https://github.com/geotiffjs/geotiff/issues/218
      fetch: (url: string, init?: RequestInit) => fetch(url, {...init, headers: {...init?.headers, ...options?.headers}}),
    } as any, options?.signal); // remove any with geotiff@3.1.0, see https://github.com/geotiffjs/geotiff.js/pull/530
  } catch (e) {
    throw new Error(`Image ${url} can't be decoded.`, {cause: e});
  }
  const geotiffImage = await geotiff.getImage(0);

  const sourceData = await geotiffImage.readRasters({interleave: true, signal: options?.signal}) as TypedArrayWithDimensions;
  if (!(sourceData instanceof Uint8Array || sourceData instanceof Uint8ClampedArray || sourceData instanceof Float32Array)) {
    throw new Error('Unsupported data format');
  }

  // geotiff.js returns float16 data as Float32Array, convert it back to save memory
  // remove the conversion with native Float16Array support, see https://github.com/geotiffjs/geotiff.js/pull/478
  const isFloat16 = geotiffImage.getSampleFormat() === 3 && geotiffImage.getBitsPerSample() === 16;
  const typedData = isFloat16 && typeof Float16Array !== 'undefined' ? new Float16Array(sourceData) : sourceData;

  const width = geotiffImage.getWidth();
  const height = geotiffImage.getHeight();
  const bandsCount = typedData.length / (width * height);
  const isUint8 = typedData instanceof Uint8Array || typedData instanceof Uint8ClampedArray;
  const isFloat = isFloat16Array(typedData) || typedData instanceof Float32Array;

  // the last band is alpha, distinguishes uint8x2 with alpha from uint8x2 with two values
  const hasAlpha = geotiffImage.fileDirectory.getValue('ExtraSamples')?.at(-1) === 2;

  const nodata = geotiffImage.getGDALNoData();
  let data: TextureDataArray = typedData;
  if (isUint8) {
    // alpha has priority over nodata
    if (hasAlpha) {
      data = expandUint8Data(typedData, bandsCount);
    } else {
      data = maskUint8Data(typedData, bandsCount, nodata);
    }
  } else if (isFloat) {
    if (nodata != undefined) {
      // GDAL_NODATA is parsed from text as float64, round it to the data precision to allow for exact comparison
      // e.g. -9999 is stored in float16 as -10000, 1.28 is stored in float32 as 1.2799999713897705
      const typedNodata = isFloat16Array(typedData) ? Math.f16round(nodata) : Math.fround(nodata);
      data = maskFloatData(typedData, typedNodata);
    }
  }

  const textureData = {data, width, height};
  return textureData;
}

function loadCached<T>(loadFunction: LoadFunction<T>): CachedLoadFunction<T> {
  return async (url: string, options?: CachedLoadOptions<T>) => {
    if (options?.cache === false) {
      return loadFunction(url);
    }

    const cache = options?.cache ?? DEFAULT_CACHE;
    const cacheKey = url + (options?.headers ? ':' + JSON.stringify(options?.headers) : '');
    const dataOrPromise = cache.get(cacheKey);
    if (dataOrPromise) {
      return dataOrPromise;
    }
    
    const optionsWithoutCache = {...options, cache: undefined};
    const dataPromise = loadFunction(url, optionsWithoutCache);
    cache.set(cacheKey, dataPromise);
    dataPromise.then(data => {
      cache.set(cacheKey, data);
    }).catch(() => {
      cache.delete(cacheKey);
    });
    return dataPromise;
  };
}

export const loadTextureData = loadCached(async (url: string, options?: LoadOptions) => {
  if (url.includes('.png') || url.includes('.webp') || url.includes('image/png') || url.includes('image/webp')) {
    return loadImage(url, options);
  } else if (url.includes('.tif') || url.includes('image/tif')) {
    return loadGeotiff(url, options);
  } else {
    throw new Error('Unsupported data format');
  }
});

export const loadJson = loadCached(async (url: string, options?: LoadOptions)  => {
  const response = await fetch(url, {headers: options?.headers});
  if (!response.ok) {
    throw new Error(`URL ${url} can't be loaded. Status: ${response.status}`);
  }
  return response.json();
});