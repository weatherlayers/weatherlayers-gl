export default /* glsl */ `\
uniform sampler2D imageTexture;
uniform sampler2D imageTexture2;

layout(std140) uniform rasterUniforms {
  vec2 imageResolution;
  vec2 imageDownscaleResolution;
  float imageInterpolation;
  float imageWeight;
  float imageType;
  vec2 imageTextureBands;
  vec2 imageUnscale;
  float imageMinValue;
  float imageMaxValue;
  float borderEnabled;
  float borderWidth;
  vec4 borderColor;
  float gridEnabled;
  float gridSize;
  vec4 gridColor;
} raster;
`;
