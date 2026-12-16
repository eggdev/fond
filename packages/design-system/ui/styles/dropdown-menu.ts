import { color, radius, shadow, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** The dropdown menu: a large radius, a deep shadow, and a spring-like scale on the content. */
export const dropdownMenu = stylex.create({
  content: {
    borderRadius: radius.control,
    boxShadow: shadow.card,
    transformOrigin: 'top',
  },
  /** The content under the popup scales and fades in, and back out while the popup is held. */
  motionOpen: {
    opacity: { default: 1, '@starting-style': 0 },
    transform: { default: 'none', '@starting-style': 'scale(0.95)' },
    transitionProperty: 'opacity, transform',
    transitionDuration: 'var(--speed-regular)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  motionClosed: {
    opacity: 0,
    transform: 'scale(0.95)',
    transitionProperty: 'opacity, transform',
    transitionDuration: 'var(--speed-fade-out)',
    transitionTimingFunction: 'var(--ease-out)',
  },
  sub: {
    borderRadius: 'calc(var(--spacing) * 1.6)',
    boxShadow: shadow.raised,
    transformOrigin: 'top',
  },
  /** The content grows from the side it opens on: fade in, scale up, slide in. */
  enter: {
    opacity: { default: 1, '@starting-style': 0 },
    transitionProperty: 'opacity, transform',
    transitionDuration: 'var(--speed-regular)',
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
  // The highlight follows the arrow keys, so it changes at once: no transition.
  item: {},
  label: { fontWeight: weight.semibold },
  // The line role, so the rule before a destructive item reads on the raised popup.
  separator: { backgroundColor: color.line },
  shortcut: { opacity: 0.6 },
});

/**
 * Native draws no enter or exit motion: a sheet fades in through its modal.
 * @public
 */
export const dropdownMenuNative = {
  content: { transformOrigin: null },
  sub: { transformOrigin: null },
  motionOpen: { opacity: null, transform: null },
  motionClosed: { opacity: null, transform: null },
  enter: { opacity: null },
  enterBottom: { transform: null },
  enterRight: { transform: null },
  enterLeft: { transform: null },
  enterTop: { transform: null },
} as const;
