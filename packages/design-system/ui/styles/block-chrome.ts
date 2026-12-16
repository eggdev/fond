import {
  color,
  font,
  leading,
  radius,
  size,
  space,
  text,
  weight,
} from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** The source's radii: `rounded-md` is 6.4 px, `rounded-xl` 11.2 px and `rounded-2xl` 14.4 px. */
const radiusMd = 'calc(var(--spacing) * 1.6)';
const radiusXl = 'calc(var(--spacing) * 2.8)';
const radius2xl = 'calc(var(--spacing) * 3.6)';
const text14 = 'calc(var(--spacing) * 3.5)';

/**
 * What the Effect blocks share: the card they sit in, a titled header, a
 * button with each look, the pill picker and the key chip.
 */
export const blockChrome = stylex.create({
  card: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    overflow: 'hidden',
    borderRadius: radius2xl,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    color: color.cardFg,
    fontFamily: font.sans,
  },
  header: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[6],
    paddingInline: space[5],
    paddingBlock: space[4],
    borderWidth: 0,
    borderBottomWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  headerLead: { display: 'flex', flexDirection: 'column', minWidth: 0, flexShrink: 1 },
  title: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text.body,
    lineHeight: space[6],
    fontWeight: weight.semibold,
    color: color.fg,
  },
  subtitle: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text14,
    lineHeight: space[5],
    fontWeight: weight.normal,
    color: color.fgMuted,
  },
  button: {
    display: 'inline-flex',
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    // The radius and label of Button, so a block's button matches the system's.
    borderRadius: radius.control,
    fontFamily: font.sans,
    fontSize: text.label,
    lineHeight: leading.label,
    fontWeight: weight.medium,
    // On a touch screen, at least 44px each way, as a touch target needs.
    minWidth: { default: null, '@media (pointer: coarse)': size.control },
    minHeight: { default: null, '@media (pointer: coarse)': size.control },
  },
  semibold: { fontWeight: weight.semibold },
  h8: { height: space[8], paddingInline: space[3] },
  h9: { height: space[9], paddingInline: space[3] },
  roundedLg: { borderRadius: space[2] },
  pill: { borderRadius: radius.pill },
  outline: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.transparent,
    color: color.fg,
  },
  ghost: { backgroundColor: color.transparent, color: color.fgMuted },
  ghostOnFg: { backgroundColor: color.transparent, color: color.fg },
  primary: {
    backgroundColor: color.accent,
    color: color.onAccent,
    boxShadow: 'var(--shadow-button-primary)',
  },
  secondary: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.press,
    color: color.secondaryFg,
  },
  /**
   * A control that does nothing yet: a quiet fill and muted text, which keeps
   * 6.6:1 on press. Never opacity, which drops the label under WCAG AA.
   */
  disabled: {
    backgroundColor: color.press,
    borderColor: color.line,
    color: color.fgMuted,
    boxShadow: 'none',
  },
  picker: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.pill,
  },
  pickerItem: {
    position: 'relative',
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingInline: space[4],
    paddingBlock: space[2],
    borderRadius: radiusXl,
    fontFamily: font.sans,
    fontSize: text14,
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: color.fgMuted,
    // On a touch screen, at least 44px each way, as a touch target needs.
    minWidth: { default: null, '@media (pointer: coarse)': size.control },
    minHeight: { default: null, '@media (pointer: coarse)': size.control },
  },
  pickerItemOn: { color: color.fg },
  pickerIndicator: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radiusXl,
    backgroundColor: color.bg,
    opacity: 0,
  },
  pickerIndicatorOn: { opacity: 1 },
  pickerLabel: {
    fontFamily: font.sans,
    fontSize: text14,
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: color.fgMuted,
  },
  pickerLabelOn: { color: color.fg },
  kbd: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: space[6],
    height: space[6],
    borderRadius: radiusMd,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
    fontFamily: font.mono,
    fontSize: 'calc(var(--spacing) * 3)',
    lineHeight: space[4],
    color: color.fgMuted,
  },
  divider: {
    borderWidth: 0,
    borderTopWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  mutedSmall: {
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3)',
    lineHeight: space[4],
    color: color.fgMuted,
  },
});
