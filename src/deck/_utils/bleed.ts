import {isFloat16Array} from './float16.js';
import type {TextureData} from './texture-data.js';

const cache = new WeakMap<TextureData, Map<string, TextureData>>();

/**
 * extend edge values into nodata by the given distance in pixels, to avoid eroded edges (e.g. coastlines) with interpolation
 *
 * nodata is NaN in each band separately in float data, or alpha < 255 in RGBA data, see hasPixelValue
 */
export function bleedImage(image: TextureData, distance: number, repeat: boolean = false): TextureData {
  const {data, width, height} = image;
  const pixelsCount = width * height;
  const bandsCount = data.length / pixelsCount;
  const isFloat = isFloat16Array(data) || data instanceof Float32Array;
  if (!isFloat && bandsCount !== 4) {
    // no nodata
    return image;
  }

  const bleedData = data.slice(0);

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

  // extend values of the bands from startBand to endBand (exclusive), hasValue is updated with the extended pixels
  function bleedBands(startBand: number, endBand: number, hasValue: Uint8Array): boolean {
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
      return false;
    }

    // grow by 1px in each step, fill with the average of adjacent pixels with value from the previous steps
    for (let step = 0; step < distance && edge.length > 0; step++) {
      for (const i of edge) {
        const count = updateNeighbors(i);
        for (let band = startBand; band < endBand; band++) {
          let sum = 0;
          let valuesCount = 0;
          for (let n = 0; n < count; n++) {
            const j = neighbors[n];
            if (hasValue[j]) {
              sum += bleedData[j * bandsCount + band];
              valuesCount++;
            }
          }
          const value = sum / valuesCount;
          bleedData[i * bandsCount + band] = isFloat ? value : Math.round(value);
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
    return true;
  }

  let isChanged = false;
  const hasValue = new Uint8Array(pixelsCount);
  if (isFloat) {
    for (let band = 0; band < bandsCount; band++) {
      for (let i = 0; i < pixelsCount; i++) {
        hasValue[i] = isNaN(data[i * bandsCount + band]) ? 0 : 1;
      }
      isChanged = bleedBands(band, band + 1, hasValue) || isChanged;
    }
  } else {
    for (let i = 0; i < pixelsCount; i++) {
      hasValue[i] = data[i * bandsCount + 3] >= 255 ? 1 : 0;
    }
    isChanged = bleedBands(0, 3, hasValue);
    for (let i = 0; i < pixelsCount; i++) {
      if (hasValue[i]) {
        bleedData[i * bandsCount + 3] = 255;
      }
    }
  }

  return isChanged ? {data: bleedData, width, height} : image;
}

export function bleedImageCached(image: TextureData, distance: number, repeat: boolean = false): TextureData {
  // also handles undefined and NaN
  if (!(distance >= 1)) {
    return image;
  }

  const cache2 = cache.get(image) ?? (() => {
    const cache2 = new Map<string, TextureData>();
    cache.set(image, cache2);
    return cache2;
  })();

  const cacheKey = `${Math.floor(distance)}:${repeat}`;
  const result = cache2.get(cacheKey) ?? (() => {
    const result = bleedImage(image, Math.floor(distance), repeat);
    cache2.set(cacheKey, result);
    return result;
  })();
  return result;
}
