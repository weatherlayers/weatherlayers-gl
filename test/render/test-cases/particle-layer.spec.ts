import {GlobeView} from '@deck.gl/core';
import type {Layer} from '@deck.gl/core';
import {ParticleLayer} from '../../../src/deck/layers/particle-layer/particle-layer.js';
import type {ParticleLayerProps} from '../../../src/deck/layers/particle-layer/particle-layer.js';
import {ParticleLineLayer} from '../../../src/deck/layers/particle-layer/particle-line-layer.js';
import {COMBINED_VECTOR_UINT8X4_PROPS, createVectorImage, GLOBAL_BOUNDS, VECTOR_UINT8X4_PROPS, VECTOR_FLOAT16X2_PROPS, VECTOR_FLOAT32X2_PROPS, VECTOR_PALETTE, VIEW_STATE} from '../data.js';
import type {OnAfterRender, TestCase} from '../deck-test-utils.js';
import {runRenderTestSuite} from '../render-test-suite.js';

const HIGH_ZOOM_POSITION = {longitude: 139.7, latitude: 35.6};
const STEPS = 40;
const STEP_DURATION = 40; // ms

function createLayer(props: Partial<ParticleLayerProps> = {}): ParticleLayer {
  return new ParticleLayer({
    id: 'particle',
    ...VECTOR_FLOAT32X2_PROPS,
    bounds: GLOBAL_BOUNDS,
    numParticles: 2000,
    maxAge: 20,
    speedFactor: 10,
    width: 3,
    palette: VECTOR_PALETTE,
    animate: false, // steps are run manually
    ...props,
  });
}

function createRandom(seed: number): () => number {
  return () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
}

/**
 * Runs a fixed number of steps with a fixed time and random seed, so that particles are always the same.
 * With `zoomTo`, the zoom is changed in the middle.
 */
function runSteps({zoomTo}: {zoomTo?: number} = {}): OnAfterRender {
  const random = createRandom(777);
  let step = 0;

  function runStepsUntil(layer: ParticleLineLayer, endStep: number): void {
    const {timeline} = layer.context;
    const originalRandom = Math.random;
    Math.random = random;
    try {
      while (step < endStep) {
        step++;
        timeline.setTime(step * STEP_DURATION);
        layer.step();
      }
    } finally {
      Math.random = originalRandom;
    }
  }

  return ({deck, layers, done}) => {
    const layer = layers.find((layer: Layer): layer is ParticleLineLayer => layer instanceof ParticleLineLayer);
    if (!layer?.state?.initialized) {
      return;
    }

    if (step === 0) {
      layer.context.timeline.pause();
      layer.clear();
      if (typeof zoomTo === 'number') {
        runStepsUntil(layer, STEPS / 2);
        deck.setProps({viewState: {...VIEW_STATE, zoom: zoomTo}});
      } else {
        runStepsUntil(layer, STEPS);
      }
    } else if (step < STEPS) {
      if (layer.context.viewport.zoom === zoomTo) {
        runStepsUntil(layer, STEPS);
      }
    } else {
      done();
    }
  };
}

const testCases: TestCase[] = [
  {
    name: 'particle-layer.vector.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer(VECTOR_UINT8X4_PROPS)],
  },
  {
    name: 'particle-layer.vector.float16x2',
    viewState: VIEW_STATE,
    layers: [createLayer(VECTOR_FLOAT16X2_PROPS)],
  },
  {
    name: 'particle-layer.vector.float32x2',
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'particle-layer-color-opacity',
    viewState: VIEW_STATE,
    layers: [createLayer({palette: null, color: [255, 120, 40, 160], opacity: 0.4})],
  },
  {
    // number of particles is rounded to a multiple of 4
    name: 'particle-layer-odd-num-particles',
    viewState: VIEW_STATE,
    layers: [createLayer({numParticles: 2003, maxAge: 7})],
  },
  {
    name: 'particle-layer-max-age-1',
    viewState: VIEW_STATE,
    layers: [createLayer({maxAge: 1})],
  },
  {
    // zooming out drops some particles
    name: 'particle-layer-zoom-out',
    viewState: {...VIEW_STATE, zoom: 4},
    layers: [createLayer()],
    onAfterRender: runSteps({zoomTo: 2}),
  },
  {
    // positions need high and low part
    name: 'particle-layer-high-zoom',
    viewState: {...HIGH_ZOOM_POSITION, zoom: 16},
    layers: [createLayer({image: createVectorImage({nodata: false})})],
  },
  {
    name: 'particle-layer-high-zoom-20',
    viewState: {...HIGH_ZOOM_POSITION, zoom: 20},
    layers: [createLayer({image: createVectorImage({nodata: false})})],
  },
  {
    name: 'particle-layer-antimeridian',
    viewState: {longitude: 180, latitude: 10, zoom: 16},
    layers: [createLayer({image: createVectorImage({nodata: false})})],
  },
  {
    name: 'particle-layer-globe',
    views: new GlobeView(),
    viewState: VIEW_STATE,
    layers: [createLayer()],
  },
  {
    name: 'particle-layer-image-bands.vector.uint8x4',
    viewState: VIEW_STATE,
    layers: [createLayer(COMBINED_VECTOR_UINT8X4_PROPS)],
  },
].map(testCase => ({onAfterRender: runSteps(), ...testCase}));

runRenderTestSuite(testCases, 'webgl');
