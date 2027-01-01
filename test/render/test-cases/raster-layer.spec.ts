import {GlobeView} from '@deck.gl/core';
import {ImageInterpolation} from '../../../src/deck/_utils/image-interpolation.js';
import {RasterLayer} from '../../../src/deck/layers/raster-layer/raster-layer.js';
import type {RasterLayerProps} from '../../../src/deck/layers/raster-layer/raster-layer.js';
import {createVectorImage, ANTIMERIDIAN_VIEW_STATE, GLOBAL_BOUNDS, LOCAL_BOUNDS, MERCATOR_BOUNDS, SCALAR_BYTE_1_BAND_PROPS, SCALAR_BYTE_PROPS, SCALAR_FLOAT16_PROPS, SCALAR_FLOAT32_PROPS, SCALAR_PALETTE, VECTOR_BYTE_PROPS, VECTOR_FLOAT16_PROPS, VECTOR_FLOAT32_PROPS, VECTOR_PALETTE, VIEW_STATE} from '../data.js';
import type {TestCase} from '../deck-test-utils.js';
import {runRenderTestSuite} from '../render-test-suite.js';

function createLayer(props: Partial<RasterLayerProps> = {}): RasterLayer {
  return new RasterLayer({
    id: 'raster',
    ...VECTOR_FLOAT32_PROPS,
    bounds: GLOBAL_BOUNDS,
    palette: VECTOR_PALETTE,
    ...props,
  });
}

const testCases: TestCase[] = [
  {
    name: 'raster-vector.float32',
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'raster-vector.float16',
    viewState: VIEW_STATE,
    layers: [createLayer(VECTOR_FLOAT16_PROPS)],
  },
  {
    name: 'raster-vector.byte',
    viewState: VIEW_STATE,
    layers: [createLayer(VECTOR_BYTE_PROPS)],
  },
  {
    name: 'raster-scalar.float32',
    viewState: VIEW_STATE,
    layers: [createLayer({...SCALAR_FLOAT32_PROPS, palette: SCALAR_PALETTE})],
  },
  {
    name: 'raster-scalar.float16',
    viewState: VIEW_STATE,
    layers: [createLayer({...SCALAR_FLOAT16_PROPS, palette: SCALAR_PALETTE})],
  },
  {
    name: 'raster-scalar.byte',
    viewState: VIEW_STATE,
    layers: [createLayer({...SCALAR_BYTE_PROPS, palette: SCALAR_PALETTE})],
  },
  {
    name: 'raster-scalar.byte-1-band',
    viewState: VIEW_STATE,
    layers: [createLayer({...SCALAR_BYTE_1_BAND_PROPS, palette: SCALAR_PALETTE})],
  },
  {
    name: 'raster-linear',
    viewState: VIEW_STATE,
    layers: [createLayer({imageInterpolation: ImageInterpolation.LINEAR})],
  },
  {
    name: 'raster-nearest-opacity',
    viewState: VIEW_STATE,
    layers: [createLayer({imageInterpolation: ImageInterpolation.NEAREST, opacity: 0.5})],
  },
  {
    // odd smoothing samples exactly between pixels
    name: 'raster-smoothing-odd',
    viewState: ANTIMERIDIAN_VIEW_STATE,
    layers: [createLayer({imageSmoothing: 1})],
  },
  {
    name: 'raster-smoothing-fraction-local',
    viewState: VIEW_STATE,
    layers: [createLayer({imageSmoothing: 1.5, bounds: LOCAL_BOUNDS})],
  },
  {
    name: 'raster-image-weight',
    viewState: VIEW_STATE,
    layers: [createLayer({image2: createVectorImage({nodata: false, offset: 10}), imageWeight: 0.4})],
  },
  {
    name: 'raster-min-max-value',
    viewState: VIEW_STATE,
    layers: [createLayer({imageMinValue: 6, imageMaxValue: 14})],
  },
  {
    name: 'raster-image-bleed',
    viewState: VIEW_STATE,
    layers: [createLayer({imageBleed: 1})],
  },
  {
    name: 'raster-grid-border',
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
    name: 'raster-grid-border-muted-color',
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
    name: 'raster-transparent-color',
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
    name: 'raster-antimeridian',
    viewState: ANTIMERIDIAN_VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'raster-antimeridian-nearest',
    viewState: ANTIMERIDIAN_VIEW_STATE,
    layers: [createLayer({imageInterpolation: ImageInterpolation.NEAREST})],
  },
  {
    name: 'raster-globe',
    views: new GlobeView(),
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'raster-globe-mercator-image',
    views: new GlobeView(),
    viewState: VIEW_STATE,
    layers: [createLayer({bounds: MERCATOR_BOUNDS, _imageCoordinateSystem: 'cartesian'})],
  },
];

runRenderTestSuite(testCases, 'webgl');
