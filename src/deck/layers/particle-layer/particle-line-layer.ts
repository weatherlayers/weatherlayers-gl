import type {Color, LayerProps, DefaultProps, UpdateParameters, LayerContext} from '@deck.gl/core';
import {LineLayer} from '@deck.gl/layers';
import type {LineLayerProps, BitmapBoundingBox} from '@deck.gl/layers';
import type {Texture} from '@luma.gl/core';
import {DEFAULT_LINE_WIDTH, DEFAULT_LINE_COLOR, ensureDefaultProps} from '../../_utils/props.js';
import {ensureWebGLDevice} from '../../_utils/device.js';
import {ImageInterpolation} from '../../_utils/image-interpolation.js';
import {ImageType} from '../../_utils/image-type.js';
import type {ImageBands} from '../../_utils/image-bands.js';
import type {ImageUnscale} from '../../_utils/image-unscale.js';
import {isViewportGlobe, isViewportMercator, isViewportInZoomBounds, getViewportGlobeCenter, getViewportGlobeRadius, getViewportBounds, getViewportZoom} from '../../_utils/viewport.js';
import {parsePalette} from '../../_utils/palette.js';
import type {Palette} from '../../_utils/palette.js';
import {createPaletteTexture} from '../../_utils/palette-texture.js';
import {createEmptyTextureCached} from '../../_utils/texture.js';
import {particleModule} from './particle-module.js';
import type {ParticleModuleProps} from './particle-module.js';
import {ParticleSimulation} from './particle-simulation.js';

type _ParticleLineLayerProps = LineLayerProps<unknown> & {
  imageTexture: Texture | null;
  imageTexture2: Texture | null;
  imageSmoothing: number;
  imageInterpolation: ImageInterpolation;
  imageWeight: number;
  imageType: ImageType;
  imageBands: ImageBands;
  imageUnscale: ImageUnscale;
  imageMinValue: number | null;
  imageMaxValue: number | null;
  bounds: BitmapBoundingBox;
  minZoom: number | null;
  maxZoom: number | null;

  palette: Palette | null;
  color: Color | null;

  numParticles: number;
  maxAge: number;
  speedFactor: number;
  fps: number;

  width: number;
  animate: boolean;
};

export type ParticleLineLayerProps = _ParticleLineLayerProps & LayerProps;

const defaultProps: DefaultProps<ParticleLineLayerProps> = {
  imageTexture: {type: 'object', value: null},
  imageTexture2: {type: 'object', value: null},
  imageSmoothing: {type: 'number', value: 0},
  imageInterpolation: {type: 'object', value: ImageInterpolation.CUBIC},
  imageWeight: {type: 'number', value: 0},
  imageType: {type: 'object', value: ImageType.VECTOR},
  imageBands: {type: 'array', value: null, compare: true},
  imageUnscale: {type: 'array', value: null},
  imageMinValue: {type: 'object', value: null},
  imageMaxValue: {type: 'object', value: null},
  bounds: {type: 'array', value: [-180, -90, 180, 90], compare: true},
  minZoom: {type: 'object', value: null},
  maxZoom: {type: 'object', value: null},

  palette: {type: 'object', value: null},
  color: {type: 'color', value: DEFAULT_LINE_COLOR},

  numParticles: {type: 'number', min: 1, max: 1000000, value: 5000},
  maxAge: {type: 'number', min: 1, max: 255, value: 10},
  speedFactor: {type: 'number', min: 0, max: 50, value: 1},
  fps: {type: 'number', min: 1, max: 120, value: 30},

  width: {type: 'number', value: DEFAULT_LINE_WIDTH},
  animate: true,

  wrapLongitude: true,
};

export class ParticleLineLayer<ExtraPropsT extends {} = {}> extends LineLayer<unknown, ExtraPropsT & Required<_ParticleLineLayerProps>> {
  static layerName = 'ParticleLineLayer';
  static defaultProps = defaultProps;

  declare state: LineLayer['state'] & {
    initialized?: boolean;
    numInstances?: number;
    simulation?: ParticleSimulation;
    previousViewportZoom?: number;
    previousTime?: number;
    paletteTexture?: Texture;
    paletteBounds?: [number, number];
  };

