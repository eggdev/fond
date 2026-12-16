import { expect, test } from 'bun:test';

import { tabsSubtle } from '@repo/design-system/ui/styles/tabs-subtle';
import * as stylex from '@stylexjs/stylex';

/** The classes of `styles`, in order-free form. */
const classes = (...styles: ReadonlyArray<stylex.StyleXStyles>) =>
  (stylex.props(...styles).className ?? '').split(' ').toSorted();

test('a disabled style replaces the hover of the look under it, so a disabled tab never lights up', () => {
  // StyleX merges by property: the disabled color replaces the idle color whole, its hover
  // entry included. Every L1 disabled style that drops a hover (tabs, menu, select and command
  // items) relies on this.
  expect(classes(tabsSubtle.idle)).toHaveLength(2);
  expect(classes(tabsSubtle.idle, tabsSubtle.disabled)).toEqual(classes(tabsSubtle.disabled));
});
