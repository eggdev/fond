import {
  color,
  font,
  leading,
  radius,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixStreamingText = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[2],
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.body,
  },
  body: {
    position: 'relative',
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.body,
  },
  caret: {
    width: 'calc(var(--spacing) * 0.5)',
    height: space[4],
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  footer: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: space[1],
  },
  action: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: space[7],
    paddingInline: 'calc(var(--spacing) * 2.5)',
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
});
