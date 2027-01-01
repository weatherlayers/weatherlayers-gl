import {CompositeLayer} from '@deck.gl/core';
import type {LayerProps, DefaultProps, UpdateParameters, LayersList} from '@deck.gl/core';
import {validateImageBands} from '../../_utils/image-bands.js';
import {validateImageUnscale} from '../../_utils/image-unscale.js';
import {ensureDefaultProps} from '../../_utils/props.js';
import {GridCompositeLayer} from './grid-composite-layer.js';
import type {GridCompositeLayerProps} from './grid-composite-layer.js';
import {GridStyle} from './grid-style.js';

type _GridLayerProps = GridCompositeLayerProps;

const defaultProps: DefaultProps<GridLayerProps> = {
  ...GridCompositeLayer.defaultProps,
};

export type GridLayerProps = _GridLayerProps & LayerProps;

export class GridLayer<ExtraPropsT extends {} = {}> extends CompositeLayer<ExtraPropsT & Required<_GridLayerProps>> {
  static layerName = 'GridLayer';
  static defaultProps = defaultProps;
    
  declare state: CompositeLayer['state'] & {
    props?: GridLayerProps;
  };

  renderLayers(): LayersList {
    const {props} = this.state;
    if (!props) {
      return [];
    }

    return [
      new GridCompositeLayer(this.props, this.getSubLayerProps({
        id: 'composite',
      } satisfies Partial<GridCompositeLayerProps>)),
    ];
  }

  updateState(params: UpdateParameters<this>): void {
    const {image} = params.props;
    const {imageType, imageBands, imageUnscale} = ensureDefaultProps(params.props, defaultProps);

    super.updateState(params);

    validateImageUnscale(image, imageUnscale);
    validateImageBands(image, imageType, imageBands);

    this.setState({props: params.props});
  }
}

export {GridStyle};