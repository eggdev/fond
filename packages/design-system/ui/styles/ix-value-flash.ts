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

export const ixValueFlash = stylex.create({
  root: {
    position: 'relative',
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 1.5)',
    borderRadius: radius.control,
    paddingInline: 'calc(var(--spacing) * 1.5)',
    paddingBlock: 'calc(var(--spacing) * 0.75)',
    backgroundColor: color.transparent,
  },
  rootUp: {
    backgroundColor: color.successTint,
  },
  rootDown: {
    backgroundColor: color.errorTint,
  },
  value: {
    color: color.fg,
    fontFamily: font.mono,
    fontSize: text.label,
    fontWeight: weight.medium,
    lineHeight: leading.label,
  },
  valueUp: {
    color: color.successFg,
  },
  valueDown: {
    color: color.errorFg,
  },
  glyphBox: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: space[3],
    height: space[3],
  },
  glyphHidden: {
    opacity: 0,
  },
});
