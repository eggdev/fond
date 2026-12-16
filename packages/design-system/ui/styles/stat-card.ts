import { color, radius, shadow, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const statCard = stylex.create({
  root: {
    backgroundColor: color.surface,
    color: color.cardFg,
    borderColor: color.line,
    borderWidth: 1,
    borderStyle: 'solid',
    borderRadius: radius.control,
    boxShadow: shadow.card,
  },
  content: { padding: space[5] },
  row: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' },
  text: { display: 'flex', flexDirection: 'column', gap: space[1] },
  label: {
    color: color.fgMuted,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
  },
  value: {
    color: color.fg,
    fontSize: space[6],
    fontWeight: weight.semibold,
    fontVariantNumeric: 'tabular-nums',
    lineHeight: space[8],
    letterSpacing: 'var(--tracking-tight)',
  },
  icon: {
    display: 'flex',
    width: space[9],
    height: space[9],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 'calc(var(--spacing) * 2.5)',
    backgroundColor: color.press,
    color: color.fgMuted,
  },
  details: { display: 'flex', alignItems: 'center', gap: space[2], marginTop: space[3] },
  change: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: space[1],
    borderRadius: 'var(--radius-pill)',
    paddingBlock: 'calc(var(--spacing) * 0.5)',
    paddingInline: 'calc(var(--spacing) * 1.5)',
    fontSize: space[3],
    fontWeight: weight.medium,
    fontVariantNumeric: 'tabular-nums',
    lineHeight: space[4],
  },
  up: { backgroundColor: 'var(--trend-up-tint)', color: 'var(--trend-up)' },
  down: { backgroundColor: 'var(--trend-down-tint)', color: color.errorFg },
  neutral: { backgroundColor: color.press, color: color.fgMuted },
  description: {
    color: color.fgMuted,
    fontSize: space[3],
    fontVariantNumeric: 'tabular-nums',
    lineHeight: space[4],
  },
  valueSkeleton: {
    width: space[16],
    height: space[8],
    borderRadius: radius.control,
    backgroundColor: color.panelTint,
  },
});

/** Native overrides read by the style generator. @public */
export const statCardNative = {
  value: { letterSpacing: 'calc(var(--spacing) * -0.12)', fontVariantNumeric: null },
  change: { fontVariantNumeric: null },
  description: { fontVariantNumeric: null },
  row: { flexDirection: 'row' },
  details: { flexDirection: 'row' },
} as const;
