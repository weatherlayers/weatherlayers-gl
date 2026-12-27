// Adapted from https://github.com/visgl/deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import pixelmatch from 'pixelmatch';

export type RenderDiffInput = {
  goldenData: Uint8Array; // raw RGBA
  actualData: Uint8Array; // raw RGBA
  width: number;
  height: number;
  tolerance: number; // color difference threshold, 0 to 1
};

export type RenderDiffScore = {
  matchPercentage: number;
  diffData: Buffer; // raw RGBA
};

function isDrawn(data: Uint8Array, i: number): boolean {
  return data[i * 4 + 3] > 0;
}

/**
 * Scores how well a rendered image matches its golden image.
 * Only pixels drawn in either image are scored, so that small features are not outweighed by the empty background.
 */
export function scoreRenderDiff(input: RenderDiffInput): RenderDiffScore {
  const {goldenData, actualData, width, height, tolerance} = input;

  const diffData = Buffer.alloc(width * height * 4);
  const mismatchedPixels = pixelmatch(goldenData, actualData, diffData, width, height, {threshold: tolerance, includeAA: true});

  // pixelmatch blends translucent pixels with the background, so a faint feature matches an empty pixel, count it separately
  let drawnPixels = 0;
  let coverageMismatchedPixels = 0;
  for (let i = 0; i < width * height; i++) {
    const goldenDrawn = isDrawn(goldenData, i);
    const actualDrawn = isDrawn(actualData, i);
    if (goldenDrawn || actualDrawn) {
      drawnPixels++;
    }
    if (goldenDrawn !== actualDrawn) {
      coverageMismatchedPixels++;
    }
  }

  const matchedPixels = drawnPixels - Math.max(mismatchedPixels, coverageMismatchedPixels);
  const matchPercentage = drawnPixels > 0 ? matchedPixels / drawnPixels * 100 : 100;

  return {matchPercentage, diffData};
}
