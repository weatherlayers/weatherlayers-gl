import assert from 'node:assert';
import test from 'node:test';
import {writeArrayBuffer} from 'geotiff';

import {loadTextureData} from './texture-data.js';

async function createGeotiffUrl(data: Uint8Array | Float16Array | Float32Array, bandsCount: number, nodata: number | null, hasAlpha = false): Promise<string> {
  const isFloat16 = data instanceof Float16Array;
  // geotiff.js doesn't write Float16Array, write the same bytes as Uint16Array
  const buffer = await writeArrayBuffer(isFloat16 ? new Uint16Array(data.buffer) : data, {
    width: data.length / bandsCount,
    height: 1,
    SamplesPerPixel: bandsCount,
    BitsPerSample: new Array(bandsCount).fill(data.BYTES_PER_ELEMENT * 8),
    SampleFormat: new Array(bandsCount).fill(data instanceof Uint8Array ? 1 : 3),
    ...(hasAlpha ? {ExtraSamples: [2]} : {}),
    ...(nodata != null ? {GDAL_NODATA: `${nodata}`} : {}),
  });
  return `data:image/tiff;base64,${Buffer.from(buffer as ArrayBuffer).toString('base64')}`;
}

test('loadTextureData', async t => {
  await t.test('loads uint8x1 GeoTIFF', async () => {
    const url = await createGeotiffUrl(new Uint8Array([1, 0, 255]), 1, null);
    const {data} = await loadTextureData(url, {cache: false});
    assert.deepStrictEqual([...data], [1, 0, 255]);
  });

  await t.test('loads uint8x1 GeoTIFF with nodata as uint8x4', async () => {
    const url = await createGeotiffUrl(new Uint8Array([1, 0, 255]), 1, 0);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.deepStrictEqual([...data], [1, 0, 0, 255, 0, 0, 0, 0, 255, 0, 0, 255]);
    assert.deepStrictEqual([width, height], [3, 1]);
  });

  await t.test('loads uint8x2 GeoTIFF with alpha as uint8x4', async () => {
    const url = await createGeotiffUrl(new Uint8Array([1, 255, 0, 0, 0, 255]), 2, null, true);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.deepStrictEqual([...data], [1, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0, 255]);
    assert.deepStrictEqual([width, height], [3, 1]);
  });

  await t.test('loads uint8x2 GeoTIFF', async () => {
    const url = await createGeotiffUrl(new Uint8Array([1, 2, 0, 0, 255, 254]), 2, null);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.deepStrictEqual([...data], [1, 2, 0, 0, 255, 254]);
    assert.deepStrictEqual([width, height], [3, 1]);
  });

  await t.test('loads uint8x2 GeoTIFF with nodata as uint8x4', async () => {
    const url = await createGeotiffUrl(new Uint8Array([1, 2, 0, 0, 0, 254]), 2, 0);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.deepStrictEqual([...data], [1, 2, 0, 255, 0, 0, 0, 0, 0, 254, 0, 255]);
    assert.deepStrictEqual([width, height], [3, 1]);
  });

  await t.test('loads uint8x3 GeoTIFF with alpha as uint8x4', async () => {
    const url = await createGeotiffUrl(new Uint8Array([1, 2, 255, 0, 0, 0, 0, 254, 255]), 3, null, true);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.deepStrictEqual([...data], [1, 2, 0, 255, 0, 0, 0, 0, 0, 254, 0, 255]);
    assert.deepStrictEqual([width, height], [3, 1]);
  });

  await t.test('loads uint8x3 GeoTIFF', async () => {
    const url = await createGeotiffUrl(new Uint8Array([1, 2, 3, 0, 0, 0]), 3, null);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.deepStrictEqual([...data], [1, 2, 3, 0, 0, 0]);
    assert.deepStrictEqual([width, height], [2, 1]);
  });

  await t.test('loads uint8x3 GeoTIFF with nodata as uint8x4', async () => {
    const url = await createGeotiffUrl(new Uint8Array([1, 2, 3, 0, 0, 0, 0, 0, 3]), 3, 0);
    const {data} = await loadTextureData(url, {cache: false});
    assert.deepStrictEqual([...data], [1, 2, 3, 255, 0, 0, 0, 0, 0, 0, 3, 255]);
  });

  await t.test('loads float16x1 GeoTIFF, nodata is rounded', async () => {
    const url = await createGeotiffUrl(new Float16Array([1.5, -9999, 1000]), 1, -9999);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.ok(data instanceof Float16Array);
    assert.deepStrictEqual([...data], [1.5, NaN, 1000]);
    assert.deepStrictEqual([width, height], [3, 1]);
  });

  await t.test('loads float16x1 GeoTIFF as float32x1 without Float16Array', async () => {
    const url = await createGeotiffUrl(new Float16Array([1.5, -32768, 1000]), 1, -32768);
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

  await t.test('loads float32x1 GeoTIFF', async () => {
    const url = await createGeotiffUrl(new Float32Array([1.5, -9999, 1000]), 1, -9999);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.ok(data instanceof Float32Array);
    assert.deepStrictEqual([...data], [1.5, NaN, 1000]);
    assert.deepStrictEqual([width, height], [3, 1]);
  });

  await t.test('loads float32x3 GeoTIFF', async () => {
    const url = await createGeotiffUrl(new Float32Array([1, 2, 3, -9999, -9999, -9999]), 3, -9999);
    const {data, width, height} = await loadTextureData(url, {cache: false});
    assert.ok(data instanceof Float32Array);
    assert.deepStrictEqual([...data], [1, 2, 3, NaN, NaN, NaN]);
    assert.deepStrictEqual([width, height], [2, 1]);
  });
});
