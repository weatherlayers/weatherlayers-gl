import type {Color, DefaultProps} from '@deck.gl/core';
import type {UnitFormat} from './unit-format.js';
import {formatValue} from './format.js';

export type TextFormatFunction = (value: number, unitFormat: UnitFormat | null | undefined) => string;

export const DEFAULT_LINE_WIDTH: number = 1;
export const DEFAULT_LINE_COLOR: Color = [255, 255, 255];
export const DEFAULT_TEXT_FONT_FAMILY: string = '"Helvetica Neue", Arial, Helvetica, sans-serif';
export const DEFAULT_TEXT_SIZE: number = 12;
export const DEFAULT_TEXT_COLOR: Color = [255, 255, 255];
export const DEFAULT_TEXT_OUTLINE_WIDTH: number = 1;
export const DEFAULT_TEXT_OUTLINE_COLOR: Color = [13, 13, 13];
export const DEFAULT_TEXT_FORMAT_FUNCTION: TextFormatFunction = formatValue;
export const DEFAULT_ICON_SIZE: number = 40;
export const DEFAULT_ICON_COLOR: Color = [255, 255, 255];

// prefer default values over provided undefined values
// see https://github.com/visgl/deck.gl/blob/24dd30dbf32e10a40df9c57f1a5e85923f1ce785/modules/core/src/lifecycle/create-props.ts#L50
// TODO: report deck.gl bug
export function ensureDefaultProps<PropsT extends {}>(props: PropsT, defaultProps: DefaultProps<PropsT>): PropsT {
  const propsInstance = {} as PropsT;
  // for..in instead of spread, omitted props are inherited from the prototype
  for (const key in props) {
    if (props[key] === undefined && key in defaultProps) {
      const defaultProp = defaultProps[key] as any;
      propsInstance[key] = defaultProp && typeof defaultProp === 'object' && 'value' in defaultProp ? defaultProp.value : defaultProp;
    } else {
      propsInstance[key] = props[key];
    }
  }
  return Object.freeze(propsInstance);
}
