import {readFile} from 'node:fs/promises';
import {parseArgs} from 'node:util';
import {build} from 'vite';
import {dts} from 'rolldown-plugin-dts';
import {visualizer} from 'rollup-plugin-visualizer';
import autoprefixer from 'autoprefixer';

const pkg = JSON.parse(await readFile(new URL('./package.json', import.meta.url), 'utf8'));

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

const EXTENSIONS = {es: 'js', cjs: 'cjs', umd: 'umd.js'};
const MIN_EXTENSIONS = {es: 'min.js', cjs: 'min.cjs', umd: 'umd.min.js'};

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

function getConfig(library, format, {minify = false, watch = false} = {}) {
  const filename = `${library.filename}.${(minify ? MIN_EXTENSIONS : EXTENSIONS)[format]}`;
  const bundleDependencies = format === 'umd';
  const external = [
    ...Object.keys(pkg.peerDependencies),
    ...(!bundleDependencies ? Object.keys(pkg.dependencies) : []),
  ];

  return {
    configFile: false,
    define: {
      __PACKAGE_VERSION__: JSON.stringify(pkg.version),
      __PACKAGE_DATETIME__: JSON.stringify(new Date().toISOString()),
      __CATALOG_URL__: JSON.stringify(CATALOG_URL),
    },
    css: {
      postcss: {plugins: [autoprefixer()]},
    },
    plugins: [
      injectCss(),
      ...(format === 'umd' && !minify ? [visualizer({filename: `dist/${filename}.stats.html`})] : []),
    ],
    worker: {
      rolldownOptions: {
        transform: {
          target: 'es2016', // Fix support for Angular by downgrading to ES2016 target in WebWorkers, see https://github.com/angular/angular-cli/issues/22191
        },
      },
    },
    build: {
      target: 'es2020',
      minify,
      emptyOutDir: false,
      watch: watch ? {} : null,
      lib: {
        entry: library.entry,
        name: library.name,
        formats: [format],
        fileName: () => filename,
      },
      rolldownOptions: {
        external,
        output: {
          globals: UMD_GLOBALS,
          minify,
          comments: !minify,
          postBanner: [
            '/*!',
            ...[`Copyright (c) 2021-${new Date().getFullYear()} WeatherLayers.com`, '', ...library.banner].map(line => ` * ${line}`.trimEnd()),
            ' */',
            '',
          ].join('\n'),
        },
      },
    },
  };
}

function getTypesConfig(library, {watch = false} = {}) {
  return {
    configFile: false,
    oxc: false, // declarations are generated and bundled by the dts plugin
    plugins: [dts({dtsOnly: true})],
    build: {
      emptyOutDir: false,
      watch: watch ? {} : null,
      lib: {
        entry: library.entry,
        formats: ['es'],
        fileName: () => `${library.filename}.d.ts`,
      },
      rolldownOptions: {
        external: [...Object.keys(pkg.peerDependencies), ...Object.keys(pkg.dependencies)],
      },
    },
  };
}

// usage: node build.js [--watch] [--format es|cjs|umd]
const {values: {watch, format}} = parseArgs({
  options: {
    watch: {type: 'boolean', default: false},
    format: {type: 'string'},
  },
});
const formats = format ? [format] : watch ? ['umd'] : ['es', 'cjs', 'umd'];

await Promise.all(LIBRARIES.flatMap(library => [
  ...formats.flatMap(format => [
    build(getConfig(library, format, {watch})),
    build(getConfig(library, format, {watch, minify: true})),
  ]),
  ...(formats.includes('es') ? [build(getTypesConfig(library, {watch}))] : []),
]));
