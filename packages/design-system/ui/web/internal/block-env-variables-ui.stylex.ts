import { color, font, space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** The source's 40 px buttons and fields, the green boxes and the borderless row icons. */
export const blockEnvVariablesUi = stylex.create({
  h10: { height: space[10], paddingInline: space[4] },
  px5: { paddingInline: space[5] },
  lock: { color: 'oklch(0.754 0.058 75)', flexShrink: 0 },
  searchInput: {
    height: space[10],
    paddingLeft: space[9],
    fontFamily: font.mono,
    fontSize: space[4],
    lineHeight: space[6],
    borderColor: color.transparent,
    backgroundColor: color.bg,
  },
  iconBtn: { width: space[8], height: space[8], paddingInline: 0, flexShrink: 1 },
  iconBtnFixed: { flexShrink: 0 },
  copyBtn: {
    width: { default: null, ':is([type="button"])': space[8] },
    height: { default: null, ':is([type="button"])': space[8] },
    color: { default: null, ':is([type="button"])': color.fg },
  },
  checkbox: {
    borderColor: {
      default: null,
      ':is([role="checkbox"])': 'color-mix(in srgb, var(--fg-muted) 50%, transparent)',
      ':is([data-state="checked"])': color.transparent,
    },
    backgroundColor: { default: null, ':is([data-state="checked"])': 'oklch(0.792 0.209 151.711)' },
    color: { default: null, ':is([data-state="checked"])': color.bg },
    boxShadow: { default: null, ':is([data-state="checked"])': 'none' },
    borderRadius: { default: null, ':is([role="checkbox"])': 'calc(var(--spacing) * 1.25)' },
  },
});
