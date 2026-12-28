// Adapted from https://github.com/visgl/deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {expect} from 'vitest';
import {commands} from 'vitest/browser';
import {Deck, MapView} from '@deck.gl/core';
import type {DeckProps, Layer} from '@deck.gl/core';
import {luma} from '@luma.gl/core';
import type {Device} from '@luma.gl/core';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {WIDTH, HEIGHT} from './constants.js';

export type TestDeviceType = 'webgl' | 'webgpu';

// set by the RENDER_TEST_DEVICE environment variable, see vitest.config.ts
export const TEST_DEVICE_TYPE: TestDeviceType = import.meta.env.RENDER_TEST_DEVICE;

export type OnAfterRender = (params: {deck: Deck<any>; layers: Layer[]; done: () => void}) => void;

export type TestCase = {
  name: string; // also the name of the golden image
  views?: DeckProps<any>['views'];
  viewState: any;
  layers: Layer[];
  onAfterRender?: OnAfterRender;
  imageDiffOptions?: {
    threshold?: number;
    tolerance?: number;
  };
};

export type DeckTestContext = {
  deck: Deck<any> | null;
  container: HTMLDivElement | null;
  device: Device | null;
};

export function createContainer(): HTMLDivElement {
  // hide scrollbars in screenshots
  document.body.style.cssText = 'margin: 0; padding: 0; overflow: hidden;';

  const container = document.createElement('div');
  container.style.cssText = `position: absolute; left: 0; top: 0; width: ${WIDTH}px; height: ${HEIGHT}px;`;
  document.body.appendChild(container);
  return container;
}

export function createTestDevice(type: TestDeviceType, container: HTMLDivElement): Promise<Device> {
  return luma.createDevice({
    type,
    adapters: [type === 'webgpu' ? webgpuAdapter : webgl2Adapter],
    webgl: {antialias: false},
    createCanvasContext: {
      container,
      width: WIDTH,
      height: HEIGHT,
      useDevicePixels: false,
      autoResize: true,
      // WebGPU canvas is opaque by default
      ...(type === 'webgpu' ? {alphaMode: 'premultiplied'} : {}),
    },
  });
}

export function finalizeDeck(ctx: DeckTestContext): void {
  ctx.deck?.finalize();
  ctx.deck = null;
}

function getLayers(deck: Deck<any>): Layer[] {
  // @ts-expect-error layerManager is protected
  return deck.layerManager?.getLayers() ?? [];
}

export const defaultOnAfterRender: OnAfterRender = ({deck, layers, done}) => {
  // @ts-expect-error layerManager is protected
  if (!deck.layerManager?.needsUpdate() && layers.every(layer => layer.isLoaded)) {
    done();
  }
};

/**
 * Waits for a primitive layer that is created only after its icon atlas is loaded.
 * Until then, its parent layers have no sublayers and are considered loaded.
 */
export function waitForLayer(id: string): OnAfterRender {
  let rendered = false;

  return ({deck, layers, done}) => {
    if (!layers.some(layer => layer.id === id)) {
      return;
    }

    defaultOnAfterRender({deck, layers, done: () => {
      if (rendered) {
        done();
      } else {
        // collision map is updated at the beginning of a frame, render one more frame with everything loaded
        rendered = true;
        deck.redraw('test');
      }
    }});
  };
}

/**
 * Creates a Deck instance and waits until the test case is rendered.
 */
export async function renderTestCase(testCase: TestCase, ctx: DeckTestContext, timeout = 30000): Promise<void> {
  const {views, viewState, layers, onAfterRender = defaultOnAfterRender} = testCase;

  await new Promise<void>((resolve, reject) => {
    const timeoutId = setTimeout(() => reject(new Error('Timeout waiting for render to complete')), timeout);
    const fail = (error: Error) => {
      clearTimeout(timeoutId);
      reject(error);
    };

    ctx.deck = new Deck<any>({
      id: 'render-test-deck',
      parent: ctx.container!,
      device: ctx.device!,
      width: WIDTH,
      height: HEIGHT,
      views: views ?? new MapView({repeat: true}),
      viewState,
      layers,
      useDevicePixels: false,
      onError: fail,
      onAfterRender: () => {
        const currentLayers = getLayers(ctx.deck!);
        if (currentLayers.length === 0) {
          return;
        }

        try {
          onAfterRender({
            deck: ctx.deck!,
            layers: currentLayers,
            done: () => {
              clearTimeout(timeoutId);
              resolve();
            },
          });
        } catch (error) {
          fail(error as Error);
        }
      },
    });
  });
}

/**
 * Renders the test case and compares it with the golden image.
 */
export async function runRenderTest(testCase: TestCase, ctx: DeckTestContext): Promise<void> {
  await renderTestCase(testCase, ctx);
  await captureAndDiffScreenshot(testCase);
}

async function captureAndDiffScreenshot(testCase: TestCase): Promise<void> {
  const {name, imageDiffOptions} = testCase;

  const result = await commands.captureAndDiffScreen({
    goldenImage: `./test/render/golden-images/${name}.png`,
    region: {x: 0, y: 0, width: WIDTH, height: HEIGHT},
    threshold: imageDiffOptions?.threshold ?? 0.99,
    tolerance: imageDiffOptions?.tolerance ?? 0.1,
  });

  expect(result.success, `${name}: ${result.error}`).toBe(true);
}
