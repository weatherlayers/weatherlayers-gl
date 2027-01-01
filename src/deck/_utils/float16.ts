/**
 * Float16Array may be missing in older browsers, where `instanceof Float16Array` throws an error
 *
 * see https://caniuse.com/mdn-javascript_builtins_float16array
 */
export function isFloat16Array(data: unknown): data is Float16Array {
  return typeof Float16Array !== 'undefined' && data instanceof Float16Array;
}
