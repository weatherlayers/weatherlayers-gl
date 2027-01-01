# Render tests

Layers are rendered in headless Chromium and compared with images in `golden-images`. The setup is adapted from [deck.gl render tests](https://github.com/visgl/deck.gl/tree/master/test/render), with [Vitest browser mode](https://vitest.dev/guide/browser/), Playwright and pixelmatch.

Install the browser, needed only once:

```
npx playwright install chromium
```

Run all tests, or a single file:

```
npm run test-render
npm run test-render -- raster
```

A test fails if less than 99% of the drawn pixels match. The rendered image and the difference are saved as `golden-images/*-fail.png` and `golden-images/*-diff.png`.

If the change is expected, update the golden images and check them before committing:

```
npm run test-render -- -u
```

Use the shared data and views in `data.ts`. Vector data is wind, scalar data is pressure, both in uint8, float16 and float32. Test names end with the data type and the number of bands, e.g. `raster-layer.scalar.uint8x4` or `raster-layer.vector.float32x2`.

GitHub Actions run the tests on Linux. If they fail, the images are attached to the workflow run.

Text is rendered with a bundled font, so that it doesn't depend on fonts installed on the platform, see `fonts`. Load it with `loadTestFont` and set `textFontFamily` to `TEST_FONT_FAMILY`.

Software rendering is used, so that the images don't depend on GPU. Bugs specific to a GPU are not covered, test them on a real device.
