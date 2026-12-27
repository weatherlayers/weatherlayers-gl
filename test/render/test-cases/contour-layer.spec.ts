import {GlobeView} from '@deck.gl/core';
import {ImageType} from '../../../src/deck/_utils/image-type.js';
import {ContourLayer} from '../../../src/deck/layers/contour-layer/contour-layer.js';
import type {ContourLayerProps} from '../../../src/deck/layers/contour-layer/contour-layer.js';
import {createVectorImage, GLOBAL_BOUNDS, PALETTE} from '../data.js';
import type {TestCase} from '../deck-test-utils.js';
import {runRenderTestSuite} from '../render-test-suite.js';

const VIEW_STATE = {longitude: -20, latitude: 20, zoom: 2};

function createLayer(props: Partial<ContourLayerProps> = {}): ContourLayer {
  return new ContourLayer({
    id: 'contour',
    image: createVectorImage(),
    imageType: ImageType.VECTOR,
    bounds: GLOBAL_BOUNDS,
    palette: PALETTE,
    interval: 2,
    majorInterval: 6,
    width: 2,
    ...props,
  });
}

const testCases: TestCase[] = [
  {
    name: 'contour-palette',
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
    viewState: {longitude: 180, latitude: 20, zoom: 2},
    layers: [createLayer()],
  },
  {
    name: 'contour-globe',
    views: new GlobeView(),
    viewState: {longitude: -20, latitude: 20, zoom: 2},
    layers: [createLayer()],
  },
];

runRenderTestSuite(testCases, 'webgl');
