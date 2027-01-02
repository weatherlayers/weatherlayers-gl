import {beforeAll} from 'vitest';
import {GlobeView} from '@deck.gl/core';
import {HighLowLayer} from '../../../src/deck/layers/high-low-layer/high-low-layer.js';
import type {HighLowLayerProps} from '../../../src/deck/layers/high-low-layer/high-low-layer.js';
import {COMBINED_SCALAR_UINT8X4_PROPS, createUint8x4Image, createFloat16Image, createScalarImage, GLOBAL_BOUNDS, SCALAR_IMAGE_UNSCALE, SCALAR_PALETTE} from '../data.js';
import {waitForLayer} from '../deck-test-utils.js';
import type {TestCase} from '../deck-test-utils.js';
import {loadTestFont, TEST_FONT_FAMILY} from '../font.js';
import {runRenderTestSuite} from '../render-test-suite.js';

const VIEW_STATE = {longitude: 0, latitude: 5, zoom: 0.8};

function createLayer(props: Partial<HighLowLayerProps> = {}): HighLowLayer {
  return new HighLowLayer({
    id: 'high-low',
    image: createScalarImage({nodata: false}),
    bounds: GLOBAL_BOUNDS,
    radius: 1000,
    textFontFamily: TEST_FONT_FAMILY,
    textSize: 14,
    ...props,
  });
}

// points are computed in a worker, text layers are created after that
const onAfterRender = () => waitForLayer('high-low-composite-value-characters');

const testCases: TestCase[] = [
  {
    name: 'high-low-layer.scalar.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer({image: createUint8x4Image(createScalarImage({nodata: false}), SCALAR_IMAGE_UNSCALE), imageUnscale: SCALAR_IMAGE_UNSCALE})],
    onAfterRender: onAfterRender(),
  },
  {
    name: 'high-low-layer.scalar.float16x1',
    viewState: VIEW_STATE,
    layers: [createLayer({image: createFloat16Image(createScalarImage({nodata: false}))})],
    onAfterRender: onAfterRender(),
  },
  {
    name: 'high-low-layer.scalar.float32x1',
    viewState: VIEW_STATE,
    layers: [createLayer()],
    onAfterRender: onAfterRender(),
  },
  {
    name: 'high-low-layer-palette',
    viewState: VIEW_STATE,
    layers: [createLayer({palette: SCALAR_PALETTE})],
    onAfterRender: onAfterRender(),
  },
  {
    name: 'high-low-layer-unit-format-style',
    viewState: VIEW_STATE,
    layers: [createLayer({
      unitFormat: {unit: 'inHg', scale: 0.02953, decimals: 2},
      textSize: 12,
      textColor: [255, 220, 0],
      textOutlineWidth: 3,
      textOutlineColor: [120, 0, 120],
    })],
    onAfterRender: onAfterRender(),
  },
  {
    name: 'high-low-layer-globe',
    views: new GlobeView(),
    viewState: {longitude: 0, latitude: 10, zoom: 1.4},
    layers: [createLayer({textSize: 20})],
    onAfterRender: onAfterRender(),
  },
  {
    // Weaker highs and lows are hidden by stronger ones. The text size is chosen so that each label
    // is either fully visible or hidden, labels at the edge of a collision are almost transparent.
    name: 'high-low-layer-collision',
    viewState: VIEW_STATE,
    layers: [createLayer({textSize: 30})],
    onAfterRender: onAfterRender(),
  },
  {
    name: 'high-low-layer-image-bands.scalar.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer(COMBINED_SCALAR_UINT8X4_PROPS)],
    onAfterRender: onAfterRender(),
  },
];

beforeAll(loadTestFont);

runRenderTestSuite(testCases, 'webgl');
