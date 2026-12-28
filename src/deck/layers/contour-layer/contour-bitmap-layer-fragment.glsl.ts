import pixel from '../../_utils/pixel.glsl.js';
import pixelValue from '../../_utils/pixel-value.glsl.js';

export default /* glsl */ `\
#version 300 es
#define SHADER_NAME contour-bitmap-layer-fragment-shader

#ifdef GL_ES
precision highp float;
#endif

${pixel}
${pixelValue}

// not a round number, because rounded data can have flat areas there
const float CONTOUR_OFFSET = 0.007;

in vec2 vTexCoord;
in vec2 vTexPos;
out vec4 fragColor;

void main(void) {
  vec2 uv = getUVWithCoordinateConversion(vTexCoord, vTexPos);
  
  // smooth by downscaling resolution
  vec2 imageDownscaleResolution = getImageDownscaleResolution(raster.imageResolution, raster.imageSmoothing);
  vec2 iuv, fuv;
  if (bool(imagePosition.enabled)) {
    getImagePositionFromFragCoord(gl_FragCoord.xy, iuv, fuv);
  } else {
    vec2 tuv = getImagePosition(imageDownscaleResolution, bool(bitmap2.isRepeatBounds), uv);
    iuv = floor(tuv);
    fuv = fract(tuv);
  }

  // interpolate relative to the nearest pixel, to not lose precision of small differences between large values, e.g. pressure
  vec4 nearestPixel = getPixelNearest(imageTexture, imageDownscaleResolution, bool(bitmap2.isRepeatBounds), vec4(0.), iuv, fuv);
  float nearestValue = getPixelMagnitudeValue(nearestPixel, raster.imageType, raster.imageUnscale);
  float referenceIndex = floor(nearestValue / contour.interval + 0.5); // contour nearest to the nearest pixel
  float referenceValue = referenceIndex * contour.interval;
  vec4 referencePixel = raster.imageType == 1. ?
    vec4(nearestPixel.xy, 0., 0.) :
    vec4(getPixelFromScalarValue(referenceValue, raster.imageUnscale), 0., 0., 0.);

  vec4 relativePixel = getPixelInterpolate(imageTexture, imageTexture2, imageDownscaleResolution, raster.imageInterpolation, raster.imageWeight, bool(bitmap2.isRepeatBounds), referencePixel, iuv, fuv);
  vec4 pixel = relativePixel + referencePixel;

  // derivatives are not defined next to nodata, contours would be drawn along its edge
  float hasValue = hasPixelValue(pixel, raster.imageUnscale) ? 1. : 0.;
  bool isNodataEdge = fwidth(hasValue) > 0.;
  if (hasValue == 0. || isNodataEdge) {
    // drop nodata
    discard;
  }

  float value = getPixelMagnitudeValue(pixel, raster.imageType, raster.imageUnscale);
  if (
    (!isNaN(raster.imageMinValue) && value < raster.imageMinValue) ||
    (!isNaN(raster.imageMaxValue) && value > raster.imageMaxValue)
  ) {
    // drop value out of bounds
    discard;
  }

  float majorIntervalRatio = contour.majorInterval > contour.interval ? floor(contour.majorInterval / contour.interval) : 1.; // majorInterval < interval: every contour is a major contour
  // value relative to referenceValue
  float relativeValue;
  if (raster.imageType == 1.) {
    // the same as value - referenceValue, but without subtracting two similar numbers: a - b = (a^2 - b^2) / (a + b)
    vec2 nearestVector = getPixelVectorValue(nearestPixel, raster.imageType, raster.imageUnscale);
    vec2 relativeVector = getPixelRelativeValue(relativePixel.xy, raster.imageUnscale);
    float squareDelta = (nearestValue - referenceValue) * (nearestValue + referenceValue) + dot(2. * nearestVector + relativeVector, relativeVector);
    relativeValue = referenceValue > 0. ? squareDelta / (value + referenceValue) : value;
  } else {
    relativeValue = getPixelRelativeValue(relativePixel.xy, raster.imageUnscale).x;
  }

  float contourValue = relativeValue / contour.interval; // relative to referenceIndex
  float contourIndex = referenceIndex + floor(contourValue + 0.5); // nearest contour, consistent on both sides of the contour
  float contourMajor = abs(contourIndex - majorIntervalRatio * floor(contourIndex / majorIntervalRatio + 0.5)) < 0.5 ? 1. : 0.5; // 1: major contour, 0.5: minor contour
  float contourWidth = contour.width * contourMajor; // minor contour: half width

  // https://stackoverflow.com/a/30909828/1823988
  // https://forum.unity.com/threads/antialiased-grid-lines-fwidth.1010668/
  // https://www.shadertoy.com/view/Mlfyz2
  // offset contour position by a small part of the interval, so that flat areas with the value exactly on the contour are not filled, the contour is drawn at their boundary instead
  float factor = abs(fract(contourValue + 0.5 + CONTOUR_OFFSET) - 0.5); // contour position, min 0: contour, max 0.5: between contours
  vec2 dContourValue = vec2(dFdx(contourValue) + dFdx(referenceIndex), dFdy(contourValue) + dFdy(referenceIndex)); // dFdx, dFdy provides better constant thickness than fwidth
  // ignore derivation from adjacent nodata, otherwise edges of nodata in float data are drawn as contours
  dContourValue.x = isNaN(dContourValue.x) ? 0. : dContourValue.x;
  dContourValue.y = isNaN(dContourValue.y) ? 0. : dContourValue.y;
  float dFactor = length(dContourValue); // contour derivation, consistent width in screen space
  float contourOpacity = 1. - clamp((factor / dFactor) + 0.5 - contourWidth, 0., 1.);
  if (dFactor == 0.) {
    // drop flat areas
    contourOpacity = 0.;
  }
  float contourOpacityMajor = contourOpacity * contourMajor; // minor contour: half opacity

  // contourOpacityMajor += factor; // debug
  vec4 targetColor = applyPalette(paletteTexture, palette.paletteBounds, palette.paletteColor, value);
  fragColor = vec4(targetColor.rgb, targetColor.a * contourOpacityMajor * layer.opacity);

  geometry.uv = uv;
  DECKGL_FILTER_COLOR(fragColor, geometry);
}
`;
