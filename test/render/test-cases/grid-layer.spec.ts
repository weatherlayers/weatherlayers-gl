import {ImageType} from '../../../src/deck/_utils/image-type.js';
import {GridLayer, GridStyle} from '../../../src/deck/layers/grid-layer/grid-layer.js';
import type {GridLayerProps} from '../../../src/deck/layers/grid-layer/grid-layer.js';
import {createVectorImage, GLOBAL_BOUNDS, LOCAL_BOUNDS, PALETTE} from '../data.js';
import {defaultOnAfterRender} from '../deck-test-utils.js';
import type {OnAfterRender, TestCase} from '../deck-test-utils.js';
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

// updates the layer after it is rendered, and waits until it is rendered again
function updateLayer(props: Partial<GridLayerProps>): OnAfterRender {
  let updated = false;

  return ({deck, layers, done}) => {
    defaultOnAfterRender({deck, layers, done: () => {
      if (updated) {
        done();
      } else {
        updated = true;
        deck.setProps({layers: [createLayer(props)]});
      }
    }});
  };
}

const image = createVectorImage();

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
  {
    name: 'grid-bounds-update',
    viewState: {longitude: 20, latitude: 20, zoom: 1},
    layers: [createLayer({image, style: GridStyle.ARROW})],
    onAfterRender: updateLayer({image, style: GridStyle.ARROW, bounds: LOCAL_BOUNDS}),
  },
];

runRenderTestSuite(testCases, 'webgl');
