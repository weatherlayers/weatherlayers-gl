import assert from 'node:assert';
import test from 'node:test';
import {writeArrayBuffer} from 'geotiff';

import {loadTextureData} from './texture-data.js';

const N = NaN;

async function createGeotiffUrl(data: Float16Array | Float32Array, nodata: number): Promise<string> {
  const isFloat16 = data instanceof Float16Array;
  // geotiff.js doesn't write Float16Array, write the same bytes as Uint16Array
  const buffer = await writeArrayBuffer(isFloat16 ? new Uint16Array(data.buffer) : data, {
    width: data.length,
    height: 1,
    BitsPerSample: [isFloat16 ? 16 : 32],
    SampleFormat: [3],
    GDAL_NODATA: `${nodata}`,
  });
  return `data:image/tiff;base64,${Buffer.from(buffer as ArrayBuffer).toString('base64')}`;
}

test('loadTextureData', async t => {
  await t.test('loads float32 GeoTIFF', async () => {
    const url = await createGeotiffUrl(new Float32Array([1.5, -9999, 1000]), -9999);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.ok(data instanceof Float32Array);
    assert.deepStrictEqual([...data], [1.5, N, 1000]);
    assert.deepStrictEqual([width, height], [3, 1]);
  });

  await t.test('loads float16 GeoTIFF, nodata is rounded', async () => {
    const url = await createGeotiffUrl(new Float16Array([1.5, -9999, 1000]), -9999);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.ok(data instanceof Float16Array);
    assert.deepStrictEqual([...data], [1.5, N, 1000]);
    assert.deepStrictEqual([width, height], [3, 1]);
  });

  await t.test('loads float16 GeoTIFF as float32 without Float16Array', async () => {
    const url = await createGeotiffUrl(new Float16Array([1.5, -9999, 1000]), -9999);
    const NativeFloat16Array = globalThis.Float16Array;
    globalThis.Float16Array = undefined as unknown as typeof Float16Array;
    try {
      const {data} = await loadTextureData(url, {cache: false});
      assert.ok(data instanceof Float32Array);
      assert.deepStrictEqual([...data], [1.5, N, 1000]);
    } finally {
      globalThis.Float16Array = NativeFloat16Array;
    }
  });
});
