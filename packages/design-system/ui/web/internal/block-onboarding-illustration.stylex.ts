import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';

export const blockOnboardingIllustrationWeb = stylex.create({
  card: {
    marginInline: 'auto',
    width: '100%',
    maxWidth: '28rem',
  },
  stage: {
    position: 'relative',
    isolation: 'isolate',
    borderBottomWidth: '1px',
    borderBottomStyle: 'solid',
    borderBottomColor: color.line,
    backgroundColor: color.surfaceRaised,
    paddingInline: space[5],
    paddingTop: space[10],
    paddingBottom: space[4],
  },
  skipBtn: {
    position: 'absolute',
    top: space[2],
    right: space[2],
  },
  svg: {
    display: 'block',
    width: '100%',
    height: '10rem',
  },
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: space[5],
    padding: space[5],
  },
  copyWrap: {
    minHeight: '6rem',
  },
  copyInner: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  stepLabel: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3)',
    lineHeight: space[4],
    color: color.fgMuted,
  },
  title: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: '1.125rem',
    lineHeight: space[7],
    fontWeight: weight.semibold,
    color: color.fg,
  },
  description: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    color: color.fgMuted,
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[3],
  },
  dots: {
    display: 'flex',
    alignItems: 'center',
    gap: space[1],
  },
  dotBtn: {
    position: 'relative',
    width: space[6],
    height: space[6],
    padding: 0,
  },
  dotPill: {
    height: '6px',
    width: '6px',
    borderRadius: radius.pill,
    backgroundColor: color.lineStrong,
    transitionProperty: { default: 'width, background-color', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
  },
  dotPillActive: {
    width: space[4],
    backgroundColor: color.accent,
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: space[2],
  },
});
