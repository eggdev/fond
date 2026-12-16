import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** The boxes of a gauge, named for the source's markup so that its layout carries over. */
export const gauge = stylex.create({
  /** A pinned arc: as wide as its svg, no wider than its parent. */
  pinned: { position: 'relative', display: 'inline-flex', maxWidth: '100%' },
  /** A fixed-width linear gauge, and the box of a responsive arc. */
  fluid: { position: 'relative', width: '100%', maxWidth: '100%' },
  /** The box of a responsive linear gauge. It may shrink below its content. */
  fluidTrack: { position: 'relative', width: '100%', minWidth: 0, maxWidth: '100%' },
  /** The responsive linear track's own box: a thickness, and the width the parent gives. */
  trackFrame: { width: '100%', minWidth: 0 },
  /** The responsive arc's own box: 21 to 16, centered, at most 35rem wide. */
  arcFrame: { marginInline: 'auto', aspectRatio: '21 / 16', width: '100%', maxWidth: '35rem' },
  /** The box the page measures, and the layer over it that holds the chart. */
  measure: { position: 'relative', width: '100%', height: '100%' },
  measured: { position: 'absolute', inset: 0 },
  plot: { position: 'relative', width: '100%' },
  svg: { display: 'block', width: '100%', overflow: 'visible' },
  /** A notch grows from its own middle. `gauge-enter.ts` writes its scale and opacity. */
  notch: { transformBox: 'fill-box', transformOrigin: '50% 50%' },
  center: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  /** The label block of the layouts: a flex column in a size container, as the source's. */
  stat: {
    containerType: 'inline-size',
    width: '100%',
    height: '100%',
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  statCenter: { alignItems: 'center', justifyContent: 'center', textAlign: 'center' },
  statStart: { alignItems: 'flex-start', textAlign: 'left' },
  statMiddle: { alignItems: 'center', textAlign: 'center' },
  statEnd: { alignItems: 'flex-end', textAlign: 'right' },
  value: {
    fontSize: 'clamp(0.75rem, 22cqw, 1.875rem)',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    lineHeight: 1.5,
    minHeight: 'calc(1em + 8px)',
  },
  valueArc: { color: color.fg },
  label: {
    maxWidth: '100%',
    marginTop: 2,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: 'clamp(0.625rem, 9cqw, 0.75rem)',
    lineHeight: 1.5,
  },
  labelArc: { color: color.fgMuted },
  /** The label and the track side by side or stacked, spaced 12px or 16px, as the source's. */
  stack: { display: 'flex', width: '100%', minWidth: 0, flexDirection: 'column', gap: 12 },
  row: {
    display: 'flex',
    width: '100%',
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  crossStart: { alignItems: 'flex-start' },
  crossCenter: { alignItems: 'center' },
  crossEnd: { alignItems: 'flex-end' },
  mainStart: { justifyContent: 'flex-start' },
  mainCenter: { justifyContent: 'center' },
  mainEnd: { justifyContent: 'flex-end' },
  selfStart: { alignSelf: 'flex-start' },
  selfCenter: { alignSelf: 'center' },
  selfEnd: { alignSelf: 'flex-end' },
  shrinkNone: { flexShrink: 0 },
  grow: { minWidth: 0, flex: '1 1 0%' },
  full: { width: '100%', minWidth: 0 },
});
