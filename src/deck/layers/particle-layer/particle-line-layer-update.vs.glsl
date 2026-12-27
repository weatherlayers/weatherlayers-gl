#version 300 es
#define SHADER_NAME particle-line-layer-update-vertex-shader

#ifdef GL_ES
precision highp float;
#endif

@include "../../_utils/pixel.glsl"
@include "../../_utils/pixel-value.glsl"

in vec2 sourcePosition;
in vec2 sourcePosition64Low;
in vec4 sourceColor;
out vec2 targetPosition;
out vec2 targetPosition64Low;
flat out uint targetColor; // unorm8x4

const uint HIDE_COLOR = 0u;

// Float32 is not precise enough for small particle movements in high zoom levels, positions are split to high and low part
// - high part is a multiple of POSITION_STEP, so that adding and wrapping multiples of POSITION_STEP up to 512 is exact in Float32
// - low part is in [0, POSITION_STEP)
const float POSITION_STEP = 1. / 32768.; // degrees, ~3 m

// marks a dropped particle, stored in place of the low part, which is otherwise never negative
// - not a separate field, because it's needed for each trail point, to discard lines from and to dropped particles
// - not detected by color, because it doesn't work on some Android devices
// - small, to not enlarge the discarded lines
const vec2 DROP_MARKER = vec2(-POSITION_STEP);

bool isDropped(vec2 positionLow) {
  return positionLow.x < 0.; // see DROP_MARKER
}

const float _EARTH_RADIUS = 6370972.0; // meters

// see https://github.com/chrisveness/geodesy/blob/master/latlon-spherical.js#L360
vec2 destinationPoint(vec2 from, float dist, float bearing) {
  float d = dist / _EARTH_RADIUS;
  float r = radians(bearing);

  float y1 = radians(from.y);
  float x1 = radians(from.x);

  float siny2 = sin(y1) * cos(d) + cos(y1) * sin(d) * cos(r);
  float y2 = asin(siny2);
  float y = sin(r) * sin(d) * cos(y1);
  float x = cos(d) - sin(y1) * siny2;
  float x2 = x1 + atan2(y, x);

  float lat = degrees(y2);
  float lon = degrees(x2);

  return vec2(lon, lat);
}

// longitude wrapping allows rendering in a repeated MapView
float wrapLongitude(float lng) {
  float wrappedLng = mod(lng + 180., 360.) - 180.;
  return wrappedLng;
}

float wrapLongitude(float lng, float minLng) {
  float wrappedLng = wrapLongitude(lng);
  if (wrappedLng < minLng) {
    wrappedLng += 360.;
  }
  return wrappedLng;
}

float randFloat(vec2 seed) {
  return fract(sin(dot(seed.xy, vec2(12.9898, 78.233))) * 43758.5453);
}

vec2 randPoint(vec2 seed) {
  return vec2(randFloat(seed + 1.3), randFloat(seed + 2.1));
}

vec2 randPointToPosition(vec2 point) {
  if (particle.viewportGlobe == 1.) {
    point.x += 0.0001; // prevent generating point in the center
    point.x = sqrt(point.x); // uniform random distance, see https://twitter.com/keenanisalive/status/1529490555893428226
    float dist = point.x * particle.viewportGlobeRadius;
    float bearing = point.y * 360.;
    return destinationPoint(particle.viewportGlobeCenter, dist, bearing);
  } else {
    point.y = smoothstep(0., 1., point.y); // uniform random latitude
    vec2 viewportBoundsMin = particle.viewportBounds.xy;
    vec2 viewportBoundsMax = particle.viewportBounds.zw;
    return mix(viewportBoundsMin, viewportBoundsMax, point);
  }
}

vec2 getPositionOffsetBySpeed(vec2 position, vec2 speed) {
  // float dist = sqrt(speed.x * speed.x + speed.y + speed.y) * 10000.;
  // float bearing = degrees(-atan2(speed.y, speed.x));
  // targetPosition.xy = destinationPoint(position.xy, dist, bearing);
  float distortion = cos(radians(position.y));

  vec2 offset;
  if (particle.viewportGlobe == 1.) {
    offset = vec2(speed.x / distortion, speed.y); // faster longitude
  } else {
    offset = vec2(speed.x, speed.y * distortion); // slower latitude
  }

  return offset;
}