  getShaders(): any {
    const parentShaders = super.getShaders();

    return {
      ...parentShaders,
      modules: [...parentShaders.modules, particleModule],
      plugins: [...(parentShaders.plugins ?? []), {
        name: 'particle-line',
        injections: {
          'glsl:vs:#decl': /* glsl */ `
            out float drop;
            bool isDropped(vec2 positionLow) {
              return positionLow.x < 0.; // see DROP_MARKER
            }
          `,
          'glsl:vs:#main-start': /* glsl */ `
            drop = float(isDropped(instanceSourcePositions64Low.xy) || isDropped(instanceTargetPositions64Low.xy));
          `,
          'glsl:vs:#main-end': /* glsl */ `
            if (drop > 0.5) {
              // skip dropped lines before rasterization, they can be long because of randomized positions
              gl_Position = vec4(0.);
            }
          `,
          'glsl:vs:DECKGL_FILTER_COLOR': /* glsl */ `
            int particleAge = gl_InstanceID / int(particle.numParticles);
            color.a = color.a * (1. - float(particleAge) / particle.maxAge);
          `,
          'glsl:fs:#decl': /* glsl */ `
            in float drop;
          `,
          'glsl:fs:#main-start': /* glsl */ `
            if (drop > 0.5) discard;
          `,
        },
      }],
    };
  }

  initializeState(): void {
    ensureWebGLDevice(this.context.device);

    super.initializeState();

    const attributeManager = this.getAttributeManager()!;
    attributeManager.remove(['instanceSourcePositions', 'instanceSourcePositions64Low', 'instanceTargetPositions', 'instanceTargetPositions64Low', 'instanceColors', 'instanceWidths']);
    attributeManager.addInstanced({
      instanceSourcePositions: {
        size: 2,
        type: 'float32',
        noAlloc: true,
      },
      instanceSourcePositions64Low: {
        size: 2,
        type: 'float32',
        noAlloc: true,
      },
      instanceTargetPositions: {
        size: 2,
        type: 'float32',
        noAlloc: true,
      },
      instanceTargetPositions64Low: {
        size: 2,
        type: 'float32',
        noAlloc: true,
      },
      instanceColors: {
        size: 4,
        type: 'unorm8',
        noAlloc: true,
      },
      instanceWidths: {
        size: 1,
        type: 'float32',
        noAlloc: true,
      },
    });
  }

  updateState(params: UpdateParameters<this>): void {
    const {imageType, numParticles, maxAge, width, palette, visible} = ensureDefaultProps(params.props, defaultProps);
    const oldProps = ensureDefaultProps(params.oldProps, defaultProps);

    super.updateState(params);

    if (!visible) {
      this._deleteSimulation();
      return;
    }

    if (imageType !== ImageType.VECTOR || !numParticles || !maxAge || !width) {
      this._deleteSimulation();
      return;
    }

    if (
      imageType !== oldProps.imageType ||
      numParticles !== oldProps.numParticles ||
      maxAge !== oldProps.maxAge ||
      width !== oldProps.width ||
      visible !== oldProps.visible
    ) {
      this._setupSimulation();
    }

    if (palette !== oldProps.palette) {
      this._updatePalette();
    }
  }

  finalizeState(context: LayerContext): void {
    this._deleteSimulation();

    super.finalizeState(context);
  }

  draw(opts: any): void {
    const {initialized} = this.state;
    if (!initialized) {
      return;
    }

    const {viewport} = this.context;
    const {model} = this.state;
    const {minZoom, maxZoom, maxAge, width, animate} = ensureDefaultProps(this.props, defaultProps);
    const {simulation} = this.state;
    if (!simulation) {
      return;
    }

    if (model && isViewportInZoomBounds(viewport, minZoom, maxZoom)) {
      const {currentBuffers, previousBuffers} = simulation;
      model.setAttributes({
        instanceSourcePositions: currentBuffers.positions,
        instanceSourcePositions64Low: currentBuffers.positions64Low,
        instanceTargetPositions: previousBuffers.positions,
        instanceTargetPositions64Low: previousBuffers.positions64Low,
        instanceColors: currentBuffers.colors,
      });
      model.setConstantAttributes({
        instanceWidths: new Float32Array([width]),
      });
      model.shaderInputs.setProps({
        particle: {
          numParticles: simulation.numParticles, maxAge,
        } satisfies Partial<ParticleModuleProps>,
      });

      super.draw(opts);

      if (animate) {
        this.step();
      }
    }
  }

