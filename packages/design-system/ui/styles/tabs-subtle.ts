import { color, font, leading, space, text, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/*
 * Tabs with a pill under the active tab. The pill is web-only motion
 * (`web/internal/tabs-motion.stylex.ts`); native fills the active tab.
 */
export const tabsSubtle = stylex.create({
  root: { display: 'flex', flexDirection: 'column', gap: space[4] },
  list: {
    display: 'inline-flex',
    position: 'relative',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 'calc(var(--spacing) * 0.5)',
    userSelect: 'none',
  },
  tab: {
    display: 'inline-flex',
    position: 'relative',
    alignItems: 'center',
    gap: space[2],
    paddingInline: space[3],
    paddingBlock: 'calc(var(--spacing) * 1.5)',
    borderRadius: 'calc(var(--spacing) * 1.6)',
    fontFamily: font.sans,
    fontSize: text.caption,
    lineHeight: leading.body,
    fontWeight: weight.medium,
    outlineStyle: 'none',
    transitionProperty: 'color',
    transitionDuration: 'var(--speed-quick)',
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
  },
  selected: { color: color.fg },
  idle: {
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
    },
  },
  // Disabled: the disabled label and no hover, never opacity.
  disabled: { color: color.disabledFg, cursor: 'not-allowed' },
  panel: {
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
  },
});

/** Native has no sliding pill: the active tab fills itself. */
export const tabsSubtleNative = stylex.create({
  selected: { color: color.fg, backgroundColor: color.hover },
});
