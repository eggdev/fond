import { color, font, radius } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixSkeletonSwap = stylex.create({
  root: {
    position: 'relative',
    overflow: 'hidden',
    color: color.fg,
    fontFamily: font.sans,
  },
  body: {
    width: '100%',
    minWidth: 0,
  },
  skeletonOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
  },
  lines: {
    width: '100%',
  },
  lineRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
  },
  bar: {
    borderRadius: radius.control,
    backgroundColor: color.press,
  },
});
