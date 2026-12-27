import type {ShaderModule} from '@luma.gl/shaders/api';
import sourceCode from './particle-module.glsl.js';

export type ParticleModuleProps = {
  viewportGlobe?: boolean;
  viewportGlobeCenter?: [number, number];
  viewportGlobeRadius?: number;
  viewportBounds?: [number, number, number, number];
  viewportZoomChangeFactor?: number;

  numParticles: number;
  maxAge: number;
  speedFactor: number;

  time: number;
  seed: number;
};

type ParticleModuleUniforms = {
  viewportGlobe: number;
  viewportGlobeCenter: [number, number];
  viewportGlobeRadius: number;
  viewportBounds: [number, number, number, number];
  viewportZoomChangeFactor: number;

  numParticles: number;
  maxAge: number;
  speedFactor: number;

  time: number;
  seed: number;
};

function getUniforms(props: Partial<ParticleModuleProps> = {}): Partial<ParticleModuleUniforms> {
  return {
    viewportGlobe: props.viewportGlobe ? 1 : 0,
    viewportGlobeCenter: props.viewportGlobeCenter ?? [0, 0],
    viewportGlobeRadius: props.viewportGlobeRadius ?? 0,
    viewportBounds: props.viewportBounds ?? [0, 0, 0, 0],
    viewportZoomChangeFactor: props.viewportZoomChangeFactor ?? 0,

    numParticles: props.numParticles,
    maxAge: props.maxAge,
    speedFactor: props.speedFactor,

    time: props.time,
    seed: props.seed,
  };
}

export const particleModule = {
  name: 'particle',
  vs: sourceCode,
  fs: sourceCode,
  uniformTypes: {
    viewportGlobe: 'f32',
    viewportGlobeCenter: 'vec2<f32>',
    viewportGlobeRadius: 'f32',
    viewportBounds: 'vec4<f32>',
    viewportZoomChangeFactor: 'f32',

    numParticles: 'f32',
    maxAge: 'f32',
    speedFactor: 'f32',

    time: 'f32',
    seed: 'f32',
  },
  getUniforms,
} as const satisfies ShaderModule<ParticleModuleProps, ParticleModuleUniforms, {}>;