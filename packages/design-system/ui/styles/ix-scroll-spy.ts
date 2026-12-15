import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixScrollSpy = stylex.create({
  nav: {
    width: '100%',
  },
  track: {
    display: 'flex',
    flexDirection: 'row',
    borderRadius: radius.surface,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    padding: space[1],
  },
  list: {
    display: 'flex',
    flexDirection: 'row',
    gap: space[1],
    flexGrow: 1,
    margin: 0,
    padding: 0,
  },
  item: {
    position: 'relative',
    flexGrow: 1,
    flexShrink: 0,
  },
  thumb: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.control,
    backgroundColor: color.accent,
  },
  link: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: space[7],
    paddingInline: 'calc(var(--spacing) * 2.5)',
    borderRadius: radius.control,
  },
  label: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.normal,
    lineHeight: space[4],
  },
  labelActive: {
    color: color.onAccent,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
});
