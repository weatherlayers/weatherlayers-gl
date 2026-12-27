import type {Texture} from '@luma.gl/core';
import type {ShaderModule} from '@luma.gl/shaders/api';
import type {Color} from '@deck.gl/core';
import {deckColorToGl} from '../../_utils/color.js';
import sourceCode from './palette-module.glsl.js';

export type PaletteModuleProps = {
  paletteTexture?: Texture;
  paletteBounds?: [number, number];
  paletteColor?: Color | null;
};

type PaletteModuleUniforms = {
  paletteBounds: [number, number];
  paletteColor: [number, number, number, number];
};

type PaletteModuleBindings = {
  paletteTexture: Texture;
};

function getUniforms(props: Partial<PaletteModuleProps> = {}): Partial<PaletteModuleUniforms & PaletteModuleBindings> {
  return {
    paletteTexture: props.paletteTexture,
    paletteBounds: props.paletteBounds ?? [0, 0],
    paletteColor: props.paletteColor ? deckColorToGl(props.paletteColor) : [0, 0, 0, 0],
  };
}

export const paletteModule = {
  name: 'palette',
  vs: sourceCode,
  fs: sourceCode,
  uniformTypes: {
    paletteBounds: 'vec2<f32>',
    paletteColor: 'vec4<f32>',
  },
  getUniforms,
} as const satisfies ShaderModule<PaletteModuleProps, PaletteModuleUniforms, PaletteModuleBindings>;