import {GlobeView} from '@deck.gl/core';
import {ContourLayer} from '../../../src/deck/layers/contour-layer/contour-layer.js';
import type {ContourLayerProps} from '../../../src/deck/layers/contour-layer/contour-layer.js';
import {ANTIMERIDIAN_VIEW_STATE, GLOBAL_BOUNDS, SCALAR_UINT8X4_PROPS, SCALAR_FLOAT16X1_PROPS, SCALAR_PALETTE, SCALAR_FLOAT32X1_PROPS, VECTOR_UINT8X4_PROPS, VECTOR_FLOAT16X2_PROPS, VECTOR_PALETTE, VECTOR_FLOAT32X2_PROPS, VIEW_STATE} from '../data.js';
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
    name: 'contour-vector.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer({...VECTOR_UINT8X4_PROPS, palette: VECTOR_PALETTE, interval: 2, majorInterval: 6})],
  },
  {
    name: 'contour-vector.float16x2',
    viewState: VIEW_STATE,
    layers: [createLayer({...VECTOR_FLOAT16X2_PROPS, palette: VECTOR_PALETTE, interval: 2, majorInterval: 6})],
  },
  {
    name: 'contour-vector.float32x2',
    viewState: VIEW_STATE,
    layers: [createLayer({...VECTOR_FLOAT32X2_PROPS, palette: VECTOR_PALETTE, interval: 2, majorInterval: 6})],
  },
  {
    name: 'contour-scalar.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer(SCALAR_UINT8X4_PROPS)],
  },
  {
    name: 'contour-scalar.float16x1',
    viewState: VIEW_STATE,
    layers: [createLayer(SCALAR_FLOAT16X1_PROPS)],
  },
  {
    name: 'contour-scalar.float32x1',
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'contour-color',
    viewState: VIEW_STATE,
    layers: [createLayer({palette: null, color: [255, 120, 40]})],
  },
  {
    name: 'contour-antimeridian',
    viewState: ANTIMERIDIAN_VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'contour-globe',
    views: new GlobeView(),
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
];

runRenderTestSuite(testCases, 'webgl');
