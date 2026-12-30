import {defineConfig} from 'vite';
import {dts} from 'rolldown-plugin-dts';
import {visualizer} from 'rollup-plugin-visualizer';
import autoprefixer from 'autoprefixer';
import pkg from './package.json' with {type: 'json'};

const CATALOG_URL = process.env.CATALOG_URL ?? 'https://catalog.weatherlayers.com';

const LIBRARIES = [
  {
    entry: 'src/client/index.ts',
    filename: 'weatherlayers-client',
    name: 'WeatherLayersClient',
    banner: [
      `WeatherLayers Cloud Client ${pkg.version}`,
      '',
      'A valid access token is required to use the library. Contact support@weatherlayers.com for details.',
      '',
      'Homepage - https://weatherlayers.com/',
      'Demo - https://demo.weatherlayers.com/',
      'Docs - https://docs.weatherlayers.com/',
      'WeatherLayers Cloud Terms of Use - https://weatherlayers.com/terms-of-use.html',
    ],
  },
  {
    entry: 'src/deck/index.ts',
    filename: 'weatherlayers-deck',
    name: 'WeatherLayers',
    banner: [
      `WeatherLayers GL ${pkg.version}`,
      '',
      'Package and source code is dual-licensed, the choice of license is MPL-2.0 or our License Terms of Use. Contact support@weatherlayers.com for details.',
      '',
      'Homepage - https://weatherlayers.com/',
      'Demo - https://demo.weatherlayers.com/',
      'Docs - https://docs.weatherlayers.com/',
      'WeatherLayers GL License Terms of Use - https://weatherlayers.com/license-terms-of-use.html',
    ],
  },
];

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

function getBuild({entry, filename, name, banner}, external, outputs) {
  const postBanner = [
    '/*!',
    ...[`Copyright (c) 2021-${new Date().getFullYear()} WeatherLayers.com`, '', ...banner].map(line => ` * ${line}`.trimEnd()),
    ' */',
    '',
  ].join('\n');

  return {
    consumer: 'client',
    build: {
      target: 'es2020',
      minify: false,
      cssMinify: true,
      emptyOutDir: false,
      lib: {entry, name},
      rolldownOptions: {
        external,
        output: outputs.flatMap(([format, extension, minExtension]) => [
          {
            format,
            name,
            globals: UMD_GLOBALS,
            entryFileNames: `${filename}.${extension}`,
            postBanner,
            plugins: format === 'umd' ? [visualizer({filename: `dist/${filename}.${extension}.stats.html`})] : [],
          },
          {
            format,
            name,
            globals: UMD_GLOBALS,
            entryFileNames: `${filename}.${minExtension}`,
            minify: true,
            comments: false,
            postBanner,
          },
        ]),
      },
    },
  };
}

function getTypesBuild({entry, filename}) {
  return {
    consumer: 'client',
    build: {
      emptyOutDir: false,
      lib: {entry, formats: ['es'], fileName: () => `${filename}.d.ts`},
      rolldownOptions: {external: [...PEER_DEPENDENCIES, ...DEPENDENCIES]},
    },
  };
}

function getConfig(environments, config) {
  return {
    ...config,
    environments,
    builder: {
      buildApp: builder => Promise.all(Object.keys(environments).map(name => builder.build(builder.environments[name]))),
    },
  };
}

const [client, deck] = LIBRARIES;

export default defineConfig(({mode}) => mode === 'types' ? getConfig({
  weatherlayers_client: getTypesBuild(client),
  weatherlayers_deck: getTypesBuild(deck),
}, {
  oxc: false, // declarations are generated and bundled by the dts plugin
  plugins: [dts({dtsOnly: true})],
}) : getConfig({
  weatherlayers_client: getBuild(client, [...PEER_DEPENDENCIES, ...DEPENDENCIES], [['es', 'js', 'min.js'], ['cjs', 'cjs', 'min.cjs']]),
  weatherlayers_client_umd: getBuild(client, PEER_DEPENDENCIES, [['umd', 'umd.js', 'umd.min.js']]),
  weatherlayers_deck: getBuild(deck, [...PEER_DEPENDENCIES, ...DEPENDENCIES], [['es', 'js', 'min.js'], ['cjs', 'cjs', 'min.cjs']]),
  weatherlayers_deck_umd: getBuild(deck, PEER_DEPENDENCIES, [['umd', 'umd.js', 'umd.min.js']]),
}, {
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
    },
  },
}));
