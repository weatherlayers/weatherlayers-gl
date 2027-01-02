import type {Color} from '@deck.gl/core';
import type {BitmapBoundingBox} from '@deck.gl/layers';
import type {Buffer, Device, Texture} from '@luma.gl/core';
import {BufferTransform} from '@luma.gl/engine';
import type {ImageInterpolation} from '../../_utils/image-interpolation.js';
import type {ImageType} from '../../_utils/image-type.js';
import type {ImageBands} from '../../_utils/image-bands.js';
import type {ImageUnscale} from '../../_utils/image-unscale.js';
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

export type ParticleSimulationProps = {
  numParticles: number;
  maxAge: number;
};

export type ParticleSimulationInputs = {
  imageTexture: Texture;
  imageTexture2: Texture;
  imageSmoothing: number;
  imageInterpolation: ImageInterpolation;
  imageWeight: number;
  imageType: ImageType;
  imageBands: ImageBands;
  imageUnscale: ImageUnscale;
  imageMinValue: number | null;
  imageMaxValue: number | null;
  bounds: BitmapBoundingBox;

  paletteTexture: Texture;
  paletteBounds?: [number, number];
  paletteColor: Color | null;

  viewportGlobe: boolean;
  viewportGlobeCenter?: [number, number];
  viewportGlobeRadius?: number;
  viewportBounds?: [number, number, number, number];
  viewportZoomChangeFactor: number;

  speedFactor: number;
  time: number;
  seed: number;
};

export type ParticleSimulationBuffers = Readonly<{
  positions: Buffer;
  positions64Low: Buffer;
  colors: Buffer;
}>;

/**
 * Owns particle buffers and updates them on GPU.
 *
 * buffer layout:
 * |          age0             |          age1             |          age2             |...|          age(N-1)         |
 * |pos0,pos1,pos2,...,pos(N-1)|pos0,pos1,pos2,...,pos(N-1)|pos0,pos1,pos2,...,pos(N-1)|...|pos0,pos1,pos2,...,pos(N-1)|
 */
export class ParticleSimulation {
  readonly numParticles: number; // rounded, can differ from the requested number
  readonly maxAge: number;
  readonly numInstances: number;

  private _device: Device;
  private _source: ParticleSimulationBuffers;
  private _target: ParticleSimulationBuffers;
  private _transform: BufferTransform;

  constructor(device: Device, {numParticles, maxAge}: ParticleSimulationProps) {
    // ensure numParticles is a multiple of 4 to optimize GPU buffer alignment while copying
    // (numParticles * Float32Array.BYTES_PER_ELEMENT) or (numAgedInstances * Float32Array.BYTES_PER_ELEMENT) is a multiple of 16 bytes
    this.numParticles = Math.max(4, Math.floor(numParticles / 4) * 4);
    this.maxAge = maxAge;
    this.numInstances = this.numParticles * this.maxAge;

    this._device = device;
    this._source = this._createBuffers();
    this._target = this._createBuffers();

    // setup transform feedback for particles age0
    this._transform = new BufferTransform(device, {
      vs: updateVs,
      modules: [bitmapModule, rasterModule, paletteModule, particleModule],
      vertexCount: this.numParticles,

      attributes: {
        [SOURCE_POSITION]: this._source.positions,
        [SOURCE_POSITION_64LOW]: this._source.positions64Low,
      },
      bufferLayout: [
        {name: SOURCE_POSITION, format: 'float32x2'},
        {name: SOURCE_POSITION_64LOW, format: 'float32x2'},
      ],

      feedbackBuffers: {
        [TARGET_POSITION]: this._target.positions,
        [TARGET_POSITION_64LOW]: this._target.positions64Low,
        [TARGET_COLOR]: this._target.colors,
      },
      varyings: [TARGET_POSITION, TARGET_POSITION_64LOW, TARGET_COLOR],
    });
  }

  /** Buffers after the last step. They are swapped by each step, don't keep them. */
  get currentBuffers(): ParticleSimulationBuffers {
    return this._source;
  }

  /** Buffers before the last step, to connect lines with. They are swapped by each step, don't keep them. */
  get previousBuffers(): ParticleSimulationBuffers {
    return this._target;
  }

