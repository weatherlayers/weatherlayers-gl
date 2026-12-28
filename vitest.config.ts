import {defineConfig} from 'vitest/config';
import {playwright} from '@vitest/browser-playwright';
import {browserCommands} from './test/setup/browser-commands.js';

const renderTestDevice = process.env.RENDER_TEST_DEVICE || 'webgl';
if (renderTestDevice !== 'webgl' && renderTestDevice !== 'webgpu') {
  throw new Error(`Invalid RENDER_TEST_DEVICE: ${renderTestDevice}`);
}

// software rendering, so that golden images don't depend on GPU
const chromiumArgs = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  ...(renderTestDevice === 'webgpu' ? [
    '--enable-unsafe-webgpu',
    '--use-webgpu-adapter=swiftshader',
    '--enable-features=Vulkan',
    '--use-vulkan=swiftshader', // without it, GPU process crashes on Linux
  ] : []),
];

export default defineConfig({
  define: {
    'import.meta.env.RENDER_TEST_DEVICE': JSON.stringify(renderTestDevice),
    __PACKAGE_VERSION__: JSON.stringify('test'),
    __PACKAGE_DATETIME__: JSON.stringify(''),
    __CATALOG_URL__: JSON.stringify(''),
  },
  // pre-bundle dependencies to avoid reloading during tests
  optimizeDeps: {
    entries: ['test/render/**/*.spec.ts'],
    // bundle all entry points together, a second copy of luma.gl breaks `instanceof Texture`
    include: [
      '@deck.gl/core',
      '@deck.gl/extensions',
      '@deck.gl/layers',
      '@luma.gl/core',
      '@luma.gl/core/webgl',
      '@luma.gl/core/webgpu',
      '@luma.gl/engine',
    ],
  },
  test: {
    projects: [
      // visual regression tests, compared with golden images
      {
        extends: true,
        test: {
          name: 'render',
          include: ['test/render/**/*.spec.ts'],
          testTimeout: 60000,
          // reuse one page with a shared device, browsers limit the number of WebGL contexts
          isolate: false,
          fileParallelism: false,
          browser: {
            enabled: true,
            provider: playwright({
              launchOptions: {
                args: chromiumArgs,
              },
              contextOptions: {
                viewport: {width: 1024, height: 768},
                deviceScaleFactor: 1,
              },
            }),
            instances: [{browser: 'chromium', viewport: {width: 1024, height: 768}}],
            headless: true,
            screenshotFailures: false,
            commands: browserCommands,
          },
        },
      },
    ],
  },
});
