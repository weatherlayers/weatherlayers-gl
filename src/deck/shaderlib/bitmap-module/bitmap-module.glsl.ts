export default /* glsl */ `\
layout(std140) uniform bitmap2Uniforms {
  vec4 bounds;
  float isRepeatBounds;
  float coordinateConversion;
  vec4 transparentColor;
} bitmap2;

// copied from https://github.com/visgl/deck.gl/blob/master/modules/layers/src/bitmap-layer/bitmap-layer-fragment.ts

/* projection utils */
// duplicate consts from project shader module, but can't be used because they are missing in vertex shaders
const float _TILE_SIZE = 512.0;
const float _PI = 3.1415926536;
const float _WORLD_SCALE = _TILE_SIZE / _PI / 2.0;

// from degrees to Web Mercator
vec2 lnglat_to_mercator(vec2 lnglat) {
  float x = lnglat.x;
  float y = clamp(lnglat.y, -89.9, 89.9);
  return vec2(
    radians(x) + _PI,
    _PI + log(tan(_PI * 0.25 + radians(y) * 0.5))
  ) * _WORLD_SCALE;
}

// from Web Mercator to degrees
vec2 mercator_to_lnglat(vec2 xy) {
  xy /= _WORLD_SCALE;
  return degrees(vec2(
    xy.x - _PI,
    atan(exp(xy.y - _PI)) * 2.0 - _PI * 0.5
  ));
}
/* End projection utils */

// blend with background color
vec4 apply_opacity(vec3 color, float alpha) {
  alpha = min(alpha, 1.0); // raster border and grid multiply alpha by 2
  if (bitmap2.transparentColor.a == 0.0) {
    return vec4(color, alpha);
  }
  float blendedAlpha = alpha + bitmap2.transparentColor.a * (1.0 - alpha);
  float highLightRatio = alpha / blendedAlpha;
  vec3 blendedRGB = mix(bitmap2.transparentColor.rgb, color, highLightRatio);
  return vec4(blendedRGB, blendedAlpha);
}

vec2 getUV(vec2 pos) {
  return vec2(
    (pos.x - bitmap2.bounds[0]) / (bitmap2.bounds[2] - bitmap2.bounds[0]),
    (pos.y - bitmap2.bounds[3]) / (bitmap2.bounds[1] - bitmap2.bounds[3])
  );
}

vec2 getUVWithCoordinateConversion(vec2 texCoord, vec2 texPos) {
  vec2 uv = texCoord;
  if (bitmap2.coordinateConversion < -0.5) {
    vec2 lnglat = mercator_to_lnglat(texPos);
    uv = getUV(lnglat);
  } else if (bitmap2.coordinateConversion > 0.5) {
    vec2 commonPos = lnglat_to_mercator(texPos);
    uv = getUV(commonPos);
  }
  return uv;
}
`;
