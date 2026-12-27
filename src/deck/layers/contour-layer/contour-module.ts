import type {ShaderModule} from '@luma.gl/shaders/api';
import {sourceCode} from './contour-module.glsl.js';

export type ContourModuleProps = {
  interval: number;
  majorInterval: number;
  width: number;
};

type ContourModuleUniforms = {[key: string]: any};

function getUniforms(props: Partial<ContourModuleProps> = {}): ContourModuleUniforms {
  return {
    interval: props.interval,
    majorInterval: props.majorInterval,
    width: props.width,
  };
}

export const contourModule = {
  name: 'contour',
  vs: sourceCode,
  fs: sourceCode,
  uniformTypes: {
    interval: 'f32',
    majorInterval: 'f32',
    width: 'f32',
  },
  getUniforms,
} as const satisfies ShaderModule<ContourModuleProps, ContourModuleUniforms>;