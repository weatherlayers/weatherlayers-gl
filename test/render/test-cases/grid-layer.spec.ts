import {beforeAll} from 'vitest';
import {GridLayer, GridStyle} from '../../../src/deck/layers/grid-layer/grid-layer.js';
import type {GridLayerProps} from '../../../src/deck/layers/grid-layer/grid-layer.js';
import {COMBINED_VECTOR_UINT8X3_PROPS, COMBINED_VECTOR_UINT8X4_PROPS, COMBINED_VECTOR_FLOAT32X3_PROPS, ANTIMERIDIAN_VIEW_STATE, GLOBAL_BOUNDS, LOCAL_BOUNDS, SCALAR_UINT8X1_PROPS, SCALAR_UINT8X4_PROPS, SCALAR_FLOAT16X1_PROPS, SCALAR_FLOAT32X1_PROPS, VECTOR_UINT8X2_PROPS, VECTOR_UINT8X4_PROPS, VECTOR_FLOAT16X2_PROPS, VECTOR_FLOAT32X2_PROPS, VECTOR_PALETTE, VIEW_STATE} from '../data.js';
import {defaultOnAfterRender, waitForLayer} from '../deck-test-utils.js';
import type {OnAfterRender, TestCase} from '../deck-test-utils.js';
import {loadTestFont, TEST_FONT_FAMILY} from '../font.js';
import {runRenderTestSuite} from '../render-test-suite.js';

function createLayer(props: Partial<GridLayerProps> = {}): GridLayer {
  return new GridLayer({
    id: 'grid',
    ...VECTOR_FLOAT32X2_PROPS,
    bounds: GLOBAL_BOUNDS,
    palette: VECTOR_PALETTE,
    style: GridStyle.ARROW,
    iconBounds: [0, 22],
    iconSize: [10, 40],
    ...props,
  });
}

const VALUE_STYLE_PROPS: Partial<GridLayerProps> = {style: GridStyle.VALUE, palette: null, textFontFamily: TEST_FONT_FAMILY, textSize: 16};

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
    name: 'grid-layer-arrow.vector.uint8x2',
    viewState: VIEW_STATE,
    layers: [createLayer(VECTOR_UINT8X2_PROPS)],
  },
  {
    name: 'grid-layer-arrow.vector.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer(VECTOR_UINT8X4_PROPS)],
  },
  {
    name: 'grid-layer-arrow.vector.float16x2',
    viewState: VIEW_STATE,
    layers: [createLayer(VECTOR_FLOAT16X2_PROPS)],
  },
  {
    name: 'grid-layer-arrow.vector.float32x2',
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'grid-layer-value.vector.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer({...VECTOR_UINT8X4_PROPS, ...VALUE_STYLE_PROPS})],
    onAfterRender: waitForLayer('grid-composite-text-characters'),
  },
  {
    name: 'grid-layer-value.vector.float16x2',
    viewState: VIEW_STATE,
    layers: [createLayer({...VECTOR_FLOAT16X2_PROPS, ...VALUE_STYLE_PROPS})],
    onAfterRender: waitForLayer('grid-composite-text-characters'),
  },
  {
    name: 'grid-layer-value.vector.float32x2',
    viewState: VIEW_STATE,
    layers: [createLayer({...VECTOR_FLOAT32X2_PROPS, ...VALUE_STYLE_PROPS})],
    onAfterRender: waitForLayer('grid-composite-text-characters'),
  },
  {
    name: 'grid-layer-value.scalar.uint8x1',
    viewState: VIEW_STATE,
    layers: [createLayer({...SCALAR_UINT8X1_PROPS, ...VALUE_STYLE_PROPS})],
    onAfterRender: waitForLayer('grid-composite-text-characters'),
  },
  {
    name: 'grid-layer-value.scalar.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer({...SCALAR_UINT8X4_PROPS, ...VALUE_STYLE_PROPS})],
    onAfterRender: waitForLayer('grid-composite-text-characters'),
  },
  {
    name: 'grid-layer-value.scalar.float16x1',
    viewState: VIEW_STATE,
    layers: [createLayer({...SCALAR_FLOAT16X1_PROPS, ...VALUE_STYLE_PROPS})],
    onAfterRender: waitForLayer('grid-composite-text-characters'),
  },
  {
    name: 'grid-layer-value.scalar.float32x1',
    viewState: VIEW_STATE,
    layers: [createLayer({...SCALAR_FLOAT32X1_PROPS, ...VALUE_STYLE_PROPS})],
    onAfterRender: waitForLayer('grid-composite-text-characters'),
  },
  {
    name: 'grid-layer-wind-barb-antimeridian',
    viewState: ANTIMERIDIAN_VIEW_STATE,
    layers: [createLayer({style: GridStyle.WIND_BARB})],
  },
  {
    // only bounds are updated, the image stays the same
    name: 'grid-layer-bounds-update',
    viewState: {longitude: 20, latitude: 20, zoom: 1},
    layers: [createLayer()],
    onAfterRender: updateLayer(createLayer({bounds: LOCAL_BOUNDS})),
  },
  {
    name: 'grid-layer-arrow-image-bands.vector.uint8x3',
    viewState: VIEW_STATE,
    layers: [createLayer(COMBINED_VECTOR_UINT8X3_PROPS)],
  },
  {
    name: 'grid-layer-arrow-image-bands.vector.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer(COMBINED_VECTOR_UINT8X4_PROPS)],
  },
  {
    name: 'grid-layer-arrow-image-bands.vector.float32x3',
    viewState: VIEW_STATE,
    layers: [createLayer(COMBINED_VECTOR_FLOAT32X3_PROPS)],
  },
].map(testCase => ({onAfterRender: waitForLayer('grid-composite-icon'), ...testCase}));

beforeAll(loadTestFont);

runRenderTestSuite(testCases, 'webgl');
