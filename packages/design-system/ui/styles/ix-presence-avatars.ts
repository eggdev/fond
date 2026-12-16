import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixPresenceAvatars = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
  },
  rail: {
    position: 'relative',
    flexShrink: 0,
  },
  tile: {
    position: 'absolute',
    left: 0,
    top: 0,
    padding: 'calc(var(--spacing) * 0.75)',
    borderRadius: radius.control,
    backgroundColor: color.line,
  },
  well: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    borderRadius: 'calc(var(--spacing) * 1.5)',
    backgroundColor: color.press,
  },
  initials: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontWeight: weight.medium,
  },
  image: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: '100%',
    height: '100%',
  },
  chip: {
    position: 'absolute',
    left: 0,
    top: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    borderRadius: 'calc(var(--spacing) * 1.5)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    color: color.fgMuted,
  },
  chipText: {
    color: color.fgMuted,
    fontFamily: font.mono,
    fontSize: 'calc(var(--spacing) * 2.75)',
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
});
