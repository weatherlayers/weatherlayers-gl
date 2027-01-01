import assert from 'node:assert';
import test from 'node:test';
import {writeArrayBuffer} from 'geotiff';

import {loadTextureData} from './texture-data.js';

async function createGeotiffUrl(data: Uint8Array | Float16Array | Float32Array, nodata: number | null): Promise<string> {
  const isFloat16 = data instanceof Float16Array;
  // geotiff.js doesn't write Float16Array, write the same bytes as Uint16Array
  const buffer = await writeArrayBuffer(isFloat16 ? new Uint16Array(data.buffer) : data, {
    width: data.length,
    height: 1,
    BitsPerSample: [data.BYTES_PER_ELEMENT * 8],
    SampleFormat: [data instanceof Uint8Array ? 1 : 3],
    ...(nodata != null ? {GDAL_NODATA: `${nodata}`} : {}),
  });
  return `data:image/tiff;base64,${Buffer.from(buffer as ArrayBuffer).toString('base64')}`;
}

test('loadTextureData', async t => {
  await t.test('loads scalar uint8x1 GeoTIFF', async () => {
    const url = await createGeotiffUrl(new Uint8Array([1, 0, 255]), null);
    const {data} = await loadTextureData(url, {cache: false});
    assert.deepStrictEqual([...data], [1, 0, 255]);
  });

  await t.test('loads scalar uint8x1 GeoTIFF with nodata as scalar uint8x4', async () => {
    const url = await createGeotiffUrl(new Uint8Array([1, 0, 255]), 0);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.deepStrictEqual([...data], [1, 0, 0, 255, 0, 0, 0, 0, 255, 0, 0, 255]);
    assert.deepStrictEqual([width, height], [3, 1]);
  });

  await t.test('loads scalar float16x1 GeoTIFF, nodata is rounded', async () => {
    const url = await createGeotiffUrl(new Float16Array([1.5, -9999, 1000]), -9999);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.ok(data instanceof Float16Array);
    assert.deepStrictEqual([...data], [1.5, NaN, 1000]);
    assert.deepStrictEqual([width, height], [3, 1]);
  });

  await t.test('loads scalar float16x1 GeoTIFF as scalar float32x1 without Float16Array', async () => {
    const url = await createGeotiffUrl(new Float16Array([1.5, -32768, 1000]), -32768);
    const NativeFloat16Array = globalThis.Float16Array;
    globalThis.Float16Array = undefined as unknown as typeof Float16Array;
    try {
      const {data} = await loadTextureData(url, {cache: false});
      assert.ok(data instanceof Float32Array);
      assert.deepStrictEqual([...data], [1.5, NaN, 1000]);
    } finally {
      globalThis.Float16Array = NativeFloat16Array;
    }
  });

  await t.test('loads scalar float32x1 GeoTIFF', async () => {
    const url = await createGeotiffUrl(new Float32Array([1.5, -9999, 1000]), -9999);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.ok(data instanceof Float32Array);
    assert.deepStrictEqual([...data], [1.5, NaN, 1000]);
    assert.deepStrictEqual([width, height], [3, 1]);
  });
});
