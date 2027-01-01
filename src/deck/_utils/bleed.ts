import {isFloat16Array} from './float16.js';
import {getImageBands} from './image-bands.js';
import type {ImageBands} from './image-bands.js';
import type {ImageType} from './image-type.js';
import type {TextureData} from './texture-data.js';

const cache = new WeakMap<TextureData, Map<string, TextureData>>();

/**
 * extend edge values into nodata by the given distance in pixels, to avoid eroded edges (e.g. coastlines) with interpolation
 *
 * nodata is NaN in the first selected band in float data, or alpha < 255 in RGBA data, see hasPixelValue
 */
export function bleedImage(image: TextureData, imageType: ImageType, imageBands: ImageBands, distance: number, repeat: boolean = false): TextureData {
  const {data, width, height} = image;
  const pixelsCount = width * height;
  const bandsCount = data.length / pixelsCount;
  const isFloat = isFloat16Array(data) || data instanceof Float32Array;
  if (!isFloat && bandsCount !== 4) {
    // no nodata
    return image;
  }

  const valueBandsCount = isFloat ? bandsCount : bandsCount - 1;
  const nodataBand = getImageBands(imageType, imageBands)[0];
  const hasValue = new Uint8Array(pixelsCount);
  for (let i = 0; i < pixelsCount; i++) {
    hasValue[i] = (isFloat ? !isNaN(data[i * bandsCount + nodataBand - 1]) : data[i * bandsCount + 3] >= 255) ? 1 : 0;
  }

  // reused to avoid allocation per pixel
  const neighbors = new Int32Array(8);
  function updateNeighbors(i: number): number {
    const x = i % width;
    const y = (i - x) / width;
    let count = 0;
    for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
      for (let dx = -1; dx <= 1; dx++) {
        let nx = x + dx;
        if (repeat) {
          nx = (nx + width) % width;
        } else if (nx < 0 || nx >= width) {
          continue;
        }
        const j = nx + ny * width;
        if (j !== i) {
          neighbors[count++] = j;
        }
      }
    }
    return count;
  }

  // nodata pixels adjacent to pixels with value
  let edge: number[] = [];
  const isQueued = new Uint8Array(pixelsCount);
  for (let i = 0; i < pixelsCount; i++) {
    if (hasValue[i]) {
      continue;
    }
    const count = updateNeighbors(i);
    for (let n = 0; n < count; n++) {
      if (hasValue[neighbors[n]]) {
        edge.push(i);
        isQueued[i] = 1;
        break;
      }
    }
  }
  if (edge.length === 0) {
    return image;
  }

  // grow by 1px in each step, fill with the average of adjacent pixels with value from the previous steps
  const bleedData = data.slice(0);
  const sums = new Float64Array(valueBandsCount);
  for (let step = 0; step < distance && edge.length > 0; step++) {
    for (const i of edge) {
      sums.fill(0);
      let valuesCount = 0;
      const count = updateNeighbors(i);
      for (let n = 0; n < count; n++) {
        const j = neighbors[n];
        if (hasValue[j]) {
          for (let band = 0; band < valueBandsCount; band++) {
            sums[band] += bleedData[j * bandsCount + band];
          }
          valuesCount++;
        }
      }

      for (let band = 0; band < valueBandsCount; band++) {
        const value = sums[band] / valuesCount;
        bleedData[i * bandsCount + band] = isFloat ? value : Math.round(value);
      }
      if (!isFloat) {
        bleedData[i * bandsCount + 3] = 255;
      }
    }

    for (const i of edge) {
      hasValue[i] = 1;
    }

    const nextEdge: number[] = [];
    for (const i of edge) {
      const count = updateNeighbors(i);
      for (let n = 0; n < count; n++) {
        const j = neighbors[n];
        if (!hasValue[j] && !isQueued[j]) {
          nextEdge.push(j);
          isQueued[j] = 1;
        }
      }
    }
    edge = nextEdge;
  }

  return {data: bleedData, width, height};
}

export function bleedImageCached(image: TextureData, imageType: ImageType, imageBands: ImageBands, distance: number, repeat: boolean = false): TextureData {
  // also handles undefined and NaN
  if (!(distance >= 1)) {
    return image;
  }

  const cache2 = cache.get(image) ?? (() => {
    const cache2 = new Map<string, TextureData>();
    cache.set(image, cache2);
    return cache2;
  })();

  // nodataBand is used only in float data, share the result for all bands in uint8 data
  const isFloat = isFloat16Array(image.data) || image.data instanceof Float32Array;
  const nodataBand = getImageBands(imageType, imageBands)[0];
  const cacheKey = `${Math.floor(distance)}:${repeat}:${isFloat ? nodataBand : 1}`;
  const result = cache2.get(cacheKey) ?? (() => {
    const result = bleedImage(image, imageType, imageBands, Math.floor(distance), repeat);
    cache2.set(cacheKey, result);
    return result;
  })();
  return result;
}
