import { color, size } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** A web list with `divided` sets the width, and each item but the last draws that line under itself. */
export const divider = stylex.defineVars({ width: '0px' });

export const itemDivider = stylex.create({
  row: {
    borderBottomWidth: { default: divider.width, ':last-child': 0 },
    borderBottomColor: color.line,
  },
});
export const dividedList = stylex.createTheme(divider, { width: size.hairline });
