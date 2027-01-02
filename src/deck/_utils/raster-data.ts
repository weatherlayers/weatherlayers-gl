import type {ImageProperties} from './image-properties.js';
import {ImageInterpolation} from './image-interpolation.js';
import {ImageType} from './image-type.js';
import {getImageTextureBands} from './image-bands.js';
import {getProjectFunction} from './project.js';
import {getPixelBands, hasPixelValue, getPixelMagnitudeValue, getPixelDirectionValue} from './pixel-value.js';
import {getPixelInterpolate, getImageDownscaleResolution} from './pixel.js';
import type {FloatData} from './texture-data.js';
import {isRepeatBounds, isPositionInBounds} from './bounds.js';

export interface RasterPointProperties {
  value: number;
  direction?: number;
}

function createRasterPoint(position: GeoJSON.Position, properties: RasterPointProperties): GeoJSON.Feature<GeoJSON.Point, RasterPointProperties> {
  return {type: 'Feature', geometry: { type: 'Point', coordinates: position }, properties};
}

export function getRasterPoints(imageProperties: ImageProperties, bounds: GeoJSON.BBox, positions: GeoJSON.Position[]): GeoJSON.FeatureCollection<GeoJSON.Point, RasterPointProperties> {
  const {image, image2, imageSmoothing, imageInterpolation, imageWeight, imageType, imageBands, imageUnscale, imageMinValue, imageMaxValue} = imageProperties;
  const {width, height} = image;
  const project = getProjectFunction(width, height, bounds);

  // smooth by downscaling resolution
  const imageDownscaleResolution = getImageDownscaleResolution(width, height, imageSmoothing);

  const isRepeatBoundsCache = isRepeatBounds(bounds);
  const imageTextureBands = getImageTextureBands(imageType, imageBands);

  const rasterPoints = positions.map(position => {
    if (!isPositionInBounds(position, bounds)) {
      // drop position out of bounds
      return createRasterPoint(position, {value: NaN});
    }

    const point = project(position);

    const uvX = point[0] / width;
    const uvY = point[1] / height;
    const pixel = getPixelBands(getPixelInterpolate(image, image2, imageDownscaleResolution, imageInterpolation, imageWeight, isRepeatBoundsCache, uvX, uvY), imageTextureBands);

    if (!hasPixelValue(pixel, imageUnscale)) {
      // drop nodata
      return createRasterPoint(position, {value: NaN});
    }

    const value = getPixelMagnitudeValue(pixel, imageType, imageUnscale);
    if (
      (typeof imageMinValue === 'number' && !isNaN(imageMinValue) && value < imageMinValue) ||
      (typeof imageMaxValue === 'number' && !isNaN(imageMaxValue) && value > imageMaxValue)
    ) {
      // drop value out of bounds
      return createRasterPoint(position, {value: NaN});
    }

    if (imageType === ImageType.VECTOR) {
      const direction = getPixelDirectionValue(pixel, imageType, imageUnscale);
      return createRasterPoint(position, {value, direction});
    } else {
      return createRasterPoint(position, {value});
    }
  });

  return {type: 'FeatureCollection', features: rasterPoints};
}

export function getRasterMagnitudeData(imageProperties: ImageProperties, bounds: GeoJSON.BBox): FloatData {
  const {image, image2, imageSmoothing, imageInterpolation, imageWeight, imageType, imageBands, imageUnscale, imageMinValue, imageMaxValue} = imageProperties;
  const {width, height} = image;

  // interpolation for entire data is slow, fallback to NEAREST interpolation + blur in worker
  // CPU speed (image 1440x721):
  // - NEAREST - 100 ms
  // - LINEAR - 600 ms
  // - CUBIC - 6 s
  // TODO: move getRasterMagnitudeData to GPU
  const effectiveImageInterpolation = imageInterpolation !== ImageInterpolation.NEAREST ? ImageInterpolation.NEAREST : imageInterpolation;

  // smooth by downscaling resolution
  const imageDownscaleResolution = getImageDownscaleResolution(width, height, imageSmoothing);

  const isRepeatBoundsCache = isRepeatBounds(bounds);
  const imageTextureBands = getImageTextureBands(imageType, imageBands);

  const magnitudeData = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = x + y * width;

      const uvX = x / width;
      const uvY = y / height;
      const pixel = getPixelBands(getPixelInterpolate(image, image2, imageDownscaleResolution, effectiveImageInterpolation, imageWeight, isRepeatBoundsCache, uvX, uvY), imageTextureBands);

      if (!hasPixelValue(pixel, imageUnscale)) {
        // drop nodata
        magnitudeData[i] = NaN;
        continue;
      }

      const value = getPixelMagnitudeValue(pixel, imageType, imageUnscale);
      if (
        (typeof imageMinValue === 'number' && !isNaN(imageMinValue) && value < imageMinValue) ||
        (typeof imageMaxValue === 'number' && !isNaN(imageMaxValue) && value > imageMaxValue)
      ) {
        // drop value out of bounds
        magnitudeData[i] = NaN;
        continue;
      }

      magnitudeData[i] = value;
    }
  }

  return {data: magnitudeData, width, height};
}