  private _setupSimulation(): void {
    const {device} = this.context;
    this._deleteSimulation();

    const {numParticles, maxAge} = ensureDefaultProps(this.props, defaultProps);

    const simulation = new ParticleSimulation(device, {numParticles, maxAge});

    this.setState({
      initialized: true,
      numInstances: simulation.numInstances, // read by deck.gl to draw the instances
      simulation,
      previousViewportZoom: 0,
      previousTime: 0,
    });
  }

  private _runSimulation(): void {
    const {initialized} = this.state;
    if (!initialized) {
      return;
    }

    const {device, viewport, timeline} = this.context;
    const {imageTexture, imageTexture2, imageSmoothing, imageInterpolation, imageWeight, imageType, imageBands, imageUnscale, imageMinValue, imageMaxValue, bounds, color, speedFactor, fps} = ensureDefaultProps(this.props, defaultProps);
    const {simulation, paletteTexture, paletteBounds, previousViewportZoom, previousTime} = this.state;
    if (!imageTexture || !simulation) {
      return;
    }

    const time = timeline.getTime();
    if (typeof previousTime === 'number' && time < previousTime + 1000 / fps) {
      return;
    }

    // viewport
    const viewportGlobe = isViewportGlobe(viewport);
    const viewportGlobeCenter = isViewportGlobe(viewport) ? getViewportGlobeCenter(viewport) : undefined;
    const viewportGlobeRadius = isViewportGlobe(viewport) ? getViewportGlobeRadius(viewport) : undefined;
    const viewportBounds = isViewportMercator(viewport) ? getViewportBounds(viewport) : undefined;
    const viewportZoomChangeFactor = 2 ** ((typeof previousViewportZoom === 'number' ? previousViewportZoom - getViewportZoom(viewport) : 0) * 4);

    // speed factor for current zoom level
    // globe scale is PI times smaller than Mercator scale at the same zoom, see zoomAdjust in deck.gl
    const currentSpeedFactor = speedFactor / 2 ** (getViewportZoom(viewport) + 7) / (viewportGlobe ? Math.PI : 1);

    simulation.step({
      imageTexture: imageTexture ?? createEmptyTextureCached(device),
      imageTexture2: imageTexture2 ?? createEmptyTextureCached(device),
      imageSmoothing, imageInterpolation, imageWeight, imageType, imageBands, imageUnscale, imageMinValue, imageMaxValue, bounds,
      paletteTexture: paletteTexture ?? createEmptyTextureCached(device),
      paletteBounds, paletteColor: color,
      viewportGlobe, viewportGlobeCenter, viewportGlobeRadius, viewportBounds, viewportZoomChangeFactor,
      speedFactor: currentSpeedFactor,
      time, seed: Math.random(),
    });

    this.state.previousViewportZoom = getViewportZoom(viewport);
    this.state.previousTime = time;
  }

  private _deleteSimulation(): void {
    const {simulation} = this.state;
    if (!simulation) {
      return;
    }

    simulation.destroy();

    this.setState({
      initialized: false,
      simulation: undefined,
    });
  }

  private _updatePalette(): void {
    const {device} = this.context;
    const {palette} = ensureDefaultProps(this.props, defaultProps);
    if (!palette) {
      this.setState({paletteTexture: undefined, paletteBounds: undefined});
      return;
    }

    const paletteScale = parsePalette(palette);
    const {paletteBounds, paletteTexture} = createPaletteTexture(device, paletteScale);

    this.setState({paletteTexture, paletteBounds});
  }

  step(): void {
    this._runSimulation();

    this.setNeedsRedraw();
  }

  clear(): void {
    this.state.simulation?.clear();

    this.setNeedsRedraw();
  }
}