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

Tests run on WebGL by default. To run them on WebGPU, with the same golden images:

```
npm run test-render-webgpu
npm run test-render-webgpu -- grid
```

The device is selected with the `RENDER_TEST_DEVICE` environment variable, `webgl` or `webgpu`. Each test suite lists the devices it supports in `runRenderTestSuite`, on other devices its tests are skipped. Raster, Contour and Particle layers have shaders in GLSL only, so they are skipped on WebGPU.

A test fails if less than 99% of the drawn pixels match. The rendered image and the difference are saved as `golden-images/*-fail.png` and `golden-images/*-diff.png`.

If the change is expected, update the golden images on WebGL and check them before committing. Then run the tests on WebGPU without updating:

```
npm run test-render -- -u
```

GitHub Actions run the tests on both devices on Linux, except Particle layer, its random positions differ on x64 processors. If they fail, the images are attached to the workflow run.

Software rendering is used, so that the images don't depend on GPU. Bugs specific to a GPU are not covered, test them on a real device.
