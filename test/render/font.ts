import fontUrl from './fonts/pixel-font.woff2';

export const TEST_FONT_FAMILY = 'WeatherLayersTestFont';

/**
 * Loads the bundled font, so that text doesn't depend on fonts installed on the platform.
 * It must be loaded before rendering, otherwise text layers cache glyphs of a fallback font.
 */
export async function loadTestFont(): Promise<void> {
  const font = new FontFace(TEST_FONT_FAMILY, `url(${fontUrl})`);
  document.fonts.add(await font.load());
}
