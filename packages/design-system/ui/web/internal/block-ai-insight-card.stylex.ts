import { shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';

/** Web only: the fades and growth of the explanation, the focus ring of the chart and the layout native has no word for. */
export const blockAiInsightCardWeb = stylex.create({
  chart: {
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': shadow.ring },
  },
  svg: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    overflow: 'visible',
    pointerEvents: 'none',
  },
  /** The labels and markers slide to their own x, so each is centered, started or ended on it. */
  start: { left: 0 },
  center: { transform: 'translateX(-50%)' },
  end: { right: 0 },
  marker: {
    transform: 'translate(-50%, -50%)',
    pointerEvents: 'none',
    transitionProperty: {
      default: 'opacity, transform, color, background-color',
      [motion]: 'none',
    },
    transitionDuration: 'var(--speed-slow)',
  },
  markerHidden: { opacity: 0, transform: 'translate(-50%, -50%) scale(0.75)' },
  driver: {
    transitionProperty: { default: 'opacity', [motion]: 'none' },
    transitionDuration: 'var(--speed-slow)',
  },
  driverHidden: { opacity: 0 },
  number: {
    transitionProperty: { default: 'color, background-color', [motion]: 'none' },
    transitionDuration: 'var(--speed-slow)',
  },
  value: {
    transitionProperty: { default: 'opacity', [motion]: 'none' },
    transitionDuration: 'var(--speed-slow)',
  },
  valueHidden: { opacity: 0 },
  barFill: {
    transitionProperty: { default: 'width', [motion]: 'none' },
    transitionDuration: 'var(--speed-drawer)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  plain: { listStyleType: 'none' },
  tabular: { fontVariantNumeric: 'tabular-nums' },
  noShrink: { flexShrink: 0 },
  tip: { pointerEvents: 'none', zIndex: 20, boxShadow: shadow.raised },
  dot: {
    position: 'absolute',
    width: 'calc(var(--spacing) * 2.5)',
    height: 'calc(var(--spacing) * 2.5)',
    borderRadius: '9999px',
    transform: 'translate(-50%, -50%)',
    pointerEvents: 'none',
  },
  crosshair: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    pointerEvents: 'none',
  },
});
