import { space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const blockPriorityBadgesWeb = stylex.create({
  list: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space[2],
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
});
