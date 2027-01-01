import {CompositeLayer, _deepEqual as deepEqual} from '@deck.gl/core';
import type {LayerProps, DefaultProps, UpdateParameters, LayersList} from '@deck.gl/core';
import type {Texture} from '@luma.gl/core';
import type {TextureData} from '../../_utils/texture-data.js';
import {createTextureCached, createEmptyTextureCached} from '../../_utils/texture.js';
import {isRepeatBounds} from '../../_utils/bounds.js';
import {bleedImageCached} from '../../_utils/bleed.js';
import {getImageBands, validateImageBands} from '../../_utils/image-bands.js';
import {ensureDefaultProps} from '../../_utils/props.js';
import {RasterBitmapLayer} from './raster-bitmap-layer.js';
import type {RasterBitmapLayerProps} from './raster-bitmap-layer.js';

type _RasterLayerProps = RasterBitmapLayerProps & {
  image: TextureData | null;
  image2: TextureData | null;
  imageBleed: number;

};

export type RasterLayerProps = _RasterLayerProps & LayerProps;

const defaultProps: DefaultProps<RasterLayerProps> = {
  ...RasterBitmapLayer.defaultProps,

  imageTexture: undefined,
  imageTexture2: undefined,
  image: {type: 'object', value: null}, // object instead of image to allow reading raw data
  image2: {type: 'object', value: null}, // object instead of image to allow reading raw data
  imageBleed: {type: 'number', value: 0},

  bounds: {type: 'array', value: [-180, -90, 180, 90], compare: true},
};

export class RasterLayer<ExtraPropsT extends {} = {}> extends CompositeLayer<ExtraPropsT & Required<_RasterLayerProps>> {
  static layerName = 'RasterLayer';
  static defaultProps = defaultProps;

  declare state: CompositeLayer['state'] & {
    props?: RasterLayerProps;
    imageTexture?: Texture;
    imageTexture2?: Texture;
    positions?: GeoJSON.Position[];
  };

  renderLayers(): LayersList {
    const {device} = this.context;
    const {props, imageTexture, imageTexture2} = this.state;
    if (!props || !imageTexture) {
      return [];
    }

    return [
      new RasterBitmapLayer(this.props, this.getSubLayerProps({
        ...{
          id: 'bitmap',
          imageTexture,
          imageTexture2,
          _imageCoordinateSystem: 'lnglat',
          parameters: {
            depthCompare: 'always', // disable depth test to avoid conflict with Maplibre globe depth buffer, see https://github.com/visgl/deck.gl/issues/9357
            ...this.props.parameters,
          },
        } satisfies Partial<RasterLayerProps>,

        image: createEmptyTextureCached(device),
        image2: createEmptyTextureCached(device),
      })),
    ];
  }

  updateState(params: UpdateParameters<this>): void {
    const {image, image2, imageBleed, imageUnscale, bounds} = params.props;
    const {imageType, imageBands} = ensureDefaultProps(params.props, defaultProps);

    super.updateState(params);

    if (image && imageUnscale && !(image.data instanceof Uint8Array || image.data instanceof Uint8ClampedArray)) {
      throw new Error('imageUnscale can be applied to Uint8 data only');
    }
    validateImageBands(image, imageType, imageBands);

    if (image !== params.oldProps.image || image2 !== params.oldProps.image2 || imageBleed !== params.oldProps.imageBleed || !deepEqual(imageBands, params.oldProps.imageBands, 1)) {
      const {device} = this.context;
      const {image, image2} = this.props;
      const repeat = isRepeatBounds(bounds as GeoJSON.BBox);
      const nodataBand = getImageBands(imageType, imageBands)[0];
  
      const imageTexture = image ? createTextureCached(device, bleedImageCached(image, imageBleed, repeat, nodataBand)) : null;
      const imageTexture2 = image2 ? createTextureCached(device, bleedImageCached(image2, imageBleed, repeat, nodataBand)) : null;
  
      this.setState({imageTexture, imageTexture2});
    }

    this.setState({props: params.props});
  }
}