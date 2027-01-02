import type {Texture} from '@luma.gl/core';
import type {ShaderModule} from '@luma.gl/shaders/api';
import type {Color} from '@deck.gl/core';
import {deckColorToGl} from '../../_utils/color.js';
import {ImageInterpolation} from '../../_utils/image-interpolation.js';
import {ImageType} from '../../_utils/image-type.js';
import {getImageTextureBands} from '../../_utils/image-bands.js';
import type {ImageBands, ImageTextureBands} from '../../_utils/image-bands.js';
import {getImageDownscaleResolution} from '../../_utils/pixel.js';
import sourceCode from './raster-module.glsl.js';

export type RasterModuleProps = {
  imageTexture: Texture;
  imageTexture2?: Texture;
  imageSmoothing?: number | null;
  imageInterpolation?: ImageInterpolation | null;
  imageWeight?: number | null;
  imageType?: ImageType | null;
  imageBands?: ImageBands;
  imageUnscale?: [number, number] | null;
  imageMinValue?: number | null;
  imageMaxValue?: number | null;
  borderEnabled?: boolean | null;
  borderWidth?: number | null;
  borderColor?: Color | null;
  gridEnabled?: boolean | null;
  gridSize?: number | null;
  gridColor?: Color | null;
};

type RasterModuleUniforms = {
  imageResolution: [number, number];
  imageDownscaleResolution: [number, number];
  imageInterpolation: number;
  imageWeight: number;
  imageType: number;
  imageTextureBands: ImageTextureBands;
  imageUnscale: [number, number];
  imageMinValue: number;
  imageMaxValue: number;
  borderEnabled: number;
  borderWidth: number;
  borderColor: [number, number, number, number];
  gridEnabled: number;
  gridSize: number;
  gridColor: [number, number, number, number];
};

type RasterModuleBindings = {
  imageTexture: Texture;
  imageTexture2: Texture;
};

function getUniforms(props: Partial<RasterModuleProps> = {}): Partial<RasterModuleUniforms & RasterModuleBindings> {
  return {
    imageTexture: props.imageTexture,
    imageTexture2: props.imageTexture2,
    imageResolution: props.imageTexture ? [props.imageTexture.width, props.imageTexture.height] : [0, 0],
    imageDownscaleResolution: props.imageTexture ? getImageDownscaleResolution(props.imageTexture.width, props.imageTexture.height, props.imageSmoothing ?? 0) : [0, 0], // smooth by downscaling resolution
    imageInterpolation: Object.values(ImageInterpolation).indexOf(props.imageInterpolation ?? ImageInterpolation.NEAREST),
    imageWeight: props.imageTexture2 !== props.imageTexture && props.imageWeight ? props.imageWeight : 0,
    imageType: Object.values(ImageType).indexOf(props.imageType ?? ImageType.SCALAR),
    imageTextureBands: getImageTextureBands(props.imageType ?? ImageType.SCALAR, props.imageBands ?? null),
    imageUnscale: props.imageUnscale ?? [0, 0],
    imageMinValue: props.imageMinValue ?? Number.MIN_SAFE_INTEGER,
    imageMaxValue: props.imageMaxValue ?? Number.MAX_SAFE_INTEGER,
    borderEnabled: props.borderEnabled ? 1 : 0,
    borderWidth: props.borderWidth ?? 0,
    borderColor: props.borderColor ? deckColorToGl(props.borderColor) : [0, 0, 0, 0],
    gridEnabled: props.gridEnabled ? 1 : 0,
    gridSize: props.gridSize ?? 0,
    gridColor: props.gridColor ? deckColorToGl(props.gridColor) : [0, 0, 0, 0],
  };
}

export const rasterModule = {
  name: 'raster',
  vs: sourceCode,
  fs: sourceCode,
  uniformTypes: {
    imageResolution: 'vec2<f32>',
    imageDownscaleResolution: 'vec2<f32>',
    imageInterpolation: 'f32',
    imageWeight: 'f32',
    imageType: 'f32',
    imageTextureBands: 'vec2<f32>',
    imageUnscale: 'vec2<f32>',
    imageMinValue: 'f32',
    imageMaxValue: 'f32',
    borderEnabled: 'f32',
    borderWidth: 'f32',
    borderColor: 'vec4<f32>',
    gridEnabled: 'f32',
    gridSize: 'f32',
    gridColor: 'vec4<f32>',
  },
  getUniforms,
} as const satisfies ShaderModule<RasterModuleProps, RasterModuleUniforms, RasterModuleBindings>;