import {GlobeView} from '@deck.gl/core';
import {ImageInterpolation} from '../../../src/deck/_utils/image-interpolation.js';
import {RasterLayer} from '../../../src/deck/layers/raster-layer/raster-layer.js';
import type {RasterLayerProps} from '../../../src/deck/layers/raster-layer/raster-layer.js';
import {COMBINED_SCALAR_UINT8X3_PROPS, COMBINED_SCALAR_UINT8X4_PROPS, COMBINED_SCALAR_FLOAT16X3_PROPS, COMBINED_SCALAR_FLOAT32X3_PROPS, COMBINED_VECTOR_UINT8X3_PROPS, COMBINED_VECTOR_UINT8X4_PROPS, COMBINED_VECTOR_FLOAT16X3_PROPS, COMBINED_VECTOR_FLOAT32X3_PROPS, createVectorImage, ANTIMERIDIAN_VIEW_STATE, GLOBAL_BOUNDS, LOCAL_BOUNDS, MERCATOR_BOUNDS, SCALAR_UINT8X1_PROPS, SCALAR_UINT8X4_PROPS, SCALAR_FLOAT16X1_PROPS, SCALAR_FLOAT32X1_PROPS, SCALAR_PALETTE, VECTOR_UINT8X2_PROPS, VECTOR_UINT8X4_PROPS, VECTOR_FLOAT16X2_PROPS, VECTOR_FLOAT32X2_PROPS, VECTOR_PALETTE, VIEW_STATE} from '../data.js';
import type {TestCase} from '../deck-test-utils.js';
import {runRenderTestSuite} from '../render-test-suite.js';

function createLayer(props: Partial<RasterLayerProps> = {}): RasterLayer {
  return new RasterLayer({
    id: 'raster',
    ...VECTOR_FLOAT32X2_PROPS,
    bounds: GLOBAL_BOUNDS,
    palette: VECTOR_PALETTE,
    ...props,
  });
}

