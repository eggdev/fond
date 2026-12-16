import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const avatarGroup = stylex.create({
  root: { display: 'flex', flexDirection: 'row' },
  overlap: { marginLeft: 'calc(var(--spacing) * -2)' },
  sm: { width: space[6], height: space[6], fontSize: space[3] },
  md: { width: space[8], height: space[8], fontSize: space[3] },
  lg: { width: space[10], height: space[10], fontSize: 'calc(var(--spacing) * 3.5)' },
  ring: { boxShadow: 'var(--shadow-status-ring)' },
  overflow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'var(--radius-pill)',
    backgroundColor: color.press,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontWeight: weight.medium,
  },
});

/** @public */
export const avatarGroupNative = { ring: { boxShadow: null } } as const;
