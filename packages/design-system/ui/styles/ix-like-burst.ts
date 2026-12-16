import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixLikeBurst = stylex.create({
  root: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
  },
  button: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    height: space[9],
    paddingInline: space[3],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.label,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
  buttonLiked: {
    borderColor: color.lineStrong,
    backgroundColor: color.infoTint,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  heartBox: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 'calc(var(--spacing) * 4.5)',
    height: 'calc(var(--spacing) * 4.5)',
  },
  label: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.label,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
  count: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
  countLiked: {
    color: color.infoFg,
  },
  sparkDot: {
    position: 'absolute',
    borderRadius: radius.pill,
    backgroundColor: color.accentText,
  },
});
