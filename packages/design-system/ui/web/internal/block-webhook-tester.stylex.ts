import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';

/** Web only: CSS grids, code editor focus ring, scrolling panels and spin animation. */
export const blockWebhookTesterWeb = stylex.create({
  listReset: { listStyleType: 'none', margin: 0, padding: 0 },
  controlsGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 10.25rem 16rem',
    alignItems: 'end',
    columnGap: '1rem',
  },
  editorScroll: {
    overflow: 'auto',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-within': 'var(--shadow-ring)' },
  },
  editorInner: { display: 'flex', minWidth: '100%', width: 'max-content', minHeight: '100%' },
  gutterSticky: { position: 'sticky', left: 0, zIndex: 1, userSelect: 'none' },
  textareaWeb: { resize: 'none', overflow: 'hidden', outlineStyle: 'none' },
  scrollPanel: {
    overflow: 'auto',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--shadow-ring)' },
  },
  preText: { whiteSpace: 'pre' },
  breakAll: { wordBreak: 'break-all' },
  deliveryGrid: {
    display: 'grid',
    gridTemplateColumns: '4.5rem 1fr 6rem 4.5rem 6.5rem',
    alignItems: 'center',
    columnGap: '0.75rem',
  },
  justifyEnd: { justifySelf: 'end' },
  textRight: { textAlign: 'right' },
  spin: { animation: { default: 'var(--animate-spin)', [motion]: 'none' } },
  tabsAuto: { width: 'auto' },
  selectTrigger: { height: '2.25rem', width: '100%', fontFamily: 'var(--font-mono)' },
});
