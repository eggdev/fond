import {
  color,
  font,
  radius,
  shadow,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/*
 * Sonner's toast as its stylesheet draws it with `data-styled="true"`: a
 * 356 point card with a 16 point padding, a 13 point label and a 12 point
 * button. The card is white with dark text in both appearance modes, as in the
 * library's light theme, so it takes `on-accent` for the surface and `bg` for
 * the text. The stack, the transitions and the spinner are web only; they live
 * in `web/internal/sonner-motion.stylex.ts`.
 */
export const sonner = stylex.create({
  toast: {
    width: 'calc(var(--spacing) * 89)',
    display: 'flex',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 1.5)',
    padding: space[4],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.fg,
    borderRadius: radius.control,
    backgroundColor: color.onAccent,
    color: color.bg,
    boxShadow: shadow.raised,
    fontFamily: font.sans,
    fontSize: text.caption,
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'calc(var(--spacing) * 0.5)',
    flexGrow: 1,
    minWidth: 0,
  },
  title: {
    fontWeight: weight.medium,
    lineHeight: 'calc(var(--spacing) * 4.875)',
  },
  /** The library's description gray (#3f3f3f) is `bg` at three quarters of full strength. */
  description: {
    fontWeight: weight.normal,
    lineHeight: 'calc(var(--spacing) * 4.55)',
    opacity: 0.77,
  },
  icon: {
    display: 'flex',
    position: 'relative',
    height: space[4],
    width: space[4],
    justifyContent: 'flex-start',
    alignItems: 'center',
    flexShrink: 0,
    marginLeft: 'calc(var(--spacing) * -0.75)',
    marginRight: space[1],
  },
  iconMark: { marginLeft: 'calc(var(--spacing) * -0.25)' },
  button: {
    display: 'flex',
    alignItems: 'center',
    flexShrink: 0,
    height: space[6],
    paddingInline: space[2],
    marginLeft: 'auto',
    borderWidth: 0,
    borderRadius: space[1],
    backgroundColor: color.bg,
    color: color.onAccent,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3)',
    fontWeight: weight.medium,
    cursor: 'pointer',
  },
  /** The library's cancel button is a faint gray (8% black); `fg` is the faintest token on white. */
  cancel: { backgroundColor: color.fg, color: color.bg },
  close: {
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: space[5],
    width: space[5],
    padding: 0,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.fg,
    borderRadius: radius.pill,
    backgroundColor: color.onAccent,
    color: color.bg,
    cursor: 'pointer',
  },
  /** The colors of `richColors`, one for each type of toast. */
  success: {
    backgroundColor: color.successTint,
    borderColor: color.successFill,
    color: color.successFg,
  },
  info: { backgroundColor: color.infoTint, borderColor: color.accent, color: color.infoFg },
  warning: {
    backgroundColor: color.warningTint,
    borderColor: color.warningFill,
    color: color.warningFg,
  },
  error: { backgroundColor: color.errorTint, borderColor: color.danger, color: color.errorFg },
  invert: { backgroundColor: color.bg, borderColor: color.line, color: color.fg },
});
