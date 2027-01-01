import {CompositeLayer, _deepEqual as deepEqual} from '@deck.gl/core';
import type {Position, Color, LayerProps, DefaultProps, CompositeLayerProps, UpdateParameters, LayersList, FilterContext} from '@deck.gl/core';
import {TextLayer} from '@deck.gl/layers';
import type {TextLayerProps, BitmapBoundingBox} from '@deck.gl/layers';
import {CollisionFilterExtension} from '@deck.gl/extensions';
import type {CollisionFilterExtensionProps} from '@deck.gl/extensions';
import {DEFAULT_TEXT_FORMAT_FUNCTION, DEFAULT_TEXT_FONT_FAMILY, DEFAULT_TEXT_SIZE, DEFAULT_TEXT_COLOR, DEFAULT_TEXT_OUTLINE_WIDTH, DEFAULT_TEXT_OUTLINE_COLOR, ensureDefaultProps} from '../../_utils/props.js';
import type {TextFormatFunction} from '../../_utils/props.js';
import type {TextureData} from '../../_utils/texture-data.js';
import {isRepeatBounds} from '../../_utils/bounds.js';
import {bleedImageCached} from '../../_utils/bleed.js';
import {ImageInterpolation} from '../../_utils/image-interpolation.js';
import {ImageType} from '../../_utils/image-type.js';
import {getImageBands} from '../../_utils/image-bands.js';
import type {ImageBands} from '../../_utils/image-bands.js';
import type {ImageUnscale} from '../../_utils/image-unscale.js';
import type {UnitFormat} from '../../_utils/unit-format.js';
import {randomString} from '../../_utils/random-string.js';
import {isViewportInZoomBounds} from '../../_utils/viewport.js';
import {parsePalette, type Palette, type Scale} from '../../_utils/palette.js';
import {paletteColorToGl} from '../../_utils/color.js';
import {getHighLowPoints, HighLowType} from './high-low-point.js';
import type {HighLowPointProperties} from './high-low-point.js';

const HIGH_LOW_LABEL_COLLISION_GROUP = 'high-low-label';

function getHighLowPointCollisionPriority(highLowPoint: GeoJSON.Feature<GeoJSON.Point, HighLowPointProperties>, minValue: number, maxValue: number): number {
  if (highLowPoint.properties.type === HighLowType.HIGH) {
    return Math.round((highLowPoint.properties.value - maxValue) / maxValue * 100);
  } else {
    return Math.round((minValue - highLowPoint.properties.value) / minValue * 100);
  }
}

type _HighLowCompositeLayerProps = CompositeLayerProps & {
  image: TextureData | null;
  image2: TextureData | null;
  imageBleed: number;
  imageSmoothing: number;
  imageInterpolation: ImageInterpolation;
  imageWeight: number;
  imageType: ImageType;
  imageBands: ImageBands;
  imageUnscale: ImageUnscale;
  imageMinValue: number | null;
  imageMaxValue: number | null;
  bounds: BitmapBoundingBox;
  minZoom: number | null;
  maxZoom: number | null;

  radius: number;

  unitFormat: UnitFormat | null;
  textFormatFunction: TextFormatFunction;
  textFontFamily: string;
  textSize: number;
  textColor: Color;
  textOutlineWidth: number;
  textOutlineColor: Color;
  palette: Palette | null;
}

export type HighLowCompositeLayerProps = _HighLowCompositeLayerProps & LayerProps;

const defaultProps: DefaultProps<HighLowCompositeLayerProps> = {
  image: {type: 'object', value: null}, // object instead of image to allow reading raw data
  image2: {type: 'object', value: null}, // object instead of image to allow reading raw data
  imageBleed: {type: 'number', value: 0},
  imageSmoothing: {type: 'number', value: 0},
  imageInterpolation: {type: 'object', value: ImageInterpolation.CUBIC},
  imageWeight: {type: 'number', value: 0},
  imageType: {type: 'object', value: ImageType.SCALAR},
  imageBands: {type: 'array', value: null, compare: true},
  imageUnscale: {type: 'array', value: null},
  imageMinValue: {type: 'object', value: null},
  imageMaxValue: {type: 'object', value: null},
  bounds: {type: 'array', value: [-180, -90, 180, 90], compare: true},
  minZoom: {type: 'object', value: null},
  maxZoom: {type: 'object', value: null},

  radius: {type: 'number', value: 0},

  unitFormat: {type: 'object', value: null},
  textFormatFunction: {type: 'function', value: DEFAULT_TEXT_FORMAT_FUNCTION},
  textFontFamily: {type: 'object', value: DEFAULT_TEXT_FONT_FAMILY},
  textSize: {type: 'number', value: DEFAULT_TEXT_SIZE},
  textColor: {type: 'color', value: DEFAULT_TEXT_COLOR},
  textOutlineWidth: {type: 'number', value: DEFAULT_TEXT_OUTLINE_WIDTH},
  textOutlineColor: {type: 'color', value: DEFAULT_TEXT_OUTLINE_COLOR},
  palette: {type: 'object', value: null},
};

