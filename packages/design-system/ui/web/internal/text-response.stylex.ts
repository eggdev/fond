import { radius, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** Web only: the browser's default margins and bullets give way to the answer's own gaps. */
export const textResponseWeb = stylex.create({
  reset: { margin: 0 },
  list: {
    margin: 0,
    paddingInlineStart: space[5],
    display: 'flex',
    flexDirection: 'column',
    gap: space[1],
  },
  code: {
    paddingInline: space[1],
    paddingBlock: 'calc(var(--spacing) * 0.25)',
    borderRadius: radius.control,
  },
});
