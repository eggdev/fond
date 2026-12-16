import { color, font, radius, space, text } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixFloatingLabel = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
  },
  fieldWrap: {
    position: 'relative',
    paddingTop: space[5],
  },
  box: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    height: space[10],
    borderRadius: radius.surface,
    borderWidth: 2,
    borderStyle: 'solid',
  },
  boxIdle: {
    borderColor: color.line,
    backgroundColor: color.press,
  },
  boxFocused: {
    borderColor: color.focus,
    backgroundColor: color.surface,
  },
  boxInvalid: {
    borderColor: color.danger,
    backgroundColor: color.surface,
  },
  disabled: {
    opacity: 0.55,
  },
  input: {
    width: '100%',
    height: '100%',
    paddingLeft: space[3],
    paddingRight: space[3],
    paddingTop: 0,
    paddingBottom: 0,
    borderWidth: 0,
    borderRadius: radius.control,
    backgroundColor: color.transparent,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: space[5],
  },
  label: {
    position: 'absolute',
    left: space[3],
    top: space[8],
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: space[4],
  },
  labelResting: {
    color: color.fgMuted,
  },
  labelRaised: {
    color: color.fgMuted,
  },
  labelInvalid: {
    color: color.errorFg,
  },
  requiredMark: {
    marginLeft: 'calc(var(--spacing) * 0.5)',
    color: color.fgMuted,
  },
  footer: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space[3],
    marginTop: 'calc(var(--spacing) * 1.5)',
    minHeight: space[4],
  },
  hint: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    margin: 0,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: space[4],
  },
  hintInvalid: {
    color: color.errorFg,
  },
  counter: {
    flexShrink: 0,
    color: color.fgMuted,
    fontFamily: font.mono,
    fontSize: 'calc(var(--spacing) * 2.75)',
    lineHeight: space[4],
  },
});
