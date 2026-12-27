import type {Color, LayerProps, DefaultProps, UpdateParameters, LayerContext} from '@deck.gl/core';
import {LineLayer} from '@deck.gl/layers';
import type {LineLayerProps, BitmapBoundingBox} from '@deck.gl/layers';
import type {Buffer, Texture} from '@luma.gl/core';
import {BufferTransform} from '@luma.gl/engine';
import {DEFAULT_LINE_WIDTH, DEFAULT_LINE_COLOR, ensureDefaultProps} from '../../_utils/props.js';
import {ensureWebGLDevice} from '../../_utils/device.js';
import {ImageInterpolation} from '../../_utils/image-interpolation.js';
import {ImageType} from '../../_utils/image-type.js';
import type {ImageUnscale} from '../../_utils/image-unscale.js';
import {isViewportGlobe, isViewportMercator, isViewportInZoomBounds, getViewportGlobeCenter, getViewportGlobeRadius, getViewportBounds, getViewportZoom} from '../../_utils/viewport.js';
import {parsePalette} from '../../_utils/palette.js';
import type {Palette} from '../../_utils/palette.js';
import {createPaletteTexture} from '../../_utils/palette-texture.js';
import {createEmptyTextureCached} from '../../_utils/texture.js';
import {bitmapModule} from '../../shaderlib/bitmap-module/bitmap-module.js';
import type {BitmapModuleProps} from '../../shaderlib/bitmap-module/bitmap-module.js';
import {rasterModule} from '../../shaderlib/raster-module/raster-module.js';
import type {RasterModuleProps} from '../../shaderlib/raster-module/raster-module.js';
import {paletteModule} from '../../shaderlib/palette-module/palette-module.js';
import type {PaletteModuleProps} from '../../shaderlib/palette-module/palette-module.js';
import {particleModule} from './particle-module.js';
import type {ParticleModuleProps} from './particle-module.js';
import updateVs from './particle-line-layer-update-vertex.glsl.js';

const SOURCE_POSITION = 'sourcePosition';
const TARGET_POSITION = 'targetPosition';
const SOURCE_POSITION_64LOW = 'sourcePosition64Low';
const TARGET_POSITION_64LOW = 'targetPosition64Low';
const TARGET_COLOR = 'targetColor';

