import { color, font, radius, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixLogoMarquee = stylex.create({
  root: {
    position: 'relative',
    width: '100%',
    overflow: 'hidden',
    borderRadius: radius.surface,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  viewport: {
    paddingBlock: space[2],
    overflow: 'hidden',
  },
  track: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
  },
  group: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
  },
  item: {
    flexShrink: 0,
  },
  face: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    height: space[10],
    paddingInline: space[3],
    borderRadius: radius.control,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
  },
  faceLabel: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: text.caption,
    fontWeight: weight.medium,
  },
});
