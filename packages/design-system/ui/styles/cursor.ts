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

export const cursor = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: space[2],
  },
  card: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    borderRadius: radius.control,
    borderWidth: size.hairline,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    paddingInline: space[3],
    paddingBlock: space[2],
    minHeight: space[9],
  },
  text: {
    fontFamily: font.sans,
    fontSize: text.label,
    lineHeight: leading.label,
    color: color.fg,
  },
  caretDefault: {
    width: size.hairline,
    height: space[4],
    marginLeft: space[1],
    backgroundColor: color.accent,
  },
  caretBlock: {
    width: space[2],
    height: space[4],
    marginLeft: space[1],
    borderRadius: size.hairline,
    backgroundColor: color.accent,
  },
  caretUnderline: {
    width: space[2],
    height: size.hairline,
    marginLeft: space[1],
    alignSelf: 'flex-end',
    backgroundColor: color.accent,
  },
  labelRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  dot: {
    width: space[2],
    height: space[2],
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  label: {
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.caption,
    fontWeight: weight.medium,
    color: color.fgMuted,
  },
});
