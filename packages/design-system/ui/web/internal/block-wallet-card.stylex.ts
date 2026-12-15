import * as stylex from '@stylexjs/stylex';

/** Web only: card centering, chart SVG sizing, tracking and clean list resets. */
export const blockWalletCardWeb = stylex.create({
  shell: { marginInline: 'auto' },
  balanceTracking: { letterSpacing: 'var(--tracking-tight)', fontVariantNumeric: 'tabular-nums' },
  chartSvg: { display: 'block', width: '100%', height: 'auto', overflow: 'visible' },
  gridLine: { stroke: 'var(--line)', strokeDasharray: '3 3', strokeWidth: 1 },
  axisText: {
    fill: 'var(--fg-muted)',
    fontFamily: 'var(--font-sans)',
    fontSize: '11px',
    fontVariantNumeric: 'tabular-nums',
  },
  listReset: { listStyleType: 'none', margin: 0, padding: 0 },
  actionsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  },
});
