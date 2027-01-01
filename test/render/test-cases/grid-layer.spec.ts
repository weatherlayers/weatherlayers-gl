import {beforeAll} from 'vitest';
import {ImageType} from '../../../src/deck/_utils/image-type.js';
import {GridLayer, GridStyle} from '../../../src/deck/layers/grid-layer/grid-layer.js';
import type {GridLayerProps} from '../../../src/deck/layers/grid-layer/grid-layer.js';
import {createVectorImage, GLOBAL_BOUNDS, PALETTE} from '../data.js';
import {waitForLayer} from '../deck-test-utils.js';
import type {TestCase} from '../deck-test-utils.js';
import {loadTestFont, TEST_FONT_FAMILY} from '../font.js';
import {runRenderTestSuite} from '../render-test-suite.js';

function createLayer(props: Partial<GridLayerProps> = {}): GridLayer {
  return new GridLayer({
    id: 'grid',
    image: createVectorImage(),
    imageType: ImageType.VECTOR,
    bounds: GLOBAL_BOUNDS,
    palette: PALETTE,
    iconBounds: [0, 22],
    iconSize: [10, 40],
    ...props,
  });
}

const testCases: TestCase[] = [
  {
    name: 'grid-arrow',
    viewState: {longitude: -20, latitude: 20, zoom: 2},
    layers: [createLayer({style: GridStyle.ARROW})],
  },
  {
    name: 'grid-wind-barb-antimeridian',
    viewState: {longitude: 180, latitude: 20, zoom: 2},
    layers: [createLayer({style: GridStyle.WIND_BARB})],
  },
  {
    name: 'grid-value',
    viewState: {longitude: -20, latitude: 20, zoom: 2},
    layers: [createLayer({style: GridStyle.VALUE, palette: null, textFontFamily: TEST_FONT_FAMILY, textSize: 16})],
    onAfterRender: waitForLayer('grid-composite-text-characters'),
  },
].map(testCase => ({onAfterRender: waitForLayer('grid-composite-icon'), ...testCase}));

beforeAll(loadTestFont);

runRenderTestSuite(testCases, 'webgl');