export class HighLowCompositeLayer<ExtraPropsT extends {} = {}> extends CompositeLayer<ExtraPropsT & Required<_HighLowCompositeLayerProps>> {
  static layerName = 'HighLowCompositeLayer';
  static defaultProps = defaultProps;

  declare state: CompositeLayer['state'] & {
    props?: HighLowCompositeLayerProps;
    paletteScale?: Scale;
    positions?: GeoJSON.Position[];
    points?: GeoJSON.Feature<GeoJSON.Point, HighLowPointProperties>[];
    minValue?: number;
    maxValue?: number;
  };

  renderLayers(): LayersList {
    const {props, points, minValue, maxValue} = this.state;
    if (!props || !points || typeof minValue !== 'number' || typeof maxValue !== 'number') {
      return [];
    }

    const {unitFormat, textFormatFunction, textFontFamily, textSize, textColor, textOutlineWidth, textOutlineColor} = ensureDefaultProps(props, defaultProps);
    const {paletteScale} = this.state;

    return [
      new TextLayer(this.getSubLayerProps({
        id: 'type',
        data: points,
        getPixelOffset: [0, -(textSize * 1.2) / 2],
        getPosition: d => d.geometry.coordinates as [number, number] as Position,
        getText: d => d.properties.type,
        getSize: textSize * 1.2,
        getColor: d => paletteScale ? paletteColorToGl(paletteScale(d.properties.value).rgba()) : textColor,
        outlineWidth: textOutlineWidth,
        outlineColor: textOutlineColor,
        fontFamily: textFontFamily,
        fontSettings: {sdf: true},
        billboard: false,

        extensions: [new CollisionFilterExtension()],
        collisionEnabled: true,
        collisionGroup: HIGH_LOW_LABEL_COLLISION_GROUP,
        collisionTestProps: {sizeScale: 5},
        getCollisionPriority: (d: GeoJSON.Feature<GeoJSON.Point, HighLowPointProperties>) => getHighLowPointCollisionPriority(d, minValue, maxValue),
        parameters: {
          depthCompare: 'always', // disable depth test to avoid conflict with Maplibre globe depth buffer, see https://github.com/visgl/deck.gl/issues/9357
          ...this.props.parameters,
        },
      } satisfies TextLayerProps<GeoJSON.Feature<GeoJSON.Point, HighLowPointProperties>> & CollisionFilterExtensionProps<GeoJSON.Feature<GeoJSON.Point, HighLowPointProperties>>)),
      new TextLayer(this.getSubLayerProps({
        id: 'value',
        data: points,
        getPixelOffset: [0, (textSize * 1.2) / 2],
        getPosition: d => d.geometry.coordinates as [number, number] as Position,
        getText: d => textFormatFunction(d.properties.value, unitFormat),
        getSize: textSize,
        getColor: d => paletteScale ? paletteColorToGl(paletteScale(d.properties.value).rgba()) : textColor,
        outlineWidth: textOutlineWidth,
        outlineColor: textOutlineColor,
        fontFamily: textFontFamily,
        fontSettings: {sdf: true},
        billboard: false,
        
        extensions: [new CollisionFilterExtension()],
        collisionEnabled: true,
        collisionGroup: HIGH_LOW_LABEL_COLLISION_GROUP,
        collisionTestProps: {sizeScale: 5},
        getCollisionPriority: (d: GeoJSON.Feature<GeoJSON.Point, HighLowPointProperties>) => getHighLowPointCollisionPriority(d, minValue, maxValue),
        parameters: {
          depthCompare: 'always', // disable depth test to avoid conflict with Maplibre globe depth buffer, see https://github.com/visgl/deck.gl/issues/9357
          ...this.props.parameters,
        },
      } satisfies TextLayerProps<GeoJSON.Feature<GeoJSON.Point, HighLowPointProperties>> & CollisionFilterExtensionProps<GeoJSON.Feature<GeoJSON.Point, HighLowPointProperties>>)),
    ];
  }

