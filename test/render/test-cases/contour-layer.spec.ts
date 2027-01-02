import {GlobeView} from '@deck.gl/core';
import {ContourLayer} from '../../../src/deck/layers/contour-layer/contour-layer.js';
import type {ContourLayerProps} from '../../../src/deck/layers/contour-layer/contour-layer.js';
import {COMBINED_SCALAR_UINT8X4_PROPS, COMBINED_SCALAR_FLOAT32X3_PROPS, ANTIMERIDIAN_VIEW_STATE, GLOBAL_BOUNDS, LOCAL_BOUNDS, SCALAR_UINT8X4_PROPS, SCALAR_FLOAT16X1_PROPS, SCALAR_FLOAT32X1_PROPS, SCALAR_PALETTE, VECTOR_UINT8X4_PROPS, VECTOR_FLOAT16X2_PROPS, VECTOR_FLOAT32X2_PROPS, VECTOR_PALETTE, VIEW_STATE} from '../data.js';
import type {TestCase} from '../deck-test-utils.js';
import {runRenderTestSuite} from '../render-test-suite.js';

function createLayer(props: Partial<ContourLayerProps> = {}): ContourLayer {
  return new ContourLayer({
    id: 'contour',
    ...SCALAR_FLOAT32X1_PROPS,
    bounds: GLOBAL_BOUNDS,
    palette: SCALAR_PALETTE,
    interval: 4,
    majorInterval: 20,
    width: 2,
    ...props,
  });
}

const testCases: TestCase[] = [
  {
    name: 'contour-layer.vector.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer({...VECTOR_UINT8X4_PROPS, palette: VECTOR_PALETTE, interval: 2, majorInterval: 6})],
  },
  {
    name: 'contour-layer.vector.float16x2',
    viewState: VIEW_STATE,
    layers: [createLayer({...VECTOR_FLOAT16X2_PROPS, palette: VECTOR_PALETTE, interval: 2, majorInterval: 6})],
  },
  {
    name: 'contour-layer.vector.float32x2',
    viewState: VIEW_STATE,
    layers: [createLayer({...VECTOR_FLOAT32X2_PROPS, palette: VECTOR_PALETTE, interval: 2, majorInterval: 6})],
  },
  {
    name: 'contour-layer.scalar.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer(SCALAR_UINT8X4_PROPS)],
  },
  {
    name: 'contour-layer.scalar.float16x1',
    viewState: VIEW_STATE,
    layers: [createLayer(SCALAR_FLOAT16X1_PROPS)],
  },
  {
    name: 'contour-layer.scalar.float32x1',
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'contour-layer-color',
    viewState: VIEW_STATE,
    layers: [createLayer({palette: null, color: [255, 120, 40]})],
  },
  {
    name: 'contour-layer-antimeridian',
    viewState: ANTIMERIDIAN_VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'contour-layer-globe',
    views: new GlobeView(),
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'contour-layer-image-bands.scalar.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer(COMBINED_SCALAR_UINT8X4_PROPS)],
  },
  {
    // contour goes through the center
    name: 'contour-layer-high-zoom',
    viewState: {longitude: 4.130275, latitude: 20, zoom: 13},
    layers: [createLayer({bounds: LOCAL_BOUNDS, palette: null, color: [255, 120, 40], majorInterval: 0})],
  },
  {
    name: 'contour-layer-high-zoom-image-bands.scalar.float32x3',
    viewState: {longitude: 4.130275, latitude: 20, zoom: 13},
    layers: [createLayer({...COMBINED_SCALAR_FLOAT32X3_PROPS, bounds: LOCAL_BOUNDS, palette: null, color: [255, 120, 40], majorInterval: 0})],
  },
];

runRenderTestSuite(testCases, 'webgl');
