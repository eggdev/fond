import * as stylex from '@stylexjs/stylex';

const reduced = '@media (prefers-reduced-motion: reduce)';

/** What only the web draws for the lead and workers block: hover, focus, motion. */
export const blockAgentOrchestratorWeb = stylex.create({
  toggle: {
    cursor: 'pointer',
    outlineStyle: 'none',
    backgroundColor: {
      default: 'transparent',
      ':hover': {
        default: null,
        '@media (hover: hover)': 'color-mix(in oklab, var(--press) 40%, transparent)',
      },
    },
    boxShadow: { default: null, ':focus-visible': 'inset 0 0 0 0.125rem var(--focus)' },
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  block: { display: 'block' },
  /** The wash and the idle ink are the palette colors at a share of their strength, which native cannot hold. */
  card: { backgroundColor: 'color-mix(in oklab, var(--press) 25%, transparent)' },
  badgeIdle: { color: 'color-mix(in oklab, var(--fg) 60%, transparent)' },
  badge: {
    transitionProperty: 'background-color, color',
    transitionDuration: 'var(--speed-quick)',
  },
  branch: { transitionProperty: 'background-color', transitionDuration: 'var(--speed-quick)' },
  chevron: {
    flexShrink: 0,
    transform: 'rotate(0deg)',
    transitionProperty: { default: 'transform', [reduced]: 'none' },
    transitionDuration: 'var(--speed-quick)',
  },
  chevronOpen: { transform: 'rotate(180deg)' },
});
