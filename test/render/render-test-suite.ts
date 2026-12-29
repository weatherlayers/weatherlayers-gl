// Adapted from https://github.com/visgl/deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {afterEach, beforeAll, test} from 'vitest';
import {createContainer, createTestDevice, finalizeDeck, runRenderTest} from './deck-test-utils.js';
import type {DeckTestContext, TestCase, TestDeviceType} from './deck-test-utils.js';

type SharedDeviceContext = Promise<Pick<DeckTestContext, 'container' | 'device'>>;

// shared by all test files, because the page is not isolated
const sharedDeviceContexts: Partial<Record<TestDeviceType, SharedDeviceContext>> =
  (globalThis as any).__renderTestDeviceContexts ??= {};

function getSharedDeviceContext(deviceType: TestDeviceType): SharedDeviceContext {
  return sharedDeviceContexts[deviceType] ??= (async () => {
    const container = createContainer();
    const device = await createTestDevice(deviceType, container);
    return {container, device};
  })();
}

/**
 * Creates a context with the shared device for tests in the current file.
 */
export function createTestContext(deviceType: TestDeviceType): DeckTestContext {
  const ctx: DeckTestContext = {deck: null, container: null, device: null};

  beforeAll(async () => {
    Object.assign(ctx, await getSharedDeviceContext(deviceType));
  });

  afterEach(() => {
    finalizeDeck(ctx);
  });

  return ctx;
}

export function runRenderTestSuite(testCases: TestCase[], deviceType: TestDeviceType): void {
  const ctx = createTestContext(deviceType);

  test.each(testCases)(`$name:${deviceType}`, testCase => runRenderTest(testCase, ctx));
}
