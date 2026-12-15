import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixLoadingButton = stylex.create({
  root: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    position: 'relative',
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    height: space[9],
    paddingInline: space[4],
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
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonLoading: {
    borderColor: color.line,
    backgroundColor: color.surfaceRaised,
  },
  buttonSuccess: {
    borderColor: color.successFill,
    backgroundColor: color.successTint,
  },
  buttonError: {
    borderColor: color.danger,
    backgroundColor: color.errorTint,
  },
  face: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
  },
  labelIdle: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.label,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
  labelLoading: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.label,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
  labelSuccess: {
    color: color.successFg,
    fontFamily: font.sans,
    fontSize: text.label,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
  labelError: {
    color: color.errorFg,
    fontFamily: font.sans,
    fontSize: text.label,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
});
