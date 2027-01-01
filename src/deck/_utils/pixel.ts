import {frac, add, dot, mul, mixOne, mix} from './glsl.js';
import {ImageInterpolation} from './image-interpolation.js';
import type {TextureData} from './texture-data.js';

type ImageDownscaleResolution = [width: number, height: number];

function getPixel(image: TextureData, imageDownscaleResolution: ImageDownscaleResolution, isRepeatBounds: boolean, iuvX: number, iuvY: number, offsetX: number, offsetY: number): number[] {
  const {data, width, height} = image;
  const bandsCount = data.length / (width * height);

  let uvX = (iuvX + offsetX + 0.5) / imageDownscaleResolution[0];
  const uvY = (iuvY + offsetY + 0.5) / imageDownscaleResolution[1];
  if (isRepeatBounds) {
    uvX = frac(uvX);
  }

  let positionX = uvX * width;
  let positionY = uvY * height;

  // with odd imageSmoothing, positions are exactly between pixels, small epsilon avoids picking a random side by rounding errors
  positionX += 1 / 512;
  positionY += 1 / 512;

  const pixelPositionX = Math.max(0, Math.min(width - 1, Math.floor(positionX)));
  const pixelPositionY = Math.max(0, Math.min(height - 1, Math.floor(positionY)));
  return new Array(bandsCount).fill(undefined).map((_, band) => {
    return data[(pixelPositionX + pixelPositionY * width) * bandsCount + band];
  });
}

// cubic B-spline
const BS_A = [ 3, -6,   0, 4].map(x => x / 6);
const BS_B = [-1,  6, -12, 8].map(x => x / 6);

function powers(x: number): number[] { 
  return [x * x * x, x * x, x, 1]; 
}

function spline(c0: number[], c1: number[], c2: number[], c3: number[], a: number): number[] {
  const color = add(add(add(
    mul(c0, dot(BS_B, powers(a + 1.))),
    mul(c1, dot(BS_A, powers(a     )))),
    mul(c2, dot(BS_A, powers(1. - a)))),
    mul(c3, dot(BS_B, powers(2. - a))));

  // fix precision loss in alpha channel
  if (color.length === 4) {
    color[3] = (c0[3] > 0 && c1[3] > 0 && c2[3] > 0 && c3[3] > 0) ? Math.max(Math.max(Math.max(c0[3], c1[3]), c2[3]), c3[3]) : 0;
  }

  return color;
}

/**
 * see https://www.shadertoy.com/view/XsSXDy
 */
function getPixelCubic(image: TextureData, imageDownscaleResolution: ImageDownscaleResolution, isRepeatBounds: boolean, uvX: number, uvY: number): number[] {
  const tuvX = uvX * imageDownscaleResolution[0] - 0.5;
  const tuvY = uvY * imageDownscaleResolution[1] - 0.5;
  const iuvX = Math.floor(tuvX);
  const iuvY = Math.floor(tuvY);
  const fuvX = frac(tuvX);
  const fuvY = frac(tuvY);

  return spline(
    spline(getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, -1, -1), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 0, -1), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 1, -1), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 2, -1), fuvX),
    spline(getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, -1,  0), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 0,  0), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 1,  0), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 2,  0), fuvX),
    spline(getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, -1,  1), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 0,  1), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 1,  1), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 2,  1), fuvX),
    spline(getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, -1,  2), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 0,  2), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 1,  2), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 2,  2), fuvX),
    fuvY
  );
}

/**
 * see https://gamedev.stackexchange.com/questions/101953/low-quality-bilinear-sampling-in-webgl-opengl-directx
 */
