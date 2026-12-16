import {
  color,
  font,
  radius,
  size,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixLoadMore = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
  },
  sentinel: {
    height: size.hairline,
    width: '100%',
  },
  control: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    width: '100%',
    minHeight: space[10],
    paddingInline: space[3],
    paddingBlock: space[2],
    borderRadius: radius.control,
    borderWidth: size.hairline,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  controlStatus: {
    borderColor: color.transparent,
    backgroundColor: color.transparent,
  },
  label: {
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
  toneIdle: {
    color: color.fg,
  },
  toneLoading: {
    color: color.fgMuted,
  },
  toneError: {
    color: color.errorFg,
  },
  toneEnd: {
    color: color.fgMuted,
  },
  icon: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
