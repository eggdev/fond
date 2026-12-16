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

export const ixPasswordStrength = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
  },
  meter: {
    display: 'flex',
    flexDirection: 'row',
    gap: 'calc(var(--spacing) * 1.5)',
    width: '100%',
  },
  segment: {
    position: 'relative',
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    height: 'calc(var(--spacing) * 1.5)',
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: color.press,
  },
  fill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: radius.pill,
  },
  fillEmpty: {
    opacity: 0,
  },
  fillNone: {
    backgroundColor: color.fgMuted,
  },
  fillDanger: {
    backgroundColor: color.danger,
  },
  fillCaution: {
    backgroundColor: color.warningFill,
  },
  fillSafe: {
    backgroundColor: color.successFill,
  },
  meta: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
    marginTop: space[2],
    minHeight: space[5],
  },
  label: {
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
    lineHeight: leading.caption,
  },
  textNone: {
    color: color.fgMuted,
  },
  textDanger: {
    color: color.errorFg,
  },
  textCaution: {
    color: color.warningFg,
  },
  textSafe: {
    color: color.successFg,
  },
  guessable: {
    color: color.warningFg,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
  },
  rules: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'calc(var(--spacing) * 1.5)',
    marginTop: space[3],
    marginBottom: 0,
    padding: 0,
  },
  ruleRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  checkBox: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 'calc(var(--spacing) * 3.5)',
    height: 'calc(var(--spacing) * 3.5)',
    flexShrink: 0,
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.lineStrong,
    backgroundColor: color.transparent,
    color: color.onAccent,
  },
  checkBoxMet: {
    borderColor: color.successFill,
    backgroundColor: color.successFill,
  },
  ruleText: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
  },
  ruleTextMet: {
    color: color.fg,
  },
});
