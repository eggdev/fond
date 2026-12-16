import { color, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const layout = stylex.create({
  frame: {
    width: 'calc(var(--spacing) * 264)',
    maxWidth: '100%',
    boxSizing: 'border-box',
    padding: space[6],
    backgroundColor: color.surface,
    color: color.fg,
  },
});

/** The frame of a block demo: 1056 px wide on the surface color, as the Effect gallery draws it. */
export function blockFrame<M>(h: Html.H<M>) {
  return h.div.class(stylex.props(layout.frame).className);
}
