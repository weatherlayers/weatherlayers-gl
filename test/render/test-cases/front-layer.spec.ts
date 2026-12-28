import {GlobeView} from '@deck.gl/core';
import {FrontLayer, FrontType} from '../../../src/deck/layers/front-layer/front-layer.js';
import type {FrontLayerProps} from '../../../src/deck/layers/front-layer/front-layer.js';
import {waitForLayer} from '../deck-test-utils.js';
import type {TestCase} from '../deck-test-utils.js';
import {runRenderTestSuite} from '../render-test-suite.js';

type Front = {type: FrontType, path: [number, number][]};

const VIEW_STATE = {longitude: 0, latitude: 37, zoom: 2.4};

// one front of each type, from top to bottom
const FRONTS: Front[] = [
  {type: FrontType.COLD, path: [[-40, 53], [-40 / 3, 60], [40 / 3, 53], [40, 60]]},
  {type: FrontType.WARM, path: [[-40, 40], [-40 / 3, 47], [40 / 3, 40], [40, 47]]},
  {type: FrontType.OCCLUDED, path: [[-40, 24], [-40 / 3, 31], [40 / 3, 24], [40, 31]]},
  {type: FrontType.STATIONARY, path: [[-40, 6], [-40 / 3, 13], [40 / 3, 6], [40, 13]]},
];

function createLayer(props: Partial<FrontLayerProps<Front>> = {}): FrontLayer<Front> {
  return new FrontLayer<Front>({
    id: 'front',
    data: FRONTS,
    getType: d => d.type,
    getPath: d => d.path,
    ...props,
  });
}

// Icons at the edge of a collision are almost transparent, and a different rounding shows or hides them.
// Views are chosen so that icons match on both devices, a new view may need to be moved slightly.
const testCases: TestCase[] = [
  {
    name: 'front-types',
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'front-style',
    viewState: VIEW_STATE,
    layers: [createLayer({width: 5, iconSize: 30, coldColor: [0, 160, 160], warmColor: [255, 140, 0], occludedColor: [90, 90, 90]})],
  },
  {
    // more icons are visible after zooming in
    name: 'front-high-zoom',
    viewState: {longitude: 0, latitude: 58, zoom: 6},
    layers: [createLayer()],
  },
  {
    // longitudes continue over 180, icons are placed across the antimeridian
    name: 'front-antimeridian-high-latitude',
    viewState: {longitude: 180, latitude: 73, zoom: 2.5},
    layers: [createLayer({data: [
      {type: FrontType.COLD, path: [[150, 76], [170, 79], [190, 77], [210, 79]]},
      {type: FrontType.STATIONARY, path: [[150, 64], [170, 68], [190, 65], [210, 68]]},
    ]})],
  },
  {
    name: 'front-globe',
    views: new GlobeView(),
    viewState: {longitude: 0, latitude: 35, zoom: 2},
    layers: [createLayer({data: [
      {type: FrontType.OCCLUDED, path: [[-40, 26], [-10, 51], [20, 66]]},
      {type: FrontType.STATIONARY, path: [[-25, 1], [5, 26], [35, 46]]},
    ]})],
  },
].map(testCase => ({onAfterRender: waitForLayer('front-composite-icon'), ...testCase}));

runRenderTestSuite(testCases, 'webgl', 'webgpu');
