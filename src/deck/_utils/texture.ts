import type {Device, Texture, TextureFormat} from '@luma.gl/core';
import {isFloat16Array} from './float16.js';
import type {TextureData} from './texture-data.js';

const textureCache = new WeakMap<Device, WeakMap<TextureData, Texture>>();

function getTextureFormat(image: TextureData): TextureFormat {
  const {data, width, height} = image;
  const bandsCount = data.length / (width * height);

  if (data instanceof Uint8Array || data instanceof Uint8ClampedArray) {
    if (bandsCount === 4 || bandsCount === 3) {
      // WebGPU has no uint8x3 texture format, expanded to uint8x4 in getTextureUploadData
      return 'rgba8unorm';
    } else if (bandsCount === 2) {
      return 'rg8unorm';
    } else if (bandsCount === 1) {
      return 'r8unorm';
    } else {
      throw new Error('Unsupported data format');
    }
  } else if (isFloat16Array(data)) {
    if (bandsCount === 2) {
      return 'rg16float';
    } else if (bandsCount === 1) {
      return 'r16float';
    } else {
      throw new Error('Unsupported data format');
    }
  } else if (data instanceof Float32Array) {
    if (bandsCount === 2) {
      return 'rg32float';
    } else if (bandsCount === 1) {
      return 'r32float';
    } else {
      throw new Error('Unsupported data format');
    }
  } else {
    throw new Error('Unsupported data format');
  }
}

// expand uint8x3 to uint8x4 with opaque alpha
function expandUint8x3Data(data: Uint8Array | Uint8ClampedArray): Uint8Array {
  const pixelsCount = data.length / 3;
  const expandedData = new Uint8Array(pixelsCount * 4);
  for (let i = 0; i < pixelsCount; i++) {
    expandedData[i * 4] = data[i * 3];
    expandedData[i * 4 + 1] = data[i * 3 + 1];
    expandedData[i * 4 + 2] = data[i * 3 + 2];
    expandedData[i * 4 + 3] = 255;
  }
  return expandedData;
}

function getTextureUploadData(image: TextureData): ArrayBufferView {
  const {data, width, height} = image;
  const bandsCount = data.length / (width * height);

  if ((data instanceof Uint8Array || data instanceof Uint8ClampedArray) && bandsCount === 3) {
    return expandUint8x3Data(data);
  }

  // WebGL doesn't accept Float16Array, pass the same bytes as Uint16Array, see https://github.com/KhronosGroup/WebGL/issues/3531
  return isFloat16Array(data) ? new Uint16Array(data.buffer, data.byteOffset, data.length) : data;
}

export function createTextureCached(device: Device, image: TextureData): Texture {
  const cache2 = textureCache.get(device) ?? (() => {
    const cache2 = new WeakMap<TextureData, Texture>()
    textureCache.set(device, cache2);
    return cache2;
  })();

  const texture = cache2.get(image) ?? (() => {;
    const texture = device.createTexture({
      format: getTextureFormat(image),
      width: image.width,
      height: image.height,
      mipLevels: 1,
      sampler: {
        // custom interpolation and repeat in pixel.glsl
        magFilter: 'nearest',
        minFilter: 'nearest',
        addressModeU: 'clamp-to-edge',
        addressModeV: 'clamp-to-edge',
        lodMaxClamp: 0,
      },
    });
    texture.copyImageData({data: getTextureUploadData(image)});
    cache2.set(image, texture);
    return texture;
  })();
  return texture;
}

// empty texture required instead of null
const emptyTextureCache = new WeakMap<Device, Texture>();

export function createEmptyTextureCached(device: Device): Texture {
  const texture = emptyTextureCache.get(device) ?? (() => {
    const texture = device.createTexture({
      width: 1,
      height: 1,
      mipLevels: 1,
    });
    texture.copyImageData({data: new Uint8Array([0, 0, 0, 0])});
    emptyTextureCache.set(device, texture);
    return texture;
  })();
  return texture;
}
