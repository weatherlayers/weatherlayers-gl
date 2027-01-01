import {expose, transfer} from 'comlink';
import type {TextureDataArray} from '../../_utils/texture-data.js';
import type {ImageInterpolation} from '../../_utils/image-interpolation.js';
import type {ImageProperties} from '../../_utils/image-properties.js';
import type {ImageType} from '../../_utils/image-type.js';
import type {ImageBands} from '../../_utils/image-bands.js';
import type {ImageUnscale} from '../../_utils/image-unscale.js';
import {getHighLowPointDataMain} from './high-low-point-worker-main.js';

const highLowPointWorker = {
  getHighLowPointData(
    data: TextureDataArray,
    width: number,
    height: number,
    data2: TextureDataArray | null,
    width2: number | null,
    height2: number | null,
    imageSmoothing: number,
    imageInterpolation: ImageInterpolation,
    imageWeight: number,
    imageType: ImageType,
    imageBands: ImageBands,
    imageUnscale: ImageUnscale,
    imageMinValue: number | null,
    imageMaxValue: number | null,
    bounds: GeoJSON.BBox,
    radius: number
  ): Float32Array {
    const image = {data, width, height};
    const image2 = data2 ? {data: data2, width: width2!, height: height2!} : null;
    const imageProperties: ImageProperties = {image, image2, imageSmoothing, imageInterpolation, imageWeight, imageType, imageBands, imageUnscale, imageMinValue, imageMaxValue};
    const highLowPointData = getHighLowPointDataMain(imageProperties, bounds, radius);
    return transfer(highLowPointData, [highLowPointData.buffer]);
  },
};

export type HighLowPointWorkerApi = typeof highLowPointWorker;

expose(highLowPointWorker);
