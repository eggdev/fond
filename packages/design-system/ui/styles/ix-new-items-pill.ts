import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixNewItemsPill = stylex.create({
  root: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 10,
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'center',
  },
  anchorTop: {
    top: space[2],
  },
  anchorBottom: {
    bottom: space[2],
  },
  button: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 1.5)',
    height: space[8],
    paddingLeft: space[2],
    paddingRight: 'calc(var(--spacing) * 2.5)',
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    color: color.fg,
  },
  icon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    color: color.fg,
  },
  label: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: space[3],
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
});
