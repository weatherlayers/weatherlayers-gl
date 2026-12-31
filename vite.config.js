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

function bundle(entrypoint, filename, format, options = {}) {
  const bundleClient = entrypoint === 'src/client/index.ts';

  return {
    consumer: 'client',
    define: {
      __PACKAGE_VERSION__: JSON.stringify(pkg.version),
      __PACKAGE_DATETIME__: JSON.stringify(new Date().toISOString()),
      __CATALOG_URL__: JSON.stringify(CATALOG_URL),
    },
    build: {
      target: 'es2020',
      minify: false, // minified by output.minify, build.minify keeps whitespace in ES files
      cssMinify: true,
      emptyOutDir: false,
      lib: {
        entry: entrypoint,
        name: bundleClient ? 'WeatherLayersClient' : 'WeatherLayers',
        formats: [format],
        fileName: () => filename,
      },
      rolldownOptions: {
        external: [
          ...Object.keys(pkg.peerDependencies),
          ...(!options.resolve ? Object.keys(pkg.dependencies) : []),
        ],
        output: {
          globals: {
            '@deck.gl/core': 'deck',
            '@deck.gl/extensions': 'deck',
            '@deck.gl/layers': 'deck',
            '@luma.gl/core': 'luma',
            '@luma.gl/engine': 'luma',
            'geotiff': 'GeoTIFF',
          },
          minify: options.minimize,
          comments: !options.minimize,
          postBanner: bundleClient ? CLIENT_BANNER : DECK_BANNER,
          plugins: options.stats ? [visualizer({filename: `dist/${filename}.stats.html`})] : [],
        },
      },
    },
  };
}

export default defineConfig(({mode}) => mode === 'types' ? {
  oxc: false, // declarations are generated and bundled by the dts plugin
  plugins: [dts({dtsOnly: true})],
  build: {
    emptyOutDir: false,
    rolldownOptions: {external: [...Object.keys(pkg.peerDependencies), ...Object.keys(pkg.dependencies)]},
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
  environments: {
    // `client` is a built-in Vite environment, which is always built
    client: bundle('src/client/index.ts', 'weatherlayers-client.js', 'es'),
    client_min: bundle('src/client/index.ts', 'weatherlayers-client.min.js', 'es', {minimize: true}),
    client_cjs: bundle('src/client/index.ts', 'weatherlayers-client.cjs', 'cjs'),
    client_min_cjs: bundle('src/client/index.ts', 'weatherlayers-client.min.cjs', 'cjs', {minimize: true}),
    client_umd: bundle('src/client/index.ts', 'weatherlayers-client.umd.js', 'umd', {resolve: true, stats: true}),
    client_umd_min: bundle('src/client/index.ts', 'weatherlayers-client.umd.min.js', 'umd', {resolve: true, minimize: true}),
    deck: bundle('src/deck/index.ts', 'weatherlayers-deck.js', 'es'),
    deck_min: bundle('src/deck/index.ts', 'weatherlayers-deck.min.js', 'es', {minimize: true}),
    deck_cjs: bundle('src/deck/index.ts', 'weatherlayers-deck.cjs', 'cjs'),
    deck_min_cjs: bundle('src/deck/index.ts', 'weatherlayers-deck.min.cjs', 'cjs', {minimize: true}),
    deck_umd: bundle('src/deck/index.ts', 'weatherlayers-deck.umd.js', 'umd', {resolve: true, stats: true}),
    deck_umd_min: bundle('src/deck/index.ts', 'weatherlayers-deck.umd.min.js', 'umd', {resolve: true, minimize: true}),
  },
});