  filterSubLayer(params: FilterContext): boolean {
    const {viewport} = params;
    const {minZoom, maxZoom} = ensureDefaultProps(this.props, defaultProps);
    return isViewportInZoomBounds(viewport, minZoom, maxZoom);
  }

  updateState(params: UpdateParameters<this>): void {
    const {image, image2, imageBleed, imageSmoothing, imageInterpolation, imageWeight, imageType, imageBands, imageUnscale, imageMinValue, imageMaxValue, bounds, radius, unitFormat, textFormatFunction, textFontFamily, textSize, textColor, textOutlineWidth, textOutlineColor, palette, visible} = params.props;

    super.updateState(params);

    if (!radius || !visible) {
      this.setState({
        points: undefined,
        minValue: undefined,
        maxValue: undefined,
      });
      return;
    }

    if (
      image !== params.oldProps.image ||
      image2 !== params.oldProps.image2 ||
      imageBleed !== params.oldProps.imageBleed ||
      imageSmoothing !== params.oldProps.imageSmoothing ||
      imageInterpolation !== params.oldProps.imageInterpolation ||
      imageWeight !== params.oldProps.imageWeight ||
      imageType !== params.oldProps.imageType ||
      !deepEqual(imageBands, params.oldProps.imageBands, 1) ||
      imageUnscale !== params.oldProps.imageUnscale ||
      imageMinValue !== params.oldProps.imageMinValue ||
      imageMaxValue !== params.oldProps.imageMaxValue ||
      !deepEqual(bounds, params.oldProps.bounds, 1) ||
      radius !== params.oldProps.radius ||
      visible !== params.oldProps.visible
    ) {
      this._updateFeatures();
    }

    if (palette !== params.oldProps.palette) {
      this._updatePalette();
    }

    if (
      unitFormat !== params.oldProps.unitFormat ||
      textFormatFunction !== params.oldProps.textFormatFunction ||
      textFontFamily !== params.oldProps.textFontFamily ||
      textSize !== params.oldProps.textSize ||
      textColor !== params.oldProps.textColor ||
      textOutlineWidth !== params.oldProps.textOutlineWidth ||
      textOutlineColor !== params.oldProps.textOutlineColor
    ) {
      this._redrawVisibleFeatures();
    }

    this.setState({props: params.props});
  }

  private async _updateFeatures(): Promise<void> {
    const {image, image2, imageBleed, imageSmoothing, imageInterpolation, imageType, imageBands, imageUnscale, imageMinValue, imageMaxValue, imageWeight, bounds, radius} = ensureDefaultProps(this.props, defaultProps);
    if (!image) {
      return;
    }

    const requestId = randomString();
    this.state.requestId = requestId;

    const repeat = isRepeatBounds(bounds as GeoJSON.BBox);
    const nodataBand = getImageBands(imageType, imageBands)[0];
    const imageProperties = {
      image: bleedImageCached(image, imageBleed, repeat, nodataBand),
      image2: image2 ? bleedImageCached(image2, imageBleed, repeat, nodataBand) : null,
      imageSmoothing, imageInterpolation, imageWeight, imageType, imageBands, imageUnscale, imageMinValue, imageMaxValue,
    };
    const points = (await getHighLowPoints(imageProperties, bounds as GeoJSON.BBox, radius)).features;

    // discard displaying obsolete points
    if (this.state.requestId !== requestId) {
      return;
    }

    const values = points.map(highLowPoint => highLowPoint.properties.value);
    const minValue = Math.min(...values);
    const maxValue = Math.max(...values);

    this.setState({points, minValue, maxValue});
  }

  private _updatePalette(): void {
    const {palette} = ensureDefaultProps(this.props, defaultProps);
    if (!palette) {
      this.setState({paletteScale: undefined});

      this._redrawVisibleFeatures();
      return;
    }

    const paletteScale = parsePalette(palette);

    this.setState({paletteScale});

    this._redrawVisibleFeatures();
  }

  private _redrawVisibleFeatures(): void {
    this.setState({points: Array.isArray(this.state.points) ? Array.from(this.state.points) : this.state.points});
  }
}