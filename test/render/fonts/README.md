# Test font

`pixel-font.woff2` is a subset of Press Start 2P, licensed under the SIL Open Font License 1.1, see `LICENSE.txt`. It's used by render tests only. The font name is removed, because it's reserved by the license.

It's made so that glyphs are rasterized to the same pixels on macOS and Linux:

- All edges are at whole pixels in the font size used by deck.gl `TextLayer`, 64 px, so there is no antialiasing
- Glyphs are defined as color glyphs with a single layer in the text color (COLRv0). macOS makes glyphs of ordinary fonts slightly bolder
- It contains printable ASCII characters, the default character set of `TextLayer`, so that no fallback font is used

Created from [@fontsource/press-start-2p](https://www.npmjs.com/package/@fontsource/press-start-2p) 6.0.0 with fonttools 4.69.1:

```
pyftsubset press-start-2p-latin-400-normal.woff2 --unicodes=U+0020-007E --no-hinting --layout-features= --name-IDs=0,13,14 --flavor=woff2 --output-file=subset.woff2
```

```python
from fontTools.colorLib.builder import buildCOLR, buildCPAL
from fontTools.ttLib import TTFont

font = TTFont('subset.woff2')
glyphs = [name for name in font.getGlyphOrder() if font['glyf'][name].numberOfContours]
font['COLR'] = buildCOLR({name: [(name, 0xFFFF)] for name in glyphs}, version=0)
font['CPAL'] = buildCPAL([[(0, 0, 0, 1)]])
font.save('pixel-font.woff2')
```
