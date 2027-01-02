import type {TextureData} from './texture-data.js';

export type ImageUnscale = [min: number, max: number] | null;

export function validateImageUnscale(image: TextureData | null, imageUnscale: ImageUnscale): void {
  if (!image || !imageUnscale) {
    return;
  }

  const {data} = image;
  if (!(data instanceof Uint8Array || data instanceof Uint8ClampedArray)) {
    throw new Error('imageUnscale can be applied to Uint8 data only');
  }
}
