import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const text12 = 'calc(var(--spacing) * 3)';
const text14 = 'calc(var(--spacing) * 3.5)';
const text48 = 'calc(var(--spacing) * 12)';
const gap1p5 = 'calc(var(--spacing) * 1.5)';

const body = {
  margin: 0,
  fontFamily: font.sans,
  fontSize: text14,
  lineHeight: space[5],
} as const;

/** Account health: a score, a renewal date, five signals with a trend each, and a written summary. */
export const blockAccountHealth = stylex.create({
  header: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[6],
    paddingInline: space[5],
    paddingTop: space[5],
    paddingBottom: space[3],
  },
  titleBlock: { minWidth: 0, flexShrink: 1 },
  controls: { display: 'flex', flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  score: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[10],
    paddingInline: space[5],
    paddingTop: space[2],
    paddingBottom: space[3],
    borderWidth: 0,
    borderBottomWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  figure: { flexShrink: 0 },
  figureLine: { display: 'flex', flexDirection: 'row', alignItems: 'baseline', gap: space[3] },
  scoreNumber: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: text48,
    lineHeight: text48,
    fontWeight: weight.medium,
    color: color.fg,
  },
  ofHundred: { ...body, color: color.fgMuted },
  statusLine: {
    ...body,
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    marginTop: space[3],
    color: color.fg,
  },
  dot: { width: space[2], height: space[2], borderRadius: radius.pill },
  renewal: { minWidth: 0, flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  renewText: { ...body, color: color.fgMuted },
  track: { position: 'relative', marginTop: space[4], height: space[2] },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.accent },
  tick: {
    position: 'absolute',
    top: 'calc(var(--spacing) * -1)',
    width: 'calc(var(--spacing) * 0.5)',
    height: space[4],
    borderRadius: radius.pill,
    backgroundColor: color.fg,
  },
  signals: {
    paddingInline: space[5],
    paddingBlock: space[2],
    borderWidth: 0,
    borderBottomWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  signal: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  /** The web draws every signal on one 44 px line; native lets the two lines it needs set the height. */
  signalFixed: { height: space[11] },
  signalTop: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
  },
  signalSub: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingLeft: space[7],
  },
  signalLabel: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
  },
  icon: { flexShrink: 0, color: color.fgMuted },
  signalName: { ...body, flexShrink: 1, color: color.fg },
  signalValue: {
    ...body,
    width: 'calc(var(--spacing) * 28)',
    flexShrink: 0,
    textAlign: 'right',
    color: color.fg,
  },
  spark: { display: 'flex', width: 'calc(var(--spacing) * 20)', flexShrink: 0 },
  delta: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: space[1],
    width: space[16],
    flexShrink: 0,
    fontFamily: font.sans,
    fontSize: text12,
    lineHeight: space[4],
    color: color.fgMuted,
  },
  deltaText: {
    fontFamily: font.sans,
    fontSize: text12,
    lineHeight: space[4],
    color: color.fgMuted,
  },
  statusCell: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: gap1p5,
    width: space[16],
    flexShrink: 0,
    color: color.fg,
  },
  statusText: { ...body, color: color.fg },
  notes: { display: 'flex', flexDirection: 'row' },
  cell: {
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    gap: space[8],
    padding: space[5],
    minWidth: 0,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
  },
  cellRule: {
    borderWidth: 0,
    borderRightWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
  },
  summaryRow: { display: 'flex', flexDirection: 'row', alignItems: 'flex-start', gap: space[2] },
  sparkle: { flexShrink: 0, marginTop: space[1], color: color.fgMuted },
  summary: { ...body, flexShrink: 1, lineHeight: space[6], color: color.fg },
  summaryDim: { opacity: 0.5 },
  actions: { display: 'flex', flexDirection: 'row' },
  /** The source's buttons end up 36 px high with 16 px of padding: its size class wins over `h-8 px-3`. */
  action: { paddingInline: space[4] },
  nextStep: { ...body, lineHeight: space[6], fontWeight: weight.medium, color: color.fg },
  /** A task save that failed: icon and text in the error color, under the button. */
  taskError: {
    ...body,
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    marginTop: space[2],
    color: color.errorFg,
  },
});

/** Native is a narrow column: the header, the score and the notes stack, and each signal takes two lines. */
export const blockAccountHealthNative = stylex.create({
  header: { flexDirection: 'column', alignItems: 'stretch', gap: space[3] },
  score: { gap: space[6] },
  signal: {
    flexDirection: 'column',
    alignItems: 'stretch',
    height: null,
    gap: space[1],
    paddingBlock: space[2],
  },
  notes: { flexDirection: 'column' },
  cellRule: { borderRightWidth: 0, borderBottomWidth: 1 },
});

/** A dot's status role: good, watch or at risk. */
export const accountStatusDot = stylex.create({
  good: { backgroundColor: color.successFg },
  watch: { backgroundColor: color.warningFg },
  risk: { backgroundColor: color.errorFg },
});
