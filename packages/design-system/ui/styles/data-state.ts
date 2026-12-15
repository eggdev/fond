import { color, radius, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** The loading and error states that the data components share. */
export const dataState = stylex.create({
  error: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: space[3],
    width: '100%',
  },
  loading: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    width: '100%',
  },
  bar: {
    width: '100%',
    height: space[10],
    borderRadius: radius.control,
    backgroundColor: color.panelTint,
  },
});
