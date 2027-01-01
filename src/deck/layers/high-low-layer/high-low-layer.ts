import {CompositeLayer} from '@deck.gl/core';
import type {LayerProps, DefaultProps, UpdateParameters, LayersList} from '@deck.gl/core';
import {validateImageBands} from '../../_utils/image-bands.js';
import {validateImageUnscale} from '../../_utils/image-unscale.js';
import {ensureDefaultProps} from '../../_utils/props.js';
import {HighLowCompositeLayer} from './high-low-composite-layer.js';
import type {HighLowCompositeLayerProps} from './high-low-composite-layer.js';

type _HighLowLayerProps = HighLowCompositeLayerProps;

const defaultProps: DefaultProps<HighLowLayerProps> = {
  ...HighLowCompositeLayer.defaultProps,
};

export type HighLowLayerProps = _HighLowLayerProps & LayerProps;

export class HighLowLayer<ExtraPropsT extends {} = {}> extends CompositeLayer<ExtraPropsT & Required<_HighLowLayerProps>> {
  static layerName = 'HighLowLayer';
  static defaultProps = defaultProps;
    
  declare state: CompositeLayer['state'] & {
    props?: HighLowLayerProps;
  };

  renderLayers(): LayersList {
    const {props} = this.state;
    if (!props) {
      return [];
    }

    return [
      new HighLowCompositeLayer(this.props, this.getSubLayerProps({
        id: 'composite',
      } satisfies Partial<HighLowCompositeLayerProps>)),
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