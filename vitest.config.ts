import {defineConfig} from 'vitest/config';
import {playwright} from '@vitest/browser-playwright';
import {browserCommands} from './test/setup/browser-commands.js';

export default defineConfig({
  define: {
    __PACKAGE_VERSION__: JSON.stringify('test'),
    __PACKAGE_DATETIME__: JSON.stringify(''),
    __CATALOG_URL__: JSON.stringify(''),
  },
  // pre-bundle dependencies to avoid reloading during tests
  optimizeDeps: {
    entries: ['test/render/**/*.spec.ts'],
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
                // software rendering, so that golden images don't depend on GPU
                args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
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
