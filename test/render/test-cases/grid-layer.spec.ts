import {beforeAll} from 'vitest';
import {ImageType} from '../../../src/deck/_utils/image-type.js';
import {GridLayer, GridStyle} from '../../../src/deck/layers/grid-layer/grid-layer.js';
import type {GridLayerProps} from '../../../src/deck/layers/grid-layer/grid-layer.js';
import {createByteImage, createPressureImage, createWindImage, ANTIMERIDIAN_VIEW_STATE, GLOBAL_BOUNDS, LOCAL_BOUNDS, PRESSURE_IMAGE_UNSCALE, VIEW_STATE, WIND_IMAGE_UNSCALE, WIND_PALETTE} from '../data.js';
import {defaultOnAfterRender, waitForLayer} from '../deck-test-utils.js';
import type {OnAfterRender, TestCase} from '../deck-test-utils.js';
import {loadTestFont, TEST_FONT_FAMILY} from '../font.js';
import {runRenderTestSuite} from '../render-test-suite.js';

const windImage = createWindImage();

function createLayer(props: Partial<GridLayerProps> = {}): GridLayer {
  return new GridLayer({
    id: 'grid',
    image: windImage,
    imageType: ImageType.VECTOR,
    bounds: GLOBAL_BOUNDS,
    palette: WIND_PALETTE,
    style: GridStyle.ARROW,
    iconBounds: [0, 22],
    iconSize: [10, 40],
    ...props,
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
    name: 'grid-arrow',
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'grid-arrow-byte-data',
    viewState: VIEW_STATE,
    layers: [createLayer({image: createByteImage(createWindImage(), WIND_IMAGE_UNSCALE), imageUnscale: WIND_IMAGE_UNSCALE})],
  },
  {
    name: 'grid-wind-barb-antimeridian',
    viewState: ANTIMERIDIAN_VIEW_STATE,
    layers: [createLayer({style: GridStyle.WIND_BARB})],
  },
  {
    name: 'grid-value',
    viewState: VIEW_STATE,
    layers: [createLayer({image: createPressureImage(), imageType: ImageType.SCALAR, style: GridStyle.VALUE, palette: null, textFontFamily: TEST_FONT_FAMILY, textSize: 16})],
    onAfterRender: waitForLayer('grid-composite-text-characters'),
  },
  {
    name: 'grid-value-byte-data',
    viewState: VIEW_STATE,
    layers: [createLayer({image: createByteImage(createPressureImage(), PRESSURE_IMAGE_UNSCALE), imageUnscale: PRESSURE_IMAGE_UNSCALE, imageType: ImageType.SCALAR, style: GridStyle.VALUE, palette: null, textFontFamily: TEST_FONT_FAMILY, textSize: 16})],
    onAfterRender: waitForLayer('grid-composite-text-characters'),
  },
  {
    // only bounds are updated, the image stays the same
    name: 'grid-bounds-update',
    viewState: {longitude: 20, latitude: 20, zoom: 1},
    layers: [createLayer()],
    onAfterRender: updateLayer(createLayer({bounds: LOCAL_BOUNDS})),
  },
].map(testCase => ({onAfterRender: waitForLayer('grid-composite-icon'), ...testCase}));

beforeAll(loadTestFont);

runRenderTestSuite(testCases, 'webgl');
