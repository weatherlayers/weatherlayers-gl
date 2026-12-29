import {ImageType} from '../../../src/deck/_utils/image-type.js';
import {GridLayer, GridStyle} from '../../../src/deck/layers/grid-layer/grid-layer.js';
import type {GridLayerProps} from '../../../src/deck/layers/grid-layer/grid-layer.js';
import {createVectorImage, GLOBAL_BOUNDS, LOCAL_BOUNDS, PALETTE} from '../data.js';
import {defaultOnAfterRender} from '../deck-test-utils.js';
import type {OnAfterRender, TestCase} from '../deck-test-utils.js';
import {runRenderTestSuite} from '../render-test-suite.js';

const image = createVectorImage();

function createLayer(bounds: GridLayerProps['bounds']): GridLayer {
  return new GridLayer({
    id: 'grid',
    image,
    imageType: ImageType.VECTOR,
    bounds,
    palette: PALETTE,
    style: GridStyle.ARROW,
    iconBounds: [0, 22],
    iconSize: [10, 40],
  });
}

// updates the layer after it is rendered, and waits until it is rendered again
function updateLayer(layer: GridLayer): OnAfterRender {
  let updated = false;

  return ({deck, layers, done}) => {
    defaultOnAfterRender({deck, layers, done: () => {
      if (updated) {
        done();
      } else {
        updated = true;
        deck.setProps({layers: [layer]});
      }
    }});
  };
}

const testCases: TestCase[] = [
  {
    name: 'grid-bounds-update',
    viewState: {longitude: 20, latitude: 20, zoom: 1},
    layers: [createLayer(GLOBAL_BOUNDS)],
    onAfterRender: updateLayer(createLayer(LOCAL_BOUNDS)),
  },
];

runRenderTestSuite(testCases, 'webgl');