function getPixelLinear(image: TextureData, imageDownscaleResolution: ImageDownscaleResolution, isRepeatBounds: boolean, uvX: number, uvY: number): number[] {
  const tuvX = uvX * imageDownscaleResolution[0] - 0.5;
  const tuvY = uvY * imageDownscaleResolution[1] - 0.5;
  const iuvX = Math.floor(tuvX);
  const iuvY = Math.floor(tuvY);
  const fuvX = frac(tuvX);
  const fuvY = frac(tuvY);

  return mix(
    mix(getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 0, 0), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 1, 0), fuvX),
    mix(getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 0, 1), getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 1, 1), fuvX),
    fuvY
  );
}

function getPixelNearest(image: TextureData, imageDownscaleResolution: ImageDownscaleResolution, isRepeatBounds: boolean, uvX: number, uvY: number): number[] {
  const tuvX = uvX * imageDownscaleResolution[0] - 0.5;
  const tuvY = uvY * imageDownscaleResolution[1] - 0.5;
  const iuvX = Math.round(tuvX); // nearest
  const iuvY = Math.round(tuvY); // nearest
  
  return getPixel(image, imageDownscaleResolution, isRepeatBounds, iuvX, iuvY, 0, 0);
}

function getPixelFilter(image: TextureData, imageDownscaleResolution: ImageDownscaleResolution, imageInterpolation: ImageInterpolation, isRepeatBounds: boolean, uvX: number, uvY: number): number[] {
  if (imageInterpolation === ImageInterpolation.CUBIC) {
    return getPixelCubic(image, imageDownscaleResolution, isRepeatBounds, uvX, uvY);
  } else if (imageInterpolation === ImageInterpolation.LINEAR) {
    return getPixelLinear(image, imageDownscaleResolution, isRepeatBounds, uvX, uvY);
  } else {
    return getPixelNearest(image, imageDownscaleResolution, isRepeatBounds, uvX, uvY);
  }
}

export function getPixelInterpolate(image: TextureData, image2: TextureData | null, imageDownscaleResolution: ImageDownscaleResolution, imageInterpolation: ImageInterpolation, imageWeight: number, isRepeatBounds: boolean, uvX: number, uvY: number): number[] {
  // offset
  // test case: gfswave/significant_wave_height, Gibraltar (36, -5.5)
  const uvWithOffsetX = isRepeatBounds ?
    uvX + 0.5 / imageDownscaleResolution[0] :
    mixOne(0 + 0.5 / imageDownscaleResolution[0], 1 - 0.5 / imageDownscaleResolution[0], uvX);
  const uvWithOffsetY =
    mixOne(0 + 0.5 / imageDownscaleResolution[1], 1 - 0.5 / imageDownscaleResolution[1], uvY);

  if (image2 && imageWeight > 0) {
    const pixel = getPixelFilter(image, imageDownscaleResolution, imageInterpolation, isRepeatBounds, uvWithOffsetX, uvWithOffsetY);
    const pixel2 = getPixelFilter(image2, imageDownscaleResolution, imageInterpolation, isRepeatBounds, uvWithOffsetX, uvWithOffsetY);
    return mix(pixel, pixel2, imageWeight);
  } else {
    return getPixelFilter(image, imageDownscaleResolution, imageInterpolation, isRepeatBounds, uvWithOffsetX, uvWithOffsetY);
  }
}

export function getImageDownscaleResolution(width: number, height: number, imageSmoothing: number): ImageDownscaleResolution {
  const imageDownscaleResolutionFactor = 1 + Math.max(0, imageSmoothing);
  return [width / imageDownscaleResolutionFactor, height / imageDownscaleResolutionFactor];
}

export function getPixelSmoothInterpolate(image: TextureData, image2: TextureData | null, imageSmoothing: number, imageInterpolation: ImageInterpolation, imageWeight: number, isRepeatBounds: boolean, uvX: number, uvY: number): number[] {
  const {width, height} = image;

  // smooth by downscaling resolution
  const imageDownscaleResolution = getImageDownscaleResolution(width, height, imageSmoothing);

  return getPixelInterpolate(image, image2, imageDownscaleResolution, imageInterpolation, imageWeight, isRepeatBounds, uvX, uvY);
}