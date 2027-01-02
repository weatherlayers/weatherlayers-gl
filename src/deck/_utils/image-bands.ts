import {ImageType} from './image-type.js';
import type {TextureData} from './texture-data.js';

// bands are indexed from 1, same as in GDAL, 0 is a missing band
export type ScalarBands = [magnitude: number];
export type VectorBands = [u: number, v: number];
export type ImageBands = ScalarBands | VectorBands | null;

export type ImageTextureBands = [band1: number, band2: number];

export function getImageTextureBands(imageType: ImageType, imageBands: ImageBands): ImageTextureBands {
  if (imageBands) {
    return [imageBands[0], imageBands[1] ?? 0];
  } else {
    return imageType === ImageType.VECTOR ? [1, 2] : [1, 0];
  }
}

export function validateImageBands(image: TextureData | null, imageType: ImageType, imageBands: ImageBands): void {
  if (!image || !imageBands) {
    return;
  }

  if (imageType === ImageType.VECTOR) {
    if (imageBands.length !== 2) {
      throw new Error('imageBands must have 2 bands for vector data');
    }
  } else {
    if (imageBands.length !== 1) {
      throw new Error('imageBands must have 1 band for scalar data');
    }
  }

  const {data, width, height} = image;
  const bandsCount = data.length / (width * height);
  const valueBandsCount = bandsCount === 4 ? 3 : bandsCount; // band 4 is alpha
  if (imageBands.some(band => !Number.isInteger(band) || band < 1 || band > valueBandsCount)) {
    throw new Error(`imageBands must be between 1 and ${valueBandsCount}`);
  }
}
