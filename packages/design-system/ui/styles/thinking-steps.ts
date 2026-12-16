import { color, font, radius, size, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const thinkingSteps = stylex.create({
  list: { display: 'flex', flexDirection: 'column', gap: space[3] },
  step: { display: 'flex', flexDirection: 'row', gap: space[3], position: 'relative' },
  rail: { display: 'flex', flexDirection: 'column', alignItems: 'center' },
  dot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: space[4],
    height: space[4],
    borderRadius: radius.pill,
  },
  dotComplete: { backgroundColor: color.fg, color: color.bg },
  dotActive: { position: 'relative' },
  halo: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: space[4],
    height: space[4],
    borderRadius: radius.pill,
    backgroundColor: color.press,
  },
  core: { width: space[2], height: space[2], borderRadius: radius.pill, backgroundColor: color.fg },
  hollow: {
    width: space[2],
    height: space[2],
    borderRadius: radius.pill,
    borderWidth: size.hairline,
    borderStyle: 'solid',
    borderColor: color.lineStrong,
    backgroundColor: color.bg,
  },
  connector: {
    flexGrow: 1,
    width: size.hairline,
    marginTop: space[1],
    backgroundColor: color.line,
  },
  connectorDone: { backgroundColor: color.lineStrong },
  body: {
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 1,
    flexGrow: 1,
    gap: space[1],
    paddingBottom: space[3],
  },
  title: {
    color: color.fg,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.25)',
    fontWeight: weight.medium,
    lineHeight: space[5],
  },
  titlePending: { color: color.fgMuted },
  description: {
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: space[3],
    lineHeight: space[5],
  },
  sources: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 'calc(var(--spacing) * 1.5)',
    paddingTop: space[1],
  },
  chip: {
    paddingInline: space[2],
    paddingBlock: 'calc(var(--spacing) * 0.5)',
    borderWidth: size.hairline,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: radius.control,
    backgroundColor: color.bg,
    color: color.fgMuted,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 2.75)',
    lineHeight: space[4],
  },
});

/**
 * The halo's pulse and a step's fade-in are web only.
 * @public
 */
export const thinkingStepsNative = {
  connector: { marginTop: 'calc(var(--spacing) * 1)' },
} as const;
