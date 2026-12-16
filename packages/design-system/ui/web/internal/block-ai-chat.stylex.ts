import { questionMarker } from '@repo/design-system/ui/web/internal/block-ai-chat-marker.stylex';
import * as stylex from '@stylexjs/stylex';

const motion = '@media (prefers-reduced-motion: reduce)';
const hover = '@media (hover: hover)';
const ring = 'var(--shadow-ring)';

/** Web only: scrolling, the hover and focus states of the pickers and the edit button that shows on hover. */
export const blockAiChatWeb = stylex.create({
  section: { position: 'relative' },
  column: { marginInline: 'auto' },
  square9: { width: 'calc(var(--spacing) * 9)' },
  log: {
    overflowY: 'auto',
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'inset 0 0 0 2px var(--focus)' },
  },
  picker: {
    cursor: 'pointer',
    outlineStyle: 'none',
    transitionProperty: { default: 'background-color', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
    boxShadow: { default: null, ':focus-visible': ring },
    backgroundColor: {
      default: null,
      ':hover': { default: null, [hover]: 'var(--press)' },
      ':is([data-state="open"])': 'var(--press)',
    },
  },
  field: {
    resize: 'none',
    backgroundColor: 'var(--bg)',
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-field-focus)' },
  },
  editField: {
    borderColor: {
      default: 'color-mix(in oklab, var(--accent) 60%, transparent)',
      ':focus-visible': 'color-mix(in oklab, var(--accent) 60%, transparent)',
    },
  },
  edit: {
    cursor: 'pointer',
    outlineStyle: 'none',
    opacity: {
      default: 0,
      '@media (hover: none)': 1,
      ':focus-visible': 1,
      [stylex.when.ancestor(':hover', questionMarker)]: 1,
    },
    display: { default: 'inline-flex', ':disabled': 'none' },
    transitionProperty: { default: 'opacity, background-color, color', [motion]: 'none' },
    transitionDuration: 'var(--speed-quick)',
    boxShadow: { default: null, ':focus-visible': ring },
    backgroundColor: { default: null, ':hover': { default: null, [hover]: 'var(--press)' } },
    color: { default: null, ':hover': { default: null, [hover]: 'var(--fg)' } },
  },
});
