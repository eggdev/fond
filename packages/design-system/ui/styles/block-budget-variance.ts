import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const text12 = 'calc(var(--spacing) * 3)';
const text14 = 'calc(var(--spacing) * 3.5)';
const radiusXl = 'calc(var(--spacing) * 2.8)';
const gap1p5 = 'calc(var(--spacing) * 1.5)';
const gap2p5 = 'calc(var(--spacing) * 2.5)';
const pad3p5 = 'calc(var(--spacing) * 3.5)';
const trackHeight = 'calc(var(--spacing) * 4.5)';
const tickWidth = 'calc(var(--spacing) * 0.5)';

const body = {
  margin: 0,
  fontFamily: font.sans,
  fontSize: text14,
  lineHeight: space[5],
} as const;

const small = {
  margin: 0,
  fontFamily: font.sans,
  fontSize: text12,
  lineHeight: space[4],
} as const;

const bar = (height: string, top: string) =>
  ({
    position: 'absolute',
    top,
    height,
    borderTopLeftRadius: radius.pill,
    borderBottomLeftRadius: radius.pill,
  }) as const;

/** Budget against actual: a bar per team against its budget, with the lines of one open team below it. */
export const blockBudgetVariance = stylex.create({
  controls: { display: 'flex', flexDirection: 'row', alignItems: 'center', gap: space[3] },
  body: { paddingInline: space[5], paddingBottom: space[5], paddingTop: space[4] },
  axis: {
    position: 'relative',
    height: space[4],
    marginInline: 'calc(var(--spacing) * 3.25)',
    marginBottom: space[3],
  },
  axisLabel: { position: 'absolute', top: 0, ...small, color: color.fgMuted },
  total: {
    paddingInline: pad3p5,
    paddingBlock: space[3],
    borderRadius: radiusXl,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  teams: { display: 'flex', flexDirection: 'column', marginTop: space[3] },
  team: { borderRadius: radiusXl },
  trigger: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    paddingInline: space[4],
    paddingBlock: space[3],
    borderRadius: radiusXl,
  },
  top: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space[4],
  },
  lead: { display: 'flex', flexDirection: 'column', minWidth: 0, flexShrink: 1 },
  totalName: { ...body, fontWeight: weight.medium, color: color.fg },
  name: { ...body, color: color.fg },
  subLine: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[1],
    ...small,
    color: color.fgMuted,
  },
  figures: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end' },
  variance: { ...body, fontWeight: weight.medium },
  inkOver: { color: color.warningFg },
  inkUnder: { color: color.successFg },
  overFill: { backgroundColor: color.warningFill },
  share: {
    display: 'flex',
    flexDirection: 'row',
    gap: space[1],
    ...small,
    color: color.fgMuted,
  },
  trail: { display: 'flex', flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  chevron: { marginTop: 'calc(var(--spacing) * 0.5)', flexShrink: 0 },
  track: { position: 'relative', marginTop: gap2p5, height: trackHeight },
  fillThick: { ...bar(gap2p5, space[1]), left: 0 },
  fillThin: { ...bar(gap1p5, gap1p5), left: 0 },
  fillTotal: {
    ...bar(space[2], 'calc(var(--spacing) * 1.25)'),
    left: 0,
    backgroundColor: color.fg,
  },
  overThick: {
    ...bar(gap2p5, space[1]),
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
    borderTopRightRadius: radius.pill,
    borderBottomRightRadius: radius.pill,
  },
  overThin: {
    ...bar(gap1p5, gap1p5),
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
    borderTopRightRadius: radius.pill,
    borderBottomRightRadius: radius.pill,
  },
  overTotal: {
    ...bar(space[2], 'calc(var(--spacing) * 1.25)'),
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
    borderTopRightRadius: radius.pill,
    borderBottomRightRadius: radius.pill,
  },
  closed: { borderTopRightRadius: radius.pill, borderBottomRightRadius: radius.pill },
  tick: {
    position: 'absolute',
    top: 0,
    height: trackHeight,
    width: tickWidth,
    marginLeft: 'calc(var(--spacing) * -0.25)',
    borderRadius: radius.pill,
    backgroundColor: color.fg,
  },
  lines: {
    display: 'flex',
    flexDirection: 'column',
    marginLeft: space[6],
    marginTop: space[1],
    paddingBottom: space[1],
    borderWidth: 0,
    borderLeftWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  line: { paddingInline: space[6], paddingBottom: gap1p5, paddingTop: space[2] },
});

/** What native does differently: the period picker sits under the title instead of beside it. */
export const blockBudgetVarianceNative = stylex.create({
  head: { flexDirection: 'column', alignItems: 'stretch', gap: space[3] },
  controls: { justifyContent: 'flex-start' },
});