const testCases: TestCase[] = [
  {
    name: 'raster-layer.vector.uint8x2',
    viewState: VIEW_STATE,
    layers: [createLayer(VECTOR_UINT8X2_PROPS)],
  },
  {
    name: 'raster-layer.vector.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer(VECTOR_UINT8X4_PROPS)],
  },
  {
    name: 'raster-layer.vector.float16x2',
    viewState: VIEW_STATE,
    layers: [createLayer(VECTOR_FLOAT16X2_PROPS)],
  },
  {
    name: 'raster-layer.vector.float32x2',
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'raster-layer.scalar.uint8x1',
    viewState: VIEW_STATE,
    layers: [createLayer({...SCALAR_UINT8X1_PROPS, palette: SCALAR_PALETTE})],
  },
  {
    name: 'raster-layer.scalar.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer({...SCALAR_UINT8X4_PROPS, palette: SCALAR_PALETTE})],
  },
  {
    name: 'raster-layer.scalar.float16x1',
    viewState: VIEW_STATE,
    layers: [createLayer({...SCALAR_FLOAT16X1_PROPS, palette: SCALAR_PALETTE})],
  },
  {
    name: 'raster-layer.scalar.float32x1',
    viewState: VIEW_STATE,
    layers: [createLayer({...SCALAR_FLOAT32X1_PROPS, palette: SCALAR_PALETTE})],
  },
  {
    name: 'raster-layer-linear',
    viewState: VIEW_STATE,
    layers: [createLayer({imageInterpolation: ImageInterpolation.LINEAR})],
  },
  {
    name: 'raster-layer-nearest-opacity',
    viewState: VIEW_STATE,
    layers: [createLayer({imageInterpolation: ImageInterpolation.NEAREST, opacity: 0.5})],
  },
  {
    // odd smoothing samples exactly between pixels
    name: 'raster-layer-smoothing-odd',
    viewState: ANTIMERIDIAN_VIEW_STATE,
    layers: [createLayer({imageSmoothing: 1})],
  },
  {
    name: 'raster-layer-smoothing-fraction-local',
    viewState: VIEW_STATE,
    layers: [createLayer({imageSmoothing: 1.5, bounds: LOCAL_BOUNDS})],
  },
  {
    name: 'raster-layer-image-weight',
    viewState: VIEW_STATE,
    layers: [createLayer({image2: createVectorImage({nodata: false, offset: 10}), imageWeight: 0.4})],
  },
  {
    name: 'raster-layer-min-max-value',
    viewState: VIEW_STATE,
    layers: [createLayer({imageMinValue: 6, imageMaxValue: 14})],
  },
  {
    name: 'raster-layer-image-bleed',
    viewState: VIEW_STATE,
    layers: [createLayer({imageBleed: 1})],
  },
  {
    name: 'raster-layer-grid-border',
    viewState: VIEW_STATE,
    layers: [createLayer({
      bounds: LOCAL_BOUNDS,
      gridEnabled: true,
      gridSize: 4,
      gridColor: [255, 255, 255],
      borderEnabled: true,
      borderWidth: 3,
      borderColor: [255, 0, 255],
    })],
  },
  {
    // muted colors, so that alpha multiplied twice or above 1 is visible
    name: 'raster-layer-grid-border-muted-color',
    viewState: VIEW_STATE,
    layers: [createLayer({
      bounds: LOCAL_BOUNDS,
      gridEnabled: true,
      gridSize: 8,
      gridColor: [120, 80, 40],
      borderEnabled: true,
      borderWidth: 30,
      borderColor: [40, 80, 120, 64],
    })],
  },
  {
    name: 'raster-layer-transparent-color',
    viewState: VIEW_STATE,
    layers: [createLayer({
      bounds: LOCAL_BOUNDS,
      transparentColor: [255, 255, 255, 128],
      gridEnabled: true,
      gridSize: 8,
      gridColor: [120, 80, 40],
    })],
    imageDiffOptions: {tolerance: 0.05},
  },
  {
    name: 'raster-layer-antimeridian',
    viewState: ANTIMERIDIAN_VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'raster-layer-antimeridian-nearest',
    viewState: ANTIMERIDIAN_VIEW_STATE,
    layers: [createLayer({imageInterpolation: ImageInterpolation.NEAREST})],
  },
  {
    name: 'raster-layer-globe',
    views: new GlobeView(),
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'raster-layer-globe-mercator-image',
    views: new GlobeView(),
    viewState: VIEW_STATE,
    layers: [createLayer({bounds: MERCATOR_BOUNDS, _imageCoordinateSystem: 'cartesian'})],
  },
  {
    name: 'raster-layer-image-bands.vector.uint8x3',
    viewState: VIEW_STATE,
    layers: [createLayer(COMBINED_VECTOR_UINT8X3_PROPS)],
  },
  {
    name: 'raster-layer-image-bands.vector.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer(COMBINED_VECTOR_UINT8X4_PROPS)],
  },
  {
    name: 'raster-layer-image-bands.vector.float16x3',
    viewState: VIEW_STATE,
    layers: [createLayer(COMBINED_VECTOR_FLOAT16X3_PROPS)],
  },
  {
    name: 'raster-layer-image-bands.vector.float32x3',
    viewState: VIEW_STATE,
    layers: [createLayer(COMBINED_VECTOR_FLOAT32X3_PROPS)],
  },
  {
    name: 'raster-layer-image-bands.scalar.uint8x3',
    viewState: VIEW_STATE,
    layers: [createLayer({...COMBINED_SCALAR_UINT8X3_PROPS, palette: SCALAR_PALETTE})],
  },
  {
    name: 'raster-layer-image-bands.scalar.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer({...COMBINED_SCALAR_UINT8X4_PROPS, palette: SCALAR_PALETTE})],
  },
  {
    name: 'raster-layer-image-bands.scalar.float16x3',
    viewState: VIEW_STATE,
    layers: [createLayer({...COMBINED_SCALAR_FLOAT16X3_PROPS, palette: SCALAR_PALETTE})],
  },
  {
    name: 'raster-layer-image-bands.scalar.float32x3',
    viewState: VIEW_STATE,
    layers: [createLayer({...COMBINED_SCALAR_FLOAT32X3_PROPS, palette: SCALAR_PALETTE})],
  },
];

runRenderTestSuite(testCases, 'webgl');