  step(inputs: ParticleSimulationInputs): void {
    const {imageTexture, imageTexture2, imageSmoothing, imageInterpolation, imageWeight, imageType, imageBands, imageUnscale, imageMinValue, imageMaxValue, bounds, paletteTexture, paletteBounds, paletteColor, viewportGlobe, viewportGlobeCenter, viewportGlobeRadius, viewportBounds, viewportZoomChangeFactor, speedFactor, time, seed} = inputs;

    // copy→TF order (instead of TF→copy) avoids bad performance on Xclipse GPU (Samsung S23 FE, S24 Plus)
    this._copyAgedParticles();

    // update particle positions and colors age0
    this._transform.model.shaderInputs.setProps({
      bitmap2: {
        viewportGlobe, bounds, _imageCoordinateSystem: 'lnglat',
      } satisfies BitmapModuleProps,
      raster: {
        imageTexture, imageTexture2, imageSmoothing, imageInterpolation, imageWeight, imageType, imageBands, imageUnscale, imageMinValue, imageMaxValue,
      } satisfies RasterModuleProps,
      palette: {
        paletteTexture, paletteBounds, paletteColor,
      } satisfies PaletteModuleProps,
      particle: {
        viewportGlobe, viewportGlobeCenter, viewportGlobeRadius, viewportBounds, viewportZoomChangeFactor,
        numParticles: this.numParticles, maxAge: this.maxAge, speedFactor,
        time, seed,
      } satisfies ParticleModuleProps,
    });
    this._transform.run({
      clearColor: false,
      clearDepth: false,
      clearStencil: false,
      depthReadOnly: true,
      stencilReadOnly: true,
    });

    this._swapBuffers();

    // debug logging position buffer content
    // console.log(
    //   new Float32Array(this._target.positions.readSyncWebGL().slice(0, 4 * Float32Array.BYTES_PER_ELEMENT * 2).buffer),
    //   new Float32Array(this._source.positions.readSyncWebGL().slice(0, 4 * Float32Array.BYTES_PER_ELEMENT * 2).buffer),
    //   new Float32Array(this._target.positions64Low.readSyncWebGL().slice(0, 4 * Float32Array.BYTES_PER_ELEMENT * 2).buffer),
    //   new Float32Array(this._source.positions64Low.readSyncWebGL().slice(0, 4 * Float32Array.BYTES_PER_ELEMENT * 2).buffer),
    //   new Uint8Array(this._target.colors.readSyncWebGL().slice(0, 4 * Uint8Array.BYTES_PER_ELEMENT * 4).buffer),
    //   new Uint8Array(this._source.colors.readSyncWebGL().slice(0, 4 * Uint8Array.BYTES_PER_ELEMENT * 4).buffer)
    // );
  }

  clear(): void {
    this._source.positions.write(new Float32Array(this.numInstances * 2));
    this._source.positions64Low.write(new Float32Array(this.numInstances * 2));
    this._source.colors.write(new Uint8Array(this.numInstances * 4));
    this._target.positions.write(new Float32Array(this.numInstances * 2));
    this._target.positions64Low.write(new Float32Array(this.numInstances * 2));
    this._target.colors.write(new Uint8Array(this.numInstances * 4));
  }

  destroy(): void {
    this._source.positions.destroy();
    this._source.positions64Low.destroy();
    this._source.colors.destroy();
    this._target.positions.destroy();
    this._target.positions64Low.destroy();
    this._target.colors.destroy();
    this._transform.destroy();
  }

  private _createBuffers(): ParticleSimulationBuffers {
    return {
      positions: this._device.createBuffer(new Float32Array(this.numInstances * 2)),
      positions64Low: this._device.createBuffer(new Float32Array(this.numInstances * 2)),
      colors: this._device.createBuffer(new Uint8Array(this.numInstances * 4)),
    };
  }

  /**
   * Copies age0-age(N-2) of source buffers to age1-age(N-1) of target buffers.
   * Needs separate buffers, because read and write regions overlap.
   */
  private _copyAgedParticles(): void {
    const numAgedInstances = this.numParticles * (this.maxAge - 1);
    const commandEncoder = this._device.createCommandEncoder();

    commandEncoder.copyBufferToBuffer({
      sourceBuffer: this._source.positions,
      sourceOffset: 0,
      destinationBuffer: this._target.positions,
      destinationOffset: this.numParticles * Float32Array.BYTES_PER_ELEMENT * 2,
      size: numAgedInstances * Float32Array.BYTES_PER_ELEMENT * 2,
    });
    commandEncoder.copyBufferToBuffer({
      sourceBuffer: this._source.positions64Low,
      sourceOffset: 0,
      destinationBuffer: this._target.positions64Low,
      destinationOffset: this.numParticles * Float32Array.BYTES_PER_ELEMENT * 2,
      size: numAgedInstances * Float32Array.BYTES_PER_ELEMENT * 2,
    });
    commandEncoder.copyBufferToBuffer({
      sourceBuffer: this._source.colors,
      sourceOffset: 0,
      destinationBuffer: this._target.colors,
      destinationOffset: this.numParticles * Uint8Array.BYTES_PER_ELEMENT * 4,
      size: numAgedInstances * Uint8Array.BYTES_PER_ELEMENT * 4,
    });

    const commandBuffer = commandEncoder.finish();
    this._device.submit(commandBuffer);
    commandEncoder.destroy();
  }

  // see https://github.com/visgl/luma.gl/pull/1883
  private _swapBuffers(): void {
    [this._source, this._target] = [this._target, this._source];

    this._transform.model.setAttributes({
      [SOURCE_POSITION]: this._source.positions,
      [SOURCE_POSITION_64LOW]: this._source.positions64Low,
    });
    this._transform.transformFeedback.setBuffers({
      [TARGET_POSITION]: this._target.positions,
      [TARGET_POSITION_64LOW]: this._target.positions64Low,
      [TARGET_COLOR]: this._target.colors,
    });
  }
}
