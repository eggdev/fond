import { color, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const statusIndicator = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 'calc(var(--spacing) * 1.5)',
  },
  dot: {
    position: 'relative',
    display: 'inline-flex',
    flexShrink: 0,
    borderRadius: 'var(--radius-pill)',
  },
  fill: { display: 'inline-flex', borderRadius: 'var(--radius-pill)' },
  ping: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    opacity: 0.75,
    animation: 'var(--animate-status-ping)',
    borderRadius: 'var(--radius-pill)',
  },
  sm: { width: 'calc(var(--spacing) * 1.5)', height: 'calc(var(--spacing) * 1.5)' },
  md: { width: 'calc(var(--spacing) * 2.5)', height: 'calc(var(--spacing) * 2.5)' },
  lg: { width: 'calc(var(--spacing) * 3.5)', height: 'calc(var(--spacing) * 3.5)' },
  online: { backgroundColor: color.statusOnline },
  offline: { backgroundColor: color.statusOffline },
  busy: { backgroundColor: color.danger },
  away: { backgroundColor: color.statusAway },
  idle: { backgroundColor: color.statusIdle },
  label: {
    lineHeight: space[4],
    color: color.fgMuted,
    fontSize: space[3],
    fontWeight: weight.medium,
  },
  avatar: {
    boxShadow: 'var(--shadow-status-ring)',
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 'calc(var(--spacing) * 2.5)',
    height: 'calc(var(--spacing) * 2.5)',
    borderRadius: 'var(--radius-pill)',
  },
});

/** @public */
export const statusIndicatorNative = {
  ping: { animation: null },
  avatar: { boxShadow: null },
} as const;
