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

in vec2 vTexCoord;
in vec2 vTexPos;
out vec4 fragColor;

void main(void) {
  vec2 uv = getUVWithCoordinateConversion(vTexCoord, vTexPos);
  
  // interpolate float values relative to the contour nearest to the nearest pixel, 32-bit floats are not precise enough for large values in high zoom levels, e.g. pressure
  float referenceIndex = 0.;
  if (raster.imageType != 1. && raster.imageUnscale[0] >= raster.imageUnscale[1]) {
    vec4 nearestPixel = getPixelBands(getPixelInterpolate(imageTexture, imageTexture2, raster.imageDownscaleResolution, 0., 0., bool(bitmap2.isRepeatBounds), uv), raster.imageTextureBands);
    referenceIndex = floor(nearestPixel.x / contour.interval + 0.5);
    pixelReference = vec4(referenceIndex * contour.interval); // in all bands, before the bands are selected
  }

  vec4 pixel = getPixelBands(getPixelInterpolate(imageTexture, imageTexture2, raster.imageDownscaleResolution, raster.imageInterpolation, raster.imageWeight, bool(bitmap2.isRepeatBounds), uv), raster.imageTextureBands);
  if (!hasPixelValue(pixel, raster.imageUnscale)) {
    // drop nodata
    discard;
  }

  float relativeValue = getPixelMagnitudeValue(pixel, raster.imageType, raster.imageUnscale);
  float value = relativeValue + pixelReference.x;
  if (
    (!isNaN(raster.imageMinValue) && value < raster.imageMinValue) ||
    (!isNaN(raster.imageMaxValue) && value > raster.imageMaxValue)
  ) {
    // drop value out of bounds
    discard;
  }

  float majorIntervalRatio = contour.majorInterval > contour.interval ? floor(contour.majorInterval / contour.interval) : 1.; // majorInterval < interval: every contour is a major contour
  float contourValue = relativeValue / contour.interval; // relative to referenceIndex
  float contourIndex = referenceIndex + floor(contourValue + 0.5); // nearest contour, consistent on both sides of the contour
  float contourMajor = abs(contourIndex - majorIntervalRatio * floor(contourIndex / majorIntervalRatio + 0.5)) < 0.5 ? 1. : 0.5; // 1: major contour, 0.5: minor contour
  float contourWidth = contour.width * contourMajor; // minor contour: half width

  // https://stackoverflow.com/a/30909828/1823988
  // https://forum.unity.com/threads/antialiased-grid-lines-fwidth.1010668/
  // https://www.shadertoy.com/view/Mlfyz2
  // offset contour position by a small epsilon, so that flat areas with the value exactly on the contour are not filled, the contour is drawn at their boundary instead
  float factor = abs(fract(contourValue + 0.5 + 0.001) - 0.5); // contour position, min 0: contour, max 0.5: between contours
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
