import type {Viewport, WebMercatorViewport, GlobeViewport, LayerExtension} from '@deck.gl/core';
import {ClipExtension} from '@deck.gl/extensions';
import {distance} from './geodesy.js';
import {MERCATOR_BOUNDS, wrapBounds, clipBounds, isPositionInBounds} from './bounds.js';

// value of PROJECTION_MODE.GLOBE, not exported from deck.gl
const PROJECTION_MODE_GLOBE = 2 satisfies GlobeViewport['projectionMode'];

// default subdivision step of images in globe, in degrees, equivalent to `resolution: 72` in GlobeView (360 / 5)
const GLOBE_SUBDIVISION_STEP = 5;

export function isViewportGlobe(viewport: Viewport): viewport is GlobeViewport {
  return viewport.projectionMode === PROJECTION_MODE_GLOBE;
}

export function isViewportMercator(viewport: Viewport): viewport is WebMercatorViewport {
  return !isViewportGlobe(viewport);
}

// use layerFilter instead, see https://github.com/visgl/deck.gl/issues/9409#issuecomment-2666820517
export function isViewportInZoomBounds(viewport: Viewport, minZoom: number | null, maxZoom: number | null): boolean {
  if (minZoom != null && viewport.zoom < minZoom) {
    return false;
  }
  if (maxZoom != null && viewport.zoom > maxZoom) {
    return false;
  }
  return true;
}

// GlobeView is not subdivided by default since deck.gl 10, but images need it to follow the globe curvature
export function getViewportSubdivisionStep(viewport: Viewport, step: number): number {
  return step || (isViewportGlobe(viewport) ? GLOBE_SUBDIVISION_STEP : 0);
}

export function getViewportGlobeCenter(viewport: GlobeViewport): [number, number] {
  return [viewport.longitude, viewport.latitude];
}

export function getViewportGlobeRadius(viewport: GlobeViewport): number {
  const viewportGlobeCenter = getViewportGlobeCenter(viewport);
  const viewportGlobeRadius = Math.max(
    distance(viewportGlobeCenter, viewport.unproject([viewport.width / 2, 0])),
    distance(viewportGlobeCenter, viewport.unproject([0, viewport.height / 2])),
    ...(viewport.width > viewport.height ? [
      distance(viewportGlobeCenter, viewport.unproject([viewport.width / 2 - viewport.height / 4 * 1, viewport.height / 2])),
      distance(viewportGlobeCenter, viewport.unproject([viewport.width / 2 - viewport.height / 2 * 1, viewport.height / 2])),
      distance(viewportGlobeCenter, viewport.unproject([viewport.width / 2 - viewport.height / 4 * 3, viewport.height / 2])),
      distance(viewportGlobeCenter, viewport.unproject([viewport.width / 2 - viewport.height, viewport.height / 2])),
    ] : [
      distance(viewportGlobeCenter, viewport.unproject([viewport.width / 2, viewport.height / 2 - viewport.width / 4 * 1])),
      distance(viewportGlobeCenter, viewport.unproject([viewport.width / 2, viewport.height / 2 - viewport.width / 2 * 1])),
      distance(viewportGlobeCenter, viewport.unproject([viewport.width / 2, viewport.height / 2 - viewport.width / 4 * 3])),
      distance(viewportGlobeCenter, viewport.unproject([viewport.width / 2, viewport.height / 2 - viewport.width])),
    ])
  );
  return viewportGlobeRadius;
}

export function getViewportBounds(viewport: WebMercatorViewport): [number, number, number, number] {
  return wrapBounds(viewport.getBounds());
}

// viewport.zoom varies by latitude, using Math.log2(viewport.scale) instead because it is multiplied by scaleAdjust
// TODO: report deck.gl bug
export function getViewportZoom(viewport: Viewport): number {
  return isViewportGlobe(viewport) ? Math.log2(viewport.scale) : viewport.zoom;
}

// remove or use?
export function getViewportClipExtensions(viewport: Viewport): LayerExtension[] {
  return !isViewportGlobe(viewport) ? [new ClipExtension()] : [];
}

export function getViewportClipBounds(viewport: WebMercatorViewport, bounds: [number, number, number, number]): [number, number, number, number];
export function getViewportClipBounds(viewport: Viewport, bounds: [number, number, number, number]): [number, number, number, number] | null {
  return isViewportMercator(viewport) ? clipBounds(bounds) : null;
}

export function getViewportPositions(viewport: Viewport, positions: GeoJSON.Position[]): GeoJSON.Position[] {
  return !isViewportGlobe(viewport) ? positions.filter(position => isPositionInBounds(position, MERCATOR_BOUNDS)) : positions;
}