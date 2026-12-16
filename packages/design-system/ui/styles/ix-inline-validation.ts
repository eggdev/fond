import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixInlineValidation = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
  },
  label: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
    lineHeight: space[5],
  },
  fieldWrap: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 'calc(var(--spacing) * 1.5)',
  },
  input: {
    width: '100%',
    height: space[10],
    borderRadius: radius.surface,
    borderWidth: 2,
    borderStyle: 'solid',
    paddingLeft: space[3],
    paddingRight: space[9],
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: space[5],
  },
  inputIdle: {
    borderColor: color.line,
    backgroundColor: color.press,
  },
  inputFocused: {
    borderColor: color.focus,
    backgroundColor: color.surface,
  },
  inputInvalid: {
    borderColor: color.danger,
    backgroundColor: color.surface,
  },
  inputDisabled: {
    opacity: 0.5,
  },
  iconSlot: {
    position: 'absolute',
    right: space[3],
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 'calc(var(--spacing) * 3.5)',
    height: 'calc(var(--spacing) * 3.5)',
  },
  iconValid: {
    color: color.successFg,
  },
  iconInvalid: {
    color: color.errorFg,
  },
  messageWrap: {
    position: 'relative',
    marginTop: 'calc(var(--spacing) * 1.5)',
  },
  hintText: {
    margin: 0,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: space[4],
  },
  errorText: {
    margin: 0,
    color: color.errorFg,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: space[4],
  },
});
