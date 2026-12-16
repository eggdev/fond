import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';

/** Web only: resets, the trigger's focus ring, the sliding bars, the chevron's turn and the accordion's grid rows. */
export const blockBudgetVarianceWeb = stylex.create({
  listReset: { listStyleType: 'none', padding: 0, margin: 0 },
  trigger: {
    margin: 0,
    appearance: 'none',
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: 'transparent',
    borderWidth: 0,
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
  },
  slide: {
    transitionProperty: { default: 'width', [motion]: 'none' },
    transitionDuration: 'var(--speed-drawer)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  turn: {
    transitionProperty: { default: 'transform', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  turned: { transform: 'rotate(180deg)' },
  panel: {
    display: 'grid',
    transitionProperty: { default: 'grid-template-rows', [motion]: 'none' },
    transitionDuration: 'var(--speed-slow)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  panelOpen: { gridTemplateRows: '1fr' },
  panelClosed: { gridTemplateRows: '0fr' },
  clip: { overflow: 'hidden', minHeight: 0 },
  centered: { transform: 'translateX(-50%)' },
  flushEnd: { transform: 'translateX(-100%)' },
});
