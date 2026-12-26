import type {Device} from '@luma.gl/core';

// deck.gl 10 prefers WebGPU in standalone Deck, but the custom shaders are available in GLSL only
export function ensureWebGLDevice(device: Device): void {
  if (device.type !== 'webgl') {
    throw new Error(`WeatherLayers GL requires WebGL2, but Deck uses ${device.type}. Create Deck with \`deviceProps: {type: 'webgl'}\`.`);
  }
}
