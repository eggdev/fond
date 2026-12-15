import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const text11 = 'calc(var(--spacing) * 2.75)';
const text12 = 'calc(var(--spacing) * 3)';
const text14 = 'calc(var(--spacing) * 3.5)';
const text24 = 'calc(var(--spacing) * 6)';
const text28 = 'calc(var(--spacing) * 7)';
const gap1p5 = 'calc(var(--spacing) * 1.5)';
/** The source's 33 rem canvas box. */
const stageHeight = 'calc(var(--spacing) * 132)';
const phoneStageHeight = 'calc(var(--spacing) * 90)';

const body = {
  margin: 0,
  fontFamily: font.sans,
  fontSize: text14,
  lineHeight: space[5],
  color: color.fgMuted,
} as const;

/** Activity terrain: a week of hourly activity as a 3D terrain, with a view picker, a figure picker and three totals. */
export const blockActivityTerrain = stylex.create({
  top: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space[6],
    paddingInline: space[5],
    paddingTop: space[5],
  },
  lead: { minWidth: 0, flexShrink: 1 },
  controls: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[4],
    paddingInline: space[6],
    paddingTop: space[5],
  },
  legend: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    margin: 0,
    fontFamily: font.sans,
    fontSize: text12,
    lineHeight: space[4],
    color: color.fgMuted,
  },
  swatch: { width: space[3], height: space[3], borderRadius: space[1] },
  stage: {
    position: 'relative',
    marginInline: space[5],
    marginTop: space[2],
    height: stageHeight,
  },
  hint: {
    position: 'absolute',
    bottom: space[1],
    left: space[1],
    margin: 0,
    fontFamily: font.sans,
    fontSize: text11,
    lineHeight: space[4],
    color: color.fgMuted,
  },
  zoom: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap1p5,
  },
  /** The source's square buttons: 36 px, an 8 px radius, the card behind them. */
  square: {
    width: space[9],
    height: space[9],
    paddingInline: 0,
    backgroundColor: color.surface,
  },
  status: {
    ...body,
    marginInline: space[5],
    marginTop: space[4],
    paddingBottom: space[4],
  },
  stats: {
    display: 'flex',
    flexDirection: 'row',
    borderWidth: 0,
    borderTopWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  stat: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    gap: space[1],
    paddingInline: space[5],
    paddingBlock: space[4],
  },
  statRule: {
    borderWidth: 0,
    borderRightWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  statRuleBelow: {
    borderWidth: 0,
    borderBottomWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  statLabel: body,
  statLine: { display: 'flex', flexDirection: 'row', alignItems: 'baseline', gap: space[2] },
  big: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text28,
    lineHeight: space[9],
    fontWeight: weight.semibold,
    color: color.fg,
  },
  mid: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text24,
    lineHeight: space[9],
    fontWeight: weight.semibold,
    color: color.fg,
  },
  delta: {
    display: 'inline-flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    margin: 0,
    fontFamily: font.sans,
    fontSize: text12,
    lineHeight: space[4],
    fontWeight: weight.medium,
  },
  statSub: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text12,
    lineHeight: space[4],
    color: color.fgMuted,
  },
});

/** Native is a narrow column: the pickers stack, the canvas is shorter and the three totals sit one above the other. */
export const blockActivityTerrainNative = stylex.create({
  top: { flexDirection: 'column', gap: space[3] },
  controls: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    gap: space[3],
  },
  stage: { height: phoneStageHeight },
  stats: { flexDirection: 'column' },
  stat: { flexGrow: 0, flexBasis: 'auto' },
});

/** The legend's swatches, fewer to more: the sequential data scale the columns use. */
export const terrainScale = stylex.create({
  s1: { backgroundColor: color.dataScale1 },
  s2: { backgroundColor: color.dataScale2 },
  s3: { backgroundColor: color.dataScale3 },
  s4: { backgroundColor: color.dataScale4 },
  s5: { backgroundColor: color.dataScale5 },
});

/** The week's change: a rise reads success, a fall error. */
export const terrainDelta = stylex.create({
  up: { color: color.successFg },
  down: { color: color.errorFg },
});
