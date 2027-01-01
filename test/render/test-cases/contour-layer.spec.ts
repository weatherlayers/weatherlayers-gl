import {GlobeView} from '@deck.gl/core';
import {ImageType} from '../../../src/deck/_utils/image-type.js';
import {ContourLayer} from '../../../src/deck/layers/contour-layer/contour-layer.js';
import type {ContourLayerProps} from '../../../src/deck/layers/contour-layer/contour-layer.js';
import {createByteImage, createPressureImage, createWindImage, ANTIMERIDIAN_VIEW_STATE, GLOBAL_BOUNDS, PRESSURE_IMAGE_UNSCALE, PRESSURE_PALETTE, VIEW_STATE, WIND_PALETTE} from '../data.js';
import type {TestCase} from '../deck-test-utils.js';
import {runRenderTestSuite} from '../render-test-suite.js';

function createLayer(props: Partial<ContourLayerProps> = {}): ContourLayer {
  return new ContourLayer({
    id: 'contour',
    image: createPressureImage(),
    bounds: GLOBAL_BOUNDS,
    palette: PRESSURE_PALETTE,
    interval: 4,
    majorInterval: 20,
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
    name: 'contour-byte-data',
    viewState: VIEW_STATE,
    layers: [createLayer({image: createByteImage(createPressureImage(), PRESSURE_IMAGE_UNSCALE), imageUnscale: PRESSURE_IMAGE_UNSCALE})],
  },
  {
    name: 'contour-color',
    viewState: VIEW_STATE,
    layers: [createLayer({palette: null, color: [255, 120, 40]})],
  },
  {
    // contours of wind speed
    name: 'contour-vector',
    viewState: VIEW_STATE,
    layers: [createLayer({image: createWindImage(), imageType: ImageType.VECTOR, palette: WIND_PALETTE, interval: 2, majorInterval: 6})],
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
