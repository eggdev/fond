import { color, radius, size, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixHideOnScroll = stylex.create({
  card: {
    position: 'relative',
    width: '100%',
    minWidth: 0,
    overflow: 'hidden',
    borderRadius: radius.surface,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  bar: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    zIndex: 10,
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    backgroundColor: color.surface,
    paddingInline: space[3],
  },
  line: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    left: 0,
    height: size.hairline,
    backgroundColor: color.line,
  },
});