type _ParticleLineLayerProps = LineLayerProps<unknown> & {
  imageTexture: Texture | null;
  imageTexture2: Texture | null;
  imageSmoothing: number;
  imageInterpolation: ImageInterpolation;
  imageWeight: number;
  imageType: ImageType;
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
    currentNumParticles?: number;
    numInstances?: number;
    numAgedInstances?: number;
    sourcePositions?: Buffer;
    targetPositions?: Buffer;
    sourcePositions64Low?: Buffer;
    targetPositions64Low?: Buffer;
    sourceColors?: Buffer;
    targetColors?: Buffer;
    transform?: BufferTransform;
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
    const {imageType, numParticles, maxAge, width, palette, visible} = params.props;

    super.updateState(params);

    if (!visible) {
      this._deleteTransformFeedback();
      return;
    }

    if (imageType !== ImageType.VECTOR || !numParticles || !maxAge || !width) {
      this._deleteTransformFeedback();
      return;
    }

    if (
      imageType !== params.oldProps.imageType ||
      numParticles !== params.oldProps.numParticles ||
      maxAge !== params.oldProps.maxAge ||
      width !== params.oldProps.width ||
      visible !== params.oldProps.visible
    ) {
      this._setupTransformFeedback();
    }

    if (palette !== params.oldProps.palette) {
      this._updatePalette();
    }
  }

  finalizeState(context: LayerContext): void {
    this._deleteTransformFeedback();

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
    const {currentNumParticles, sourcePositions, targetPositions, sourcePositions64Low, targetPositions64Low, sourceColors, transform} = this.state;
    if (typeof currentNumParticles !== 'number' || !sourcePositions || !targetPositions || !sourcePositions64Low || !targetPositions64Low || !sourceColors || !transform) {
      return;
    }

    if (model && isViewportInZoomBounds(viewport, minZoom, maxZoom)) {
      model.setAttributes({
        instanceSourcePositions: sourcePositions,
        instanceSourcePositions64Low: sourcePositions64Low,
        instanceTargetPositions: targetPositions,
        instanceTargetPositions64Low: targetPositions64Low,
        instanceColors: sourceColors,
      });
      model.setConstantAttributes({
        instanceWidths: new Float32Array([width]),
      });
      model.shaderInputs.setProps({
        [particleModule.name]: {
          numParticles: currentNumParticles, maxAge,
        } satisfies Partial<ParticleModuleProps>,
      });

      super.draw(opts);

      if (animate) {
        this.step();
      }
    }
  }

  private _setupTransformFeedback(): void {
    const {device} = this.context;
    const {initialized} = this.state;
    if (initialized) {
      this._deleteTransformFeedback();
    }

    const {numParticles, maxAge} = ensureDefaultProps(this.props, defaultProps);

    // ensure numParticles is a multiple of 4 to optimize GPU buffer alignment while copying
    // (currentNumParticles * Float32Array.BYTES_PER_ELEMENT) or (numAgedInstances * Float32Array.BYTES_PER_ELEMENT) is a multiple of 16 bytes
    const currentNumParticles = Math.max(4, Math.floor(numParticles / 4) * 4);

    // sourcePositions/targetPositions buffer layout:
    // |          age0             |          age1             |          age2             |...|          age(N-1)         |
    // |pos0,pos1,pos2,...,pos(N-1)|pos0,pos1,pos2,...,pos(N-1)|pos0,pos1,pos2,...,pos(N-1)|...|pos0,pos1,pos2,...,pos(N-1)|
    const numInstances = currentNumParticles * maxAge;
    const numAgedInstances = currentNumParticles * (maxAge - 1);
    const sourcePositions = device.createBuffer(new Float32Array(numInstances * 2));
    const targetPositions = device.createBuffer(new Float32Array(numInstances * 2));
    const sourcePositions64Low = device.createBuffer(new Float32Array(numInstances * 2));
    const targetPositions64Low = device.createBuffer(new Float32Array(numInstances * 2));
    const sourceColors = device.createBuffer(new Uint8Array(numInstances * 4));
    const targetColors = device.createBuffer(new Uint8Array(numInstances * 4));

    // setup transform feedback for particles age0
    const transform = new BufferTransform(device, {
      vs: updateVs,
      modules: [bitmapModule, rasterModule, paletteModule, particleModule],
      vertexCount: currentNumParticles,

      attributes: {
        [SOURCE_POSITION]: sourcePositions,
        [SOURCE_POSITION_64LOW]: sourcePositions64Low,
      },
      bufferLayout: [
        {name: SOURCE_POSITION, format: 'float32x2'},
        {name: SOURCE_POSITION_64LOW, format: 'float32x2'},
      ],

      feedbackBuffers: {
        [TARGET_POSITION]: targetPositions,
        [TARGET_POSITION_64LOW]: targetPositions64Low,
        [TARGET_COLOR]: targetColors,
      },
      varyings: [TARGET_POSITION, TARGET_POSITION_64LOW, TARGET_COLOR],
    });

    this.setState({
      initialized: true,
      currentNumParticles,
      numInstances,
      numAgedInstances,
      sourcePositions,
      targetPositions,
      sourcePositions64Low,
      targetPositions64Low,
      sourceColors,
      targetColors,
      transform,
      previousViewportZoom: 0,
      previousTime: 0,
    });
  }

  private _runTransformFeedback(): void {
    const {initialized} = this.state;
    if (!initialized) {
      return;
    }

    const {device, viewport, timeline} = this.context;
    const {imageTexture, imageTexture2, imageSmoothing, imageInterpolation, imageWeight, imageType, imageUnscale, imageMinValue, imageMaxValue, bounds, color, maxAge, speedFactor, fps} = ensureDefaultProps(this.props, defaultProps);
    const {paletteTexture, paletteBounds, currentNumParticles, numAgedInstances, sourcePositions, targetPositions, sourcePositions64Low, targetPositions64Low, sourceColors, targetColors, transform, previousViewportZoom, previousTime} = this.state;
    if (!imageTexture || typeof currentNumParticles !== 'number' || typeof numAgedInstances !== 'number' || !sourcePositions || !targetPositions || !sourcePositions64Low || !targetPositions64Low || !sourceColors || !targetColors || !transform) {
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

    // copy→TF order (instead of TF→copy) avoids bad performance on Xclipse GPU (Samsung S23 FE, S24 Plus)
    const commandEncoder = device.createCommandEncoder();

    // update particle positions age1-age(N-1)
    // copy age0-age(N-2) sourcePositions to age1-age(N-1) targetPositions
    commandEncoder.copyBufferToBuffer({
      sourceBuffer: sourcePositions,
      sourceOffset: 0,
      destinationBuffer: targetPositions,
      destinationOffset: currentNumParticles * Float32Array.BYTES_PER_ELEMENT * 2,
      size: numAgedInstances * Float32Array.BYTES_PER_ELEMENT * 2,
    });
    commandEncoder.copyBufferToBuffer({
      sourceBuffer: sourcePositions64Low,
      sourceOffset: 0,
      destinationBuffer: targetPositions64Low,
      destinationOffset: currentNumParticles * Float32Array.BYTES_PER_ELEMENT * 2,
      size: numAgedInstances * Float32Array.BYTES_PER_ELEMENT * 2,
    });

    // update particle colors age1-age(N-1)
    // copy age0-age(N-2) colors to age1-age(N-1) colors
    // needs a duplicate copy buffer, because read and write regions overlap
    commandEncoder.copyBufferToBuffer({
      sourceBuffer: sourceColors,
      sourceOffset: 0,
      destinationBuffer: targetColors,
      destinationOffset: currentNumParticles * Uint8Array.BYTES_PER_ELEMENT * 4,
      size: numAgedInstances * Uint8Array.BYTES_PER_ELEMENT * 4,
    });

    const commandBuffer = commandEncoder.finish();
    device.submit(commandBuffer);
    commandEncoder.destroy();

    // update particle positions and colors age0
    transform.model.shaderInputs.setProps({
      [bitmapModule.name]: {
        viewportGlobe, bounds, _imageCoordinateSystem: 'lnglat',
      } satisfies BitmapModuleProps,
      [rasterModule.name]: {
        imageTexture: imageTexture ?? createEmptyTextureCached(device),
        imageTexture2: imageTexture2 ?? createEmptyTextureCached(device),
        imageSmoothing, imageInterpolation, imageWeight, imageType, imageUnscale, imageMinValue, imageMaxValue,
      } satisfies RasterModuleProps,
      [paletteModule.name]: {
        paletteTexture: paletteTexture ?? createEmptyTextureCached(device),
        paletteBounds, paletteColor: color,
      } satisfies PaletteModuleProps,
      [particleModule.name]: {
        viewportGlobe, viewportGlobeCenter, viewportGlobeRadius, viewportBounds, viewportZoomChangeFactor,
        numParticles: currentNumParticles, maxAge, speedFactor: currentSpeedFactor,
        time, seed: Math.random(),
      } satisfies ParticleModuleProps,
    });
    transform.run({
      clearColor: false,
      clearDepth: false,
      clearStencil: false,
      depthReadOnly: true,
      stencilReadOnly: true,
    });

    this._swapTransformFeedback();

    // debug logging position buffer content
    // console.log(
    //   new Float32Array(sourcePositions.readSyncWebGL().slice(0, 4 * Float32Array.BYTES_PER_ELEMENT * 2).buffer),
    //   new Float32Array(targetPositions.readSyncWebGL().slice(0, 4 * Float32Array.BYTES_PER_ELEMENT * 2).buffer),
    //   new Float32Array(sourcePositions64Low.readSyncWebGL().slice(0, 4 * Float32Array.BYTES_PER_ELEMENT * 2).buffer),
    //   new Float32Array(targetPositions64Low.readSyncWebGL().slice(0, 4 * Float32Array.BYTES_PER_ELEMENT * 2).buffer),
    //   new Uint8Array(sourceColors.readSyncWebGL().slice(0, 4 * Uint8Array.BYTES_PER_ELEMENT * 4).buffer),
    //   new Uint8Array(targetColors.readSyncWebGL().slice(0, 4 * Uint8Array.BYTES_PER_ELEMENT * 4).buffer)
    // );

    this.state.previousViewportZoom = getViewportZoom(viewport);
    this.state.previousTime = time;
  }

  // see https://github.com/visgl/luma.gl/pull/1883
  private _swapTransformFeedback(): void {
    const {sourcePositions, targetPositions, sourcePositions64Low, targetPositions64Low, sourceColors, targetColors, transform} = this.state;
    if (!sourcePositions || !targetPositions || !sourcePositions64Low || !targetPositions64Low || !sourceColors || !targetColors || !transform) {
      return;
    }

    this.state.sourcePositions = targetPositions;
    this.state.targetPositions = sourcePositions;
    this.state.sourcePositions64Low = targetPositions64Low;
    this.state.targetPositions64Low = sourcePositions64Low;
    this.state.sourceColors = targetColors;
    this.state.targetColors = sourceColors;

    transform.model.setAttributes({
      [SOURCE_POSITION]: targetPositions,
      [SOURCE_POSITION_64LOW]: targetPositions64Low,
    });
    transform.transformFeedback.setBuffers({
      [TARGET_POSITION]: sourcePositions,
      [TARGET_POSITION_64LOW]: sourcePositions64Low,
      [TARGET_COLOR]: sourceColors,
    });
  }

  private _resetTransformFeedback(): void {
    const {initialized} = this.state;
    if (!initialized) {
      return;
    }

    const {numInstances, sourcePositions, targetPositions, sourcePositions64Low, targetPositions64Low, sourceColors, targetColors} = this.state;
    if (typeof numInstances !== 'number' || !sourcePositions || !targetPositions || !sourcePositions64Low || !targetPositions64Low || !sourceColors || !targetColors) {
      return;
    }

    sourcePositions.write(new Float32Array(numInstances * 2));
    targetPositions.write(new Float32Array(numInstances * 2));
    sourcePositions64Low.write(new Float32Array(numInstances * 2));
    targetPositions64Low.write(new Float32Array(numInstances * 2));
    sourceColors.write(new Uint8Array(numInstances * 4));
    targetColors.write(new Uint8Array(numInstances * 4));
  }

  private _deleteTransformFeedback(): void {
    const {initialized} = this.state;
    if (!initialized) {
      return;
    }

    const {sourcePositions, targetPositions, sourcePositions64Low, targetPositions64Low, sourceColors, targetColors, transform} = this.state;
    if (!sourcePositions || !targetPositions || !sourcePositions64Low || !targetPositions64Low || !sourceColors || !targetColors || !transform) {
      return;
    }

    sourcePositions.destroy();
    targetPositions.destroy();
    sourcePositions64Low.destroy();
    targetPositions64Low.destroy();
    sourceColors.destroy();
    targetColors.destroy();
    transform.destroy();

    this.setState({
      initialized: false,
      currentNumParticles: undefined,
      sourcePositions: undefined,
      targetPositions: undefined,
      sourcePositions64Low: undefined,
      targetPositions64Low: undefined,
      sourceColors: undefined,
      targetColors: undefined,
      transform: undefined,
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
    this._runTransformFeedback();

    this.setNeedsRedraw();
  }

  clear(): void {
    this._resetTransformFeedback();

    this.setNeedsRedraw();
  }
}