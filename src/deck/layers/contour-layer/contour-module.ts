import type {ShaderModule} from '@luma.gl/shaders/api';
import sourceCode from './contour-module.glsl.js';

export type ContourModuleProps = {
  interval: number;
  majorInterval: number;
  width: number;
};

type ContourModuleUniforms = {
  interval: number;
  majorInterval: number;
  width: number;
};

function getUniforms(props: Partial<ContourModuleProps> = {}): Partial<ContourModuleUniforms> {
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
} as const satisfies ShaderModule<ContourModuleProps, ContourModuleUniforms, {}>;