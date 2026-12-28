export default /* glsl */ `\
layout(std140) uniform imagePositionUniforms {
  mat4 fragCoordToMercator;
  vec2 centerInteger;
  vec2 centerFraction;
  vec2 radiansToImage;
  float centerMercatorY;
  float enabled;
} imagePosition;

// difference of latitudes of two Web Mercator positions, in radians
// the same as 2 * (atan(exp(y + dy)) - atan(exp(y))), but without subtracting two similar numbers
float getLatitudeDelta(float y, float dy) {
  float x = dy * 0.5;
  // sinh is not precise for small numbers, use Taylor series
  float sinhX = abs(x) < 0.25 ? x * (1. + x * x / 6. * (1. + x * x / 20.)) : sinh(x);
  float t = sinhX / cosh(y + x);
  // atan is not precise for small numbers, use Taylor series
  return 2. * (abs(t) < 0.05 ? t * (1. - t * t * (1. / 3. - t * t / 5.)) : atan(t));
}

// position in the downscaled image, the same as getImagePosition, but relative to the viewport center
// absolute positions in 32-bit floats are not precise enough in high zoom levels
void getImagePositionFromFragCoord(vec2 fragCoord, out vec2 iuv, out vec2 fuv) {
  vec4 mercator = imagePosition.fragCoordToMercator * vec4(fragCoord, 0., 1.);
  vec2 mercatorDelta = mercator.xy / mercator.w;
  vec2 radiansDelta = vec2(mercatorDelta.x, getLatitudeDelta(imagePosition.centerMercatorY, mercatorDelta.y));

  // keep integer and fraction separate
  vec2 tuv = imagePosition.centerFraction + radiansDelta * imagePosition.radiansToImage;
  iuv = imagePosition.centerInteger + floor(tuv);
  fuv = fract(tuv);
}
`;
