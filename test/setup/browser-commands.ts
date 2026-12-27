// Adapted from https://github.com/visgl/deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import fs from 'node:fs';
import path from 'node:path';
import type {BrowserCommand} from 'vitest/node';
import sharp from 'sharp';
import {scoreRenderDiff} from './render-diff-score.js';

export type DiffOptions = {
  goldenImage: string;
  region: {x: number; y: number; width: number; height: number};
  threshold: number; // minimum ratio of matching pixels
  tolerance: number; // maximum color difference of matching pixels
};

export type DiffResult = {
  success: boolean;
  matchPercentage: number;
  error: string | null;
};

/**
 * Captures a screenshot and compares it with a golden image.
 * With `vitest -u`, golden images that don't match are updated instead.
 */
export const captureAndDiffScreen: BrowserCommand<[options: DiffOptions]> = async (ctx, options): Promise<DiffResult> => {
  const {root, snapshotOptions} = ctx.project.config;
  const goldenPath = path.resolve(root, options.goldenImage);
  const failPath = goldenPath.replace(/\.png$/, '-fail.png');
  const diffPath = goldenPath.replace(/\.png$/, '-diff.png');
  const update = snapshotOptions.updateSnapshot === 'all';

  // tests run in an iframe, adjust the region to the page
  const frame = await ctx.frame();
  const frameElement = await frame.frameElement();
  const frameBox = await frameElement.boundingBox();
  const {x, y, width, height} = options.region;
  const actualImage = await frame.page().screenshot({
    type: 'png',
    omitBackground: true,
    // Vitest paints its iframe white, even when the page background is omitted
    style: 'iframe[data-vitest] { background-color: transparent !important; }',
    clip: {x: x + (frameBox?.x ?? 0), y: y + (frameBox?.y ?? 0), width, height},
  });

  // remove results of the previous run
  fs.rmSync(failPath, {force: true});
  fs.rmSync(diffPath, {force: true});

  const fail = (matchPercentage: number, error: string, diffImage?: Buffer): DiffResult => {
    if (update) {
      fs.writeFileSync(goldenPath, actualImage);
      return {success: true, matchPercentage: 100, error: null};
    }

    fs.writeFileSync(failPath, actualImage);
    if (diffImage) {
      fs.writeFileSync(diffPath, diffImage);
    }
    return {success: false, matchPercentage, error};
  };

  if (!fs.existsSync(goldenPath)) {
    return fail(0, `Golden image not found: ${options.goldenImage}, run with -u to create it`);
  }

  const golden = await sharp(goldenPath).ensureAlpha().raw().toBuffer({resolveWithObject: true});
  const actual = await sharp(actualImage).ensureAlpha().raw().toBuffer({resolveWithObject: true});
  if (golden.info.width !== actual.info.width || golden.info.height !== actual.info.height) {
    return fail(0, `Image dimensions mismatch: golden=${golden.info.width}x${golden.info.height}, actual=${actual.info.width}x${actual.info.height}`);
  }

  const {matchPercentage, diffData} = scoreRenderDiff({
    goldenData: golden.data,
    actualData: actual.data,
    width: golden.info.width,
    height: golden.info.height,
    tolerance: options.tolerance,
  });
  if (matchPercentage < options.threshold * 100) {
    const diffImage = await sharp(diffData, {raw: {width: golden.info.width, height: golden.info.height, channels: 4}}).png().toBuffer();
    return fail(matchPercentage, `Match ${matchPercentage.toFixed(2)}% below threshold ${options.threshold * 100}%`, diffImage);
  }

  return {success: true, matchPercentage, error: null};
};

export const browserCommands = {
  captureAndDiffScreen,
};

declare module 'vitest/browser' {
  interface BrowserCommands {
    captureAndDiffScreen: (options: DiffOptions) => Promise<DiffResult>;
  }
}
