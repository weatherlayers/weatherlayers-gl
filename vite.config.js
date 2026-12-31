import {defineConfig} from 'vite';
import {dts} from 'rolldown-plugin-dts';
import {visualizer} from 'rollup-plugin-visualizer';
import autoprefixer from 'autoprefixer';
import pkg from './package.json' with {type: 'json'};

const CATALOG_URL = process.env.CATALOG_URL ?? 'https://catalog.weatherlayers.com';

const CLIENT_BANNER = `/*!
 * Copyright (c) 2021-${new Date().getFullYear()} WeatherLayers.com
 *
 * WeatherLayers Cloud Client ${pkg.version}
 *
 * A valid access token is required to use the library. Contact support@weatherlayers.com for details.
 *
 * Homepage - https://weatherlayers.com/
 * Demo - https://demo.weatherlayers.com/
 * Docs - https://docs.weatherlayers.com/
 * WeatherLayers Cloud Terms of Use - https://weatherlayers.com/terms-of-use.html
 */
`;

const DECK_BANNER = `/*!
 * Copyright (c) 2021-${new Date().getFullYear()} WeatherLayers.com
 *
 * WeatherLayers GL ${pkg.version}
 *
 * Package and source code is dual-licensed, the choice of license is MPL-2.0 or our License Terms of Use. Contact support@weatherlayers.com for details.
 *
 * Homepage - https://weatherlayers.com/
 * Demo - https://demo.weatherlayers.com/
 * Docs - https://docs.weatherlayers.com/
 * WeatherLayers GL License Terms of Use - https://weatherlayers.com/license-terms-of-use.html
 */
`;

const PEER_DEPENDENCIES = Object.keys(pkg.peerDependencies);
const DEPENDENCIES = Object.keys(pkg.dependencies);

const UMD_GLOBALS = {
  '@deck.gl/core': 'deck',
  '@deck.gl/extensions': 'deck',
  '@deck.gl/layers': 'deck',
  '@luma.gl/core': 'luma',
  '@luma.gl/engine': 'luma',
  'geotiff': 'GeoTIFF',
};

// inject CSS from JS at runtime, Vite library mode extracts it to a separate file by default
function injectCss() {
  const prefix = '\0inject-css:';
  return {
    name: 'inject-css',
    enforce: 'pre',
    async resolveId(source, importer) {
      if (source.endsWith('.css')) {
        const {id} = await this.resolve(source, importer, {skipSelf: true});
        return `${prefix}${id}.js`;
      }
    },
    load(id) {
      if (id.startsWith(prefix)) {
        const path = id.slice(prefix.length, -'.js'.length);
        return `
          import css from ${JSON.stringify(`${path}?inline`)};
          if (typeof document !== 'undefined') {
            const style = document.createElement('style');
            style.textContent = css;
            document.head.appendChild(style);
          }
        `;
      }
    },
  };
}

