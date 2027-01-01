/**
 * Float16Array may be missing in older browsers, where `instanceof Float16Array` throws an error
 *
 * see https://caniuse.com/mdn-javascript_builtins_float16array
 */
export function isFloat16Array(data: unknown): data is Float16Array {
  return typeof Float16Array !== 'undefined' && data instanceof Float16Array;
}

/**
 * Math.f16round may be missing in older browsers
 *
 * see https://caniuse.com/mdn-javascript_builtins_math_f16round
 */
export function f16round(value: number): number {
  if (typeof Math.f16round !== 'undefined') {
    return Math.f16round(value);
  }

  if (Math.abs(value) >= 65520) {
    return value > 0 ? Infinity : -Infinity;
  }

  // distance between adjacent float16 values, 10 bits of mantissa, min exponent -14
  const step = 2 ** (Math.max(Math.floor(Math.log2(Math.abs(value))), -14) - 10);
  // float64 has no precision left for anything smaller than step when added to this number
  const shift = 1.5 * 2 ** 52 * step;
  return (value + shift) - shift;
}
