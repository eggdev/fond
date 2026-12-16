import { color, font, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const small = 'calc(var(--spacing) * 3.5)';
const caption = space[3];
const radiusMd = 'calc(var(--spacing) * 1.6)';

const row = { display: 'flex', flexDirection: 'row', alignItems: 'center' } as const;
const rule = { borderStyle: 'solid', borderColor: color.line } as const;
const muted12 = { fontSize: caption, lineHeight: space[4], color: color.fgMuted } as const;

/** Assistant setup: a header with the steps, one of three panels, and a footer with Back and Continue. */
export const blockAiSetupWizard = stylex.create({
  head: {
    paddingInline: space[5],
    paddingTop: space[5],
    paddingBottom: 0,
    borderWidth: 0,
    borderBottomWidth: 1,
    ...rule,
  },
  headRow: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space[4],
  },
  who: { ...row, gap: space[3] },
  tile: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: space[9],
    height: space[9],
    borderRadius: space[2],
  },
  title: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: space[4],
    lineHeight: space[5],
    fontWeight: weight.semibold,
    color: color.fg,
  },
  subtitle: {
    margin: 0,
    fontFamily: font.sans,
    fontSize: small,
    lineHeight: space[5],
    color: color.fgMuted,
  },
  badge: {
    flexShrink: 0,
    paddingInline: 'calc(var(--spacing) * 2.5)',
    paddingBlock: 'calc(var(--spacing) * 0.5)',
    borderRadius: radius.pill,
    fontSize: caption,
    lineHeight: space[4],
    color: color.fgMuted,
  },
  steps: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: space[5],
    margin: 0,
    marginTop: space[6],
    padding: 0,
    listStyleType: 'none',
  },
  step: { minWidth: 0 },
  track: { height: 'calc(var(--spacing) * 0.75)', borderRadius: radius.pill },
  fill: { height: 'calc(var(--spacing) * 0.75)', borderRadius: radius.pill },
  stepButton: {
    ...row,
    gap: space[2],
    marginTop: space[2],
    paddingBlock: space[1],
    paddingInline: 0,
    borderWidth: 0,
    borderRadius: radiusMd,
    backgroundColor: color.transparent,
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.25)',
    lineHeight: 'calc(var(--spacing) * 4.875)',
    fontWeight: weight.normal,
    color: color.fgMuted,
  },
  stepButtonNow: { fontWeight: weight.medium, color: color.fg },
  mark: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: space[5],
    height: space[5],
    borderRadius: radius.pill,
    fontSize: caption,
    lineHeight: space[4],
    fontWeight: weight.semibold,
    fontVariantNumeric: 'tabular-nums',
    color: color.fgMuted,
  },
  headGap: { height: space[4] },
  panel: { height: 'calc(var(--spacing) * 108)', overflowY: 'auto' },
  foot: {
    ...row,
    justifyContent: 'space-between',
    gap: space[4],
    minHeight: space[14],
    paddingInline: space[5],
    paddingBlock: space[2],
    borderWidth: 0,
    borderTopWidth: 1,
    ...rule,
  },
  status: { margin: 0, ...muted12 },
  actions: { ...row, gap: space[2] },
  backOff: { color: color.fgMuted, opacity: 0.5 },
  forwardOff: { opacity: 0.5 },
});
/** @public */
export const blockAiSetupWizardNative = {
  mark: { fontVariantNumeric: null },
  panel: { overflowY: null },
  steps: { display: null, gridTemplateColumns: null, listStyleType: null },
} as const;
