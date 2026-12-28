import {ImageType} from '../../../src/deck/_utils/image-type.js';
import {GridLayer, GridStyle} from '../../../src/deck/layers/grid-layer/grid-layer.js';
import type {GridLayerProps} from '../../../src/deck/layers/grid-layer/grid-layer.js';
import {createVectorImage, GLOBAL_BOUNDS, PALETTE} from '../data.js';
import {waitForLayer} from '../deck-test-utils.js';
import type {TestCase} from '../deck-test-utils.js';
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

// icon styles only, text rendering depends on platform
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
].map(testCase => ({onAfterRender: waitForLayer('grid-composite-icon'), ...testCase}));

runRenderTestSuite(testCases, 'webgl', 'webgpu');
