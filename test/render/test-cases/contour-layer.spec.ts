import {GlobeView} from '@deck.gl/core';
import {ContourLayer} from '../../../src/deck/layers/contour-layer/contour-layer.js';
import type {ContourLayerProps} from '../../../src/deck/layers/contour-layer/contour-layer.js';
import {ANTIMERIDIAN_VIEW_STATE, GLOBAL_BOUNDS, SCALAR_BYTE_PROPS, SCALAR_FLOAT16_PROPS, SCALAR_FLOAT32_PROPS, SCALAR_PALETTE, VECTOR_BYTE_PROPS, VECTOR_FLOAT16_PROPS, VECTOR_FLOAT32_PROPS, VECTOR_PALETTE, VIEW_STATE} from '../data.js';
import type {TestCase} from '../deck-test-utils.js';
import {runRenderTestSuite} from '../render-test-suite.js';

function createLayer(props: Partial<ContourLayerProps> = {}): ContourLayer {
  return new ContourLayer({
    id: 'contour',
    ...SCALAR_FLOAT32_PROPS,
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
    name: 'contour-vector.float32',
    viewState: VIEW_STATE,
    layers: [createLayer({...VECTOR_FLOAT32_PROPS, palette: VECTOR_PALETTE, interval: 2, majorInterval: 6})],
  },
  {
    name: 'contour-vector.float16',
    viewState: VIEW_STATE,
    layers: [createLayer({...VECTOR_FLOAT16_PROPS, palette: VECTOR_PALETTE, interval: 2, majorInterval: 6})],
  },
  {
    name: 'contour-vector.byte',
    viewState: VIEW_STATE,
    layers: [createLayer({...VECTOR_BYTE_PROPS, palette: VECTOR_PALETTE, interval: 2, majorInterval: 6})],
  },
  {
    name: 'contour-scalar.float32',
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'contour-scalar.float16',
    viewState: VIEW_STATE,
    layers: [createLayer(SCALAR_FLOAT16_PROPS)],
  },
  {
    name: 'contour-scalar.byte',
    viewState: VIEW_STATE,
    layers: [createLayer(SCALAR_BYTE_PROPS)],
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
