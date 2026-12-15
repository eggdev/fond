import { color, size, space, weight, font } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const underlineTab = {
  display: 'inline-flex',
  position: 'relative',
  alignItems: 'center',
  justifyContent: 'center',
  paddingInline: space[1],
  paddingTop: space[1],
  paddingBottom: space[2],
  borderRadius: 'calc(var(--spacing) * 1.2)',
  fontFamily: font.sans,
  fontSize: 'calc(var(--spacing) * 3)',
  lineHeight: space[4],
  fontWeight: weight.medium,
  outlineStyle: 'none',
  boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
} as const;

export const tabs = stylex.create({
  root: { display: 'flex', flexDirection: 'column' },
  list: {
    display: 'inline-flex',
    height: space[10],
    alignItems: 'center',
    alignSelf: 'flex-start',
    justifyContent: 'center',
    padding: space[1],
    backgroundColor: color.surface,
    borderRadius: 'calc(var(--spacing) * 1.6)',
    color: color.fgMuted,
  },
  tab: {
    display: 'inline-flex',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    paddingInline: space[3],
    paddingBlock: 'calc(var(--spacing) * 1.5)',
    borderRadius: 'calc(var(--spacing) * 1.2)',
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.5)',
    lineHeight: space[5],
    fontWeight: weight.medium,
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
  },
  selected: { backgroundColor: color.bg, color: color.fg, boxShadow: 'var(--shadow-specimen)' },
  idle: { color: color.fgMuted },
  // Disabled: the disabled label and no hover, never opacity.
  disabled: { color: color.disabledFg, cursor: 'not-allowed' },
  panel: {
    marginTop: space[2],
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
  },
  /*
   * The underline variant: a transparent list on a bottom border. On the web
   * the bar under the active tab is motion (`web/internal/tabs-motion.stylex.ts`).
   */
  underlineList: {
    display: 'flex',
    position: 'relative',
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: space[4],
    borderStyle: 'solid',
    borderWidth: 0,
    borderBottomWidth: size.hairline,
    borderColor: color.line,
    color: color.fgMuted,
  },
  underlineTab,
  underlineSelected: { color: color.fg },
  underlineIdle: { color: color.fgMuted },
  underlinePanel: {
    paddingTop: space[2],
    outlineStyle: 'none',
    boxShadow: { default: null, ':focus-visible': 'var(--elevation-focus)' },
  },
});

/** Native has no sliding bar: the active tab draws it as its own bottom border. */
export const tabsNative = stylex.create({
  underlineTab: {
    ...underlineTab,
    paddingBottom: 'calc(var(--spacing) * 1.5)',
    borderStyle: 'solid',
    borderWidth: 0,
    borderBottomWidth: 'calc(var(--spacing) * 0.5)',
    borderColor: color.transparent,
  },
  underlineSelected: { color: color.fg, borderColor: color.accent },
});
