import { color, font, shadow, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** The menubar: a bar of triggers, and menus that close at once with no exit. */
export const menubar = stylex.create({
  bar: {
    display: 'flex',
    height: space[10],
    alignItems: 'center',
    gap: space[1],
    borderRadius: 'calc(var(--spacing) * 1.6)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: color.bg,
    padding: space[1],
  },
  trigger: {
    display: 'flex',
    cursor: 'default',
    userSelect: 'none',
    alignItems: 'center',
    borderRadius: 'calc(var(--spacing) * 1.2)',
    paddingInline: space[3],
    paddingBlock: 'calc(var(--spacing) * 1.5)',
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
    color: color.fg,
    outlineStyle: 'none',
    backgroundColor: { default: color.transparent, ':focus': color.hover },
  },
  open: { backgroundColor: color.hover },
  content: {
    minWidth: 'calc(var(--spacing) * 48)',
    borderRadius: 'calc(var(--spacing) * 1.6)',
    boxShadow: shadow.raised,
    transformOrigin: 'top',
  },
  sub: {
    borderRadius: 'calc(var(--spacing) * 1.6)',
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
  separator: { backgroundColor: color.surfaceRaised },
  shortcut: { color: color.fgMuted },
});

/**
 * Native draws no enter or exit motion: a sheet fades in through its modal.
 * @public
 */
export const menubarNative = {
  content: { transformOrigin: null },
  sub: { transformOrigin: null },
  enter: { opacity: null },
  enterBottom: { transform: null },
  enterRight: { transform: null },
  enterLeft: { transform: null },
  enterTop: { transform: null },
} as const;