bool isPositionInBounds(vec2 position, vec4 bounds) {
  vec2 boundsMin = bounds.xy;
  vec2 boundsMax = bounds.zw;
  float lng = wrapLongitude(position.x, boundsMin.x);
  float lat = position.y;
  return (
    boundsMin.x <= lng && lng <= boundsMax.x &&
    boundsMin.y <= lat && lat <= boundsMax.y
  );
}

vec2 floorPosition(vec2 position) {
  return floor(position / POSITION_STEP) * POSITION_STEP;
}

// position is a multiple of POSITION_STEP, positionLow can be outside of [0, POSITION_STEP)
void setTargetPosition(vec2 position, vec2 positionLow) {
  vec2 positionCarry = floorPosition(positionLow);
  targetPosition = position + positionCarry;
  targetPosition.x = wrapLongitude(targetPosition.x);
  targetPosition64Low = positionLow - positionCarry;
}

// transform feedback can't write unorm8x4, pack it to uint
uint packColor(vec4 color) {
  uvec4 bytes = uvec4(floor(clamp(color, 0., 1.) * 255. + 0.5));
  return bytes.r | (bytes.g << 8u) | (bytes.b << 16u) | (bytes.a << 24u);
}

void main() {
  float particleIndex = float(gl_VertexID % int(particle.numParticles));
  int particleAge = gl_VertexID / int(particle.numParticles);

  // update particles age0
  // older particles age1-age(N-1) are copied with buffer.copyData
  if (particleAge > 0) {
    return;
  }

  if (isDropped(sourcePosition64Low)) {
    // generate random position to prevent converging particles
    vec2 particleSeed = vec2(particleIndex * particle.seed / particle.numParticles);
    vec2 position = randPointToPosition(randPoint(particleSeed));
    setTargetPosition(floorPosition(position), randPoint(particleSeed + 3.7) * POSITION_STEP);
    targetColor = HIDE_COLOR;
    return;
  }

  if (particle.viewportZoomChangeFactor > 1. && mod(particleIndex, particle.viewportZoomChangeFactor) >= 1.) {
    // drop when zooming out
    setTargetPosition(sourcePosition, sourcePosition64Low);
    targetPosition64Low = DROP_MARKER;
    targetColor = HIDE_COLOR;
    return;
  }

  if (abs(mod(particleIndex, particle.maxAge + 2.) - mod(particle.time, particle.maxAge + 2.)) < 1.) {
    // drop by maxAge, +2 because only non-randomized pairs are rendered
    setTargetPosition(sourcePosition, sourcePosition64Low);
    targetPosition64Low = DROP_MARKER;
    targetColor = HIDE_COLOR;
    return;
  }

  if (!isPositionInBounds(sourcePosition, bitmap2.bounds)) {
    // drop out of bounds
    setTargetPosition(sourcePosition, sourcePosition64Low);
    targetColor = HIDE_COLOR;
    return;
  }

  vec2 uv = getUV(sourcePosition + sourcePosition64Low); // imageTexture is in COORDINATE_SYSTEM.LNGLAT, no coordinate conversion needed
  vec4 pixel = getPixelSmoothInterpolate(imageTexture, imageTexture2, raster.imageResolution, raster.imageSmoothing, raster.imageInterpolation, raster.imageWeight, bitmap2.isRepeatBounds, uv);
  if (!hasPixelValue(pixel, raster.imageUnscale)) {
    // drop nodata
    setTargetPosition(sourcePosition, sourcePosition64Low);
    targetColor = HIDE_COLOR;
    return;
  }

  float value = getPixelMagnitudeValue(pixel, raster.imageType, raster.imageUnscale);
  if (
    (!isNaN(raster.imageMinValue) && value < raster.imageMinValue) ||
    (!isNaN(raster.imageMaxValue) && value > raster.imageMaxValue)
  ) {
    // drop value out of bounds
    setTargetPosition(sourcePosition, sourcePosition64Low);
    targetColor = HIDE_COLOR;
    return;
  }

  // update position
  vec2 speed = getPixelVectorValue(pixel, raster.imageType, raster.imageUnscale) * particle.speedFactor;
  setTargetPosition(sourcePosition, sourcePosition64Low + getPositionOffsetBySpeed(sourcePosition, speed));

  // update color
  targetColor = packColor(sourceColor); // dummy use so that sourceColor attribute is detected by shader layout introspection in WEBGLRenderPipeline
  targetColor = packColor(applyPalette(paletteTexture, palette.paletteBounds, palette.paletteColor, value));
}