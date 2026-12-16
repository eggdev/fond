import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixIconMorph = stylex.create({
  button: {
    display: 'flex',
    flexDirection: 'row',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    height: space[9],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
  iconOnly: {
    width: space[9],
  },
  withLabel: {
    paddingInline: space[3],
  },
  disabled: {
    opacity: 0.5,
  },
  iconFrame: {
    display: 'flex',
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
    lineHeight: space[4],
  },
});
