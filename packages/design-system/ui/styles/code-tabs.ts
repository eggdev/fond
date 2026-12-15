import { color, radius, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const codeTabs = stylex.create({
  root: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius.surface,
    backgroundColor: color.surface,
  },
  header: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingInline: space[3],
    borderBottomWidth: 1,
    borderColor: color.line,
  },
  panel: { padding: space[4], color: color.fg, fontFamily: 'monospace', fontSize: space[3] },
});
