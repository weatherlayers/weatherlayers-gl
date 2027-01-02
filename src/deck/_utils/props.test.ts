import assert from 'node:assert';
import test from 'node:test';

import {ensureDefaultProps} from './props.js';

interface Props {
  bounds: number[];
  imageBleed: number;
  imageBands: number[] | null;
  visible: boolean;
}

const BOUNDS = [-180, -90, 180, 90];

const defaultProps = {
  bounds: {type: 'array' as const, value: BOUNDS},
  imageBleed: {type: 'number' as const, value: 0},
  imageBands: {type: 'array' as const, value: null},
  visible: true,
};

// deck.gl props have default values in the prototype
function createProps(props: Partial<Props>): Props {
  return Object.assign(Object.create({bounds: BOUNDS, imageBleed: 0, imageBands: null, visible: true}), props);
}

test('ensureDefaultProps', async t => {
  const expected = {bounds: BOUNDS, imageBleed: 0, imageBands: null, visible: true};

  await t.test('returns default values for omitted props', () => {
    assert.deepStrictEqual(ensureDefaultProps(createProps({}), defaultProps), expected);
  });

  await t.test('returns default values for undefined props', () => {
    assert.deepStrictEqual(ensureDefaultProps(createProps({bounds: undefined, imageBleed: undefined, imageBands: undefined, visible: undefined}), defaultProps), expected);
  });

  await t.test('returns provided values', () => {
    const props = {bounds: [0, 0, 1, 1], imageBleed: 1, imageBands: [2], visible: false};
    assert.deepStrictEqual(ensureDefaultProps(createProps(props), defaultProps), props);
  });
});
