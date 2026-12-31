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

const GLOBALS = {
  '@deck.gl/core': 'deck',
  '@deck.gl/extensions': 'deck',
  '@deck.gl/layers': 'deck',
  '@luma.gl/core': 'luma',
  '@luma.gl/engine': 'luma',
  'geotiff': 'GeoTIFF',
};

// load the library from source in demos in the dev server
// deck.gl can't be loaded twice, use global variables from the demos, same as in UMD files
function demosFromSource() {
  const prefix = '\0global:';
  return {
    name: 'demos-from-source',
    apply: 'serve',
    enforce: 'pre',
    transformIndexHtml: {
      order: 'pre',
      handler: html => html
        .replace(/<script src="[^"]*\/weatherlayers-client\.umd\.min\.js">/, `<script type="module">
          import * as WeatherLayersClient from '/src/client/index.ts';
          window.WeatherLayersClient = WeatherLayersClient;
        `)
        .replace(/<script src="[^"]*\/weatherlayers-deck\.umd\.min\.js">/, `<script type="module">
          import * as WeatherLayers from '/src/deck/index.ts';
          window.WeatherLayers = WeatherLayers;
        `),
    },
    resolveId(source) {
      if (source in GLOBALS) {
        return `${prefix}${source}`;
      }
    },
    async load(id) {
      if (id.startsWith(prefix)) {
        const source = id.slice(prefix.length);
        const names = Object.keys(await import(source)).filter(name => name !== 'default');
        return `export const {${names.join(', ')}} = ${GLOBALS[source]};`;
      }
    },
  };
}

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

function bundle(entrypoint, outputs, options = {}) {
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
      lib: {entry: entrypoint},
      rolldownOptions: {
        external: [
          ...Object.keys(pkg.peerDependencies),
          ...(!options.resolve ? Object.keys(pkg.dependencies) : []),
        ],
        output: outputs.map(({filename, format, minimize, stats}) => ({
          format,
          name: bundleClient ? 'WeatherLayersClient' : 'WeatherLayers',
          entryFileNames: filename,
          globals: GLOBALS,
          minify: minimize,
          comments: !minimize,
          postBanner: bundleClient ? CLIENT_BANNER : DECK_BANNER,
          plugins: stats ? [visualizer({filename: `dist/${filename}.stats.html`})] : [],
        })),
      },
    },
  };
}

function bundleTypes(entrypoint, filename) {
  return {
    consumer: 'client',
    build: {
      lib: {entry: entrypoint, formats: ['es'], fileName: () => filename},
      rolldownOptions: {
        external: [...Object.keys(pkg.peerDependencies), ...Object.keys(pkg.dependencies)],
        plugins: [dts({dtsOnly: true})],
      },
    },
  };
}

export default defineConfig(({command}) => ({
  oxc: {
    exclude: /\.d\.ts$/, // declarations are generated by the dts plugin
  },
  css: {
    postcss: {plugins: [autoprefixer()]},
  },
  plugins: [demosFromSource(), injectCss()],
  worker: {
    rolldownOptions: {output: {minify: true}},
  },
  server: {
    port: 5001,
    strictPort: true,
    open: true,
  },
  build: {
    emptyOutDir: false,
  },
  optimizeDeps: {
    entries: ['src/client/index.ts', 'src/deck/index.ts'],
  },
  environments: {
    client: bundle('src/client/index.ts', [
      {filename: 'weatherlayers-client.js', format: 'es'},
      {filename: 'weatherlayers-client.min.js', format: 'es', minimize: true},
      {filename: 'weatherlayers-client.cjs', format: 'cjs'},
      {filename: 'weatherlayers-client.min.cjs', format: 'cjs', minimize: true},
    ]),
    // the dev server uses only `client`
    ...(command === 'build' ? {
      client_umd: bundle('src/client/index.ts', [
        {filename: 'weatherlayers-client.umd.js', format: 'umd', stats: true},
        {filename: 'weatherlayers-client.umd.min.js', format: 'umd', minimize: true},
      ], {resolve: true}),
      client_types: bundleTypes('src/client/index.ts', 'weatherlayers-client.d.ts'),
      deck: bundle('src/deck/index.ts', [
        {filename: 'weatherlayers-deck.js', format: 'es'},
        {filename: 'weatherlayers-deck.min.js', format: 'es', minimize: true},
        {filename: 'weatherlayers-deck.cjs', format: 'cjs'},
        {filename: 'weatherlayers-deck.min.cjs', format: 'cjs', minimize: true},
      ]),
      deck_umd: bundle('src/deck/index.ts', [
        {filename: 'weatherlayers-deck.umd.js', format: 'umd', stats: true},
        {filename: 'weatherlayers-deck.umd.min.js', format: 'umd', minimize: true},
      ], {resolve: true}),
      deck_types: bundleTypes('src/deck/index.ts', 'weatherlayers-deck.d.ts'),
    } : {}),
  },
}));
