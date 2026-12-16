import { color, radius, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const ixSnapCarousel = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
  },
  viewport: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: radius.surface,
    paddingBlock: space[1],
  },
  track: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  slide: {
    width: '100%',
    flexShrink: 0,
  },
  footer: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
    marginTop: space[3],
  },
  dots: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
  },
  dotButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: space[5],
    width: space[4],
    borderRadius: radius.control,
    borderWidth: 0,
    backgroundColor: color.transparent,
    padding: 0,
  },
  dotBar: {
    height: space[1],
    width: space[3],
    borderRadius: radius.pill,
    backgroundColor: color.fgMuted,
  },
  dotBarActive: {
    backgroundColor: color.accent,
  },
  controls: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  navButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: space[7],
    width: space[7],
    borderRadius: radius.control,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.surface,
    color: color.fg,
    padding: 0,
  },
  navButtonDisabled: {
    opacity: 0.4,
  },
});