export default defineConfig(({mode}) => mode === 'types' ? {
  oxc: false, // declarations are generated and bundled by the dts plugin
  plugins: [dts({dtsOnly: true})],
  build: {
    emptyOutDir: false,
    rolldownOptions: {external: [...PEER_DEPENDENCIES, ...DEPENDENCIES]},
  },
  environments: {
    client: {
      consumer: 'client',
      build: {
        lib: {entry: 'src/client/index.ts', formats: ['es'], fileName: () => 'weatherlayers-client.d.ts'},
      },
    },
    deck: {
      consumer: 'client',
      build: {
        lib: {entry: 'src/deck/index.ts', formats: ['es'], fileName: () => 'weatherlayers-deck.d.ts'},
      },
    },
  },
} : {
  define: {
    __PACKAGE_VERSION__: JSON.stringify(pkg.version),
    __PACKAGE_DATETIME__: JSON.stringify(new Date().toISOString()),
    __CATALOG_URL__: JSON.stringify(CATALOG_URL),
  },
  css: {
    postcss: {plugins: [autoprefixer()]},
  },
  plugins: [injectCss()],
  worker: {
    rolldownOptions: {
      transform: {
        target: 'es2016', // Fix support for Angular by downgrading to ES2016 target in WebWorkers, see https://github.com/angular/angular-cli/issues/22191
      },
      output: {minify: true},
    },
  },
  build: {
    target: 'es2020',
    minify: false,
    cssMinify: true,
    emptyOutDir: false,
  },
  environments: {
    client: {
      consumer: 'client',
      build: {
        lib: {entry: 'src/client/index.ts', name: 'WeatherLayersClient'},
        rolldownOptions: {
          external: [...PEER_DEPENDENCIES, ...DEPENDENCIES],
          output: [
            {format: 'es', entryFileNames: 'weatherlayers-client.js', postBanner: CLIENT_BANNER},
            {format: 'es', entryFileNames: 'weatherlayers-client.min.js', minify: true, comments: false, postBanner: CLIENT_BANNER},
            {format: 'cjs', entryFileNames: 'weatherlayers-client.cjs', postBanner: CLIENT_BANNER},
            {format: 'cjs', entryFileNames: 'weatherlayers-client.min.cjs', minify: true, comments: false, postBanner: CLIENT_BANNER},
          ],
        },
      },
    },
    // UMD files bundle dependencies
    client_umd: {
      consumer: 'client',
      build: {
        lib: {entry: 'src/client/index.ts', name: 'WeatherLayersClient'},
        rolldownOptions: {
          external: PEER_DEPENDENCIES,
          output: [
            {
              format: 'umd',
              name: 'WeatherLayersClient',
              globals: UMD_GLOBALS,
              entryFileNames: 'weatherlayers-client.umd.js',
              postBanner: CLIENT_BANNER,
              plugins: [visualizer({filename: 'dist/weatherlayers-client.umd.js.stats.html'})],
            },
            {
              format: 'umd',
              name: 'WeatherLayersClient',
              globals: UMD_GLOBALS,
              entryFileNames: 'weatherlayers-client.umd.min.js',
              minify: true,
              comments: false,
              postBanner: CLIENT_BANNER,
            },
          ],
        },
      },
    },
    deck: {
      consumer: 'client',
      build: {
        lib: {entry: 'src/deck/index.ts', name: 'WeatherLayers'},
        rolldownOptions: {
          external: [...PEER_DEPENDENCIES, ...DEPENDENCIES],
          output: [
            {format: 'es', entryFileNames: 'weatherlayers-deck.js', postBanner: DECK_BANNER},
            {format: 'es', entryFileNames: 'weatherlayers-deck.min.js', minify: true, comments: false, postBanner: DECK_BANNER},
            {format: 'cjs', entryFileNames: 'weatherlayers-deck.cjs', postBanner: DECK_BANNER},
            {format: 'cjs', entryFileNames: 'weatherlayers-deck.min.cjs', minify: true, comments: false, postBanner: DECK_BANNER},
          ],
        },
      },
    },
    // UMD files bundle dependencies
    deck_umd: {
      consumer: 'client',
      build: {
        lib: {entry: 'src/deck/index.ts', name: 'WeatherLayers'},
        rolldownOptions: {
          external: PEER_DEPENDENCIES,
          output: [
            {
              format: 'umd',
              name: 'WeatherLayers',
              globals: UMD_GLOBALS,
              entryFileNames: 'weatherlayers-deck.umd.js',
              postBanner: DECK_BANNER,
              plugins: [visualizer({filename: 'dist/weatherlayers-deck.umd.js.stats.html'})],
            },
            {
              format: 'umd',
              name: 'WeatherLayers',
              globals: UMD_GLOBALS,
              entryFileNames: 'weatherlayers-deck.umd.min.js',
              minify: true,
              comments: false,
              postBanner: DECK_BANNER,
            },
          ],
        },
      },
    },
  },
});
