import type {ShaderModule} from '@luma.gl/shaders/api';
import type {Texture} from '@luma.gl/core';
import type {CoordinateSystem, Viewport} from '@deck.gl/core';
import type {BitmapBoundingBox} from '@deck.gl/layers';
import {isRepeatBounds} from '../../_utils/bounds.js';
import {getImageDownscaleResolution} from '../../_utils/pixel.js';
import {isViewportGlobe} from '../../_utils/viewport.js';
import sourceCode from './image-position-module.glsl.js';

export type ImagePositionModuleProps = {
  viewport: Viewport;
  framebufferViewport?: number[]; // in device pixels
  bounds: BitmapBoundingBox;
  _imageCoordinateSystem?: CoordinateSystem;
  imageTexture: Texture;
  imageSmoothing?: number | null;
};

type Mat4 = [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number];

type ImagePositionModuleUniforms = {
  fragCoordToMercator: Mat4;
  centerInteger: [number, number];
  centerFraction: [number, number];
  radiansToImage: [number, number];
  centerMercatorY: number;
  enabled: number;
};

const TILE_SIZE = 512;
const COMMON_TO_MERCATOR = 2 * Math.PI / TILE_SIZE;
const DEGREES_TO_RADIANS = Math.PI / 180;

// row-major
type Mat3 = [number, number, number, number, number, number, number, number, number];

function invert([a, b, c, d, e, f, g, h, i]: Mat3): Mat3 | null {
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (!det || !Number.isFinite(det)) {
    return null;
  }
  return [
    (e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det,
    (f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det,
    (d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det,
  ];
}

function multiply(a: Mat3, b: Mat3): Mat3 {
  return a.map((_, i) => {
    const row = Math.floor(i / 3) * 3;
    const column = i % 3;
    return a[row] * b[column] + a[row + 1] * b[column + 3] + a[row + 2] * b[column + 6];
  }) as Mat3;
}

/**
 * Precise position in the image, for an image in degrees in Web Mercator viewport.
 *
 * Positions are calculated here in 64-bit floats for the viewport center, and in the shader relative to it.
 */
export function getImagePositionUniforms(props: ImagePositionModuleProps): ImagePositionModuleUniforms | null {
  const {viewport, framebufferViewport, bounds, _imageCoordinateSystem, imageTexture, imageSmoothing} = props;
  if (!framebufferViewport || isViewportGlobe(viewport) || !viewport.isGeospatial || _imageCoordinateSystem !== 'lnglat') {
    return null;
  }

  // common space at zero elevation -> clip space
  const m = viewport.viewProjectionMatrix;
  const commonToClip: Mat3 = [
    m[0], m[4], m[12],
    m[1], m[5], m[13],
    m[3], m[7], m[15],
  ];
  const clipToCommon = invert(commonToClip);
  if (!clipToCommon) {
    return null;
  }

  const centerX = clipToCommon[2] / clipToCommon[8];
  const centerY = clipToCommon[5] / clipToCommon[8];
  const clipToCommonDelta = invert(multiply(commonToClip, [
    1, 0, centerX,
    0, 1, centerY,
    0, 0, 1,
  ]));
  if (!clipToCommonDelta || !Number.isFinite(centerX) || !Number.isFinite(centerY)) {
    return null;
  }

  const [x, y, width, height] = framebufferViewport;
  const matrix = multiply(clipToCommonDelta, [
    2 / width, 0, -2 * x / width - 1,
    0, 2 / height, -2 * y / height - 1,
    0, 0, 1,
  ]);
  // scale all values by the same number to avoid large differences, doesn't change the result
  const s = 1 / matrix[8];
  const k = s * COMMON_TO_MERCATOR;

  const [minLng, minLat, maxLng, maxLat] = bounds as [number, number, number, number];
  const imageDownscaleResolution = getImageDownscaleResolution(imageTexture.width, imageTexture.height, imageSmoothing ?? 0);
  const sizeX = isRepeatBounds([minLng, minLat, maxLng, maxLat]) ? imageDownscaleResolution[0] : imageDownscaleResolution[0] - 1;
  const sizeY = imageDownscaleResolution[1] - 1;

  const centerMercatorX = centerX * COMMON_TO_MERCATOR - Math.PI;
  const centerMercatorY = centerY * COMMON_TO_MERCATOR - Math.PI;
  const centerLng = centerMercatorX / DEGREES_TO_RADIANS;
  const centerLat = Math.atan(Math.sinh(centerMercatorY)) / DEGREES_TO_RADIANS;
  const centerImageX = (centerLng - minLng) / (maxLng - minLng) * sizeX;
  const centerImageY = (centerLat - maxLat) / (minLat - maxLat) * sizeY;

  return {
    fragCoordToMercator: [
      matrix[0] * k, matrix[3] * k, 0, matrix[6] * s,
      matrix[1] * k, matrix[4] * k, 0, matrix[7] * s,
      0, 0, 1, 0,
      matrix[2] * k, matrix[5] * k, 0, matrix[8] * s,
    ],
    centerInteger: [Math.floor(centerImageX), Math.floor(centerImageY)],
    centerFraction: [centerImageX - Math.floor(centerImageX), centerImageY - Math.floor(centerImageY)],
    radiansToImage: [
      sizeX / ((maxLng - minLng) * DEGREES_TO_RADIANS),
      sizeY / ((minLat - maxLat) * DEGREES_TO_RADIANS),
    ],
    centerMercatorY,
    enabled: 1,
  };
}

function getUniforms(props: Partial<ImagePositionModuleProps> = {}): Partial<ImagePositionModuleUniforms> {
  const uniforms = props.viewport ? getImagePositionUniforms(props as ImagePositionModuleProps) : null;
  return uniforms ?? {enabled: 0};
}

export const imagePositionModule = {
  name: 'imagePosition',
  vs: sourceCode,
  fs: sourceCode,
  uniformTypes: {
    fragCoordToMercator: 'mat4x4<f32>',
    centerInteger: 'vec2<f32>',
    centerFraction: 'vec2<f32>',
    radiansToImage: 'vec2<f32>',
    centerMercatorY: 'f32',
    enabled: 'f32',
  },
  getUniforms,
} as const satisfies ShaderModule<ImagePositionModuleProps, ImagePositionModuleUniforms, {}>;
