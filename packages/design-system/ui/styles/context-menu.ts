import { color, shadow, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** The context menu: a small radius and a soft shadow, entering from the pointer's side. */
export const contextMenu = stylex.create({
  content: {
    borderRadius: 'calc(var(--spacing) * 1.6)',
    boxShadow: shadow.raised,
    transformOrigin: 'top',
  },
  /** The content grows from the side it opens on: fade in, scale up, slide in. */
  enter: {
    opacity: { default: 1, '@starting-style': 0 },
    transitionProperty: 'opacity, transform',
    transitionDuration: 'var(--speed-fade-out)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  enterBottom: {
    transform: {
      default: 'none',
      '@starting-style': 'translateY(calc(var(--spacing) * -2)) scale(0.95)',
    },
  },
  enterRight: {
    transform: {
      default: 'none',
      '@starting-style': 'translateX(calc(var(--spacing) * -2)) scale(0.95)',
    },
  },
  enterLeft: {
    transform: {
      default: 'none',
      '@starting-style': 'translateX(calc(var(--spacing) * 2)) scale(0.95)',
    },
  },
  enterTop: {
    transform: {
      default: 'none',
      '@starting-style': 'translateY(calc(var(--spacing) * 2)) scale(0.95)',
    },
  },
  label: { color: color.fg, fontWeight: weight.semibold },
  separator: { backgroundColor: color.line },
  shortcut: { color: color.fgMuted },
  /** The trigger area takes no tab stop, so it draws no focus ring. */
  area: { outlineStyle: 'none' },
});

/**
 * Native draws no enter or exit motion: a sheet fades in through its modal.
 * @public
 */
export const contextMenuNative = {
  content: { transformOrigin: null },
  enter: { opacity: null },
  enterBottom: { transform: null },
  enterRight: { transform: null },
  enterLeft: { transform: null },
  enterTop: { transform: null },
} as const;
