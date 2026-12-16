import { color, radius, shadow, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

const sm = { fontSize: 'calc(var(--spacing) * 3.5)', lineHeight: space[5] } as const;
const lg = { fontSize: 'calc(var(--spacing) * 4.5)', lineHeight: space[7] } as const;
// The source's `shadow-none` loses to the Button's variant `hover:shadow`, so
// its quiet buttons still show the primary hover ring on a hover device.
// The source's focus ring is `ring-offset-0`, so the global focus offset does not apply.
const action = {
  minHeight: space[11],
  outlineOffset: 0,
  boxShadow: {
    default: 'none',
    ':hover': { default: null, '@media (hover: hover)': 'var(--shadow-button-primary-hover)' },
  },
} as const;

export const onboardingPanel = stylex.create({
  root: {
    width: '100%',
    overflow: 'hidden',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: space[4],
    backgroundColor: color.surface,
    color: color.cardFg,
    boxShadow: shadow.raised,
  },
  live: {
    position: 'absolute',
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  },
  header: {
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: color.line,
    padding: space[5],
  },
  stepNav: {
    position: { default: 'absolute', ':focus-within': 'static' },
    width: { default: 1, ':focus-within': 'auto' },
    height: { default: 1, ':focus-within': 'auto' },
    clip: { default: 'rect(0, 0, 0, 0)', ':focus-within': 'auto' },
    overflow: { default: 'hidden', ':focus-within': 'visible' },
    whiteSpace: { default: 'nowrap', ':focus-within': 'normal' },
    padding: { default: 0, ':focus-within': space[2] },
    margin: { default: -1, ':focus-within': 0 },
    marginBottom: { default: -1, ':focus-within': space[3] },
    borderRadius: radius.control,
    borderColor: color.line,
    borderStyle: 'solid',
    borderWidth: { default: 0, ':focus-within': 1 },
    backgroundColor: { default: null, ':focus-within': color.bg },
  },
  navigation: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: space[2],
    margin: 0,
    padding: 0,
    listStyle: 'none',
  },
  stepButton: {
    ...action,
    backgroundColor: color.bg,
    paddingInline: space[3],
    color: color.fg,
  },
  stepLabel: {
    ...sm,
    display: 'flex',
    minHeight: space[11],
    alignItems: 'center',
    paddingInline: space[3],
    color: color.fgMuted,
  },
  content: { padding: space[5] },
  panel: {
    outlineStyle: 'none',
    // The source's `ring-2` sits on the panel's edge, so the global focus
    // offset does not apply.
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: 2,
      outlineColor: color.focus,
      outlineOffset: 0,
    },
  },
  title: {
    ...lg,
    margin: 0,
    fontWeight: weight.semibold,
    letterSpacing: '-0.025em',
    color: color.fg,
  },
  description: {
    ...sm,
    margin: 0,
    marginTop: space[2],
    lineHeight: 1.625,
    color: color.fgMuted,
  },
  stepContent: { marginTop: space[5] },
  footer: {
    display: 'flex',
    alignItems: 'center',
    gap: space[3],
    borderTopWidth: 1,
    borderTopStyle: 'solid',
    borderTopColor: color.line,
    padding: space[4],
  },
  skip: {
    ...action,
    backgroundColor: {
      default: 'transparent',
      ':hover': { default: null, '@media (hover: hover)': color.hover },
    },
    paddingInline: space[3],
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
    },
  },
  back: {
    ...action,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    backgroundColor: {
      default: color.bg,
      ':hover': { default: null, '@media (hover: hover)': color.surface },
    },
    paddingInline: space[4],
    color: color.fg,
  },
  next: {
    minHeight: space[11],
    outlineOffset: 0,
    marginInlineStart: 'auto',
    backgroundColor: color.accent,
    paddingInline: space[4],
    color: color.onAccent,
  },
  completion: {
    padding: space[8],
    textAlign: 'center',
    outlineStyle: 'none',
    ':focus-visible': {
      outlineStyle: 'solid',
      outlineWidth: 2,
      outlineColor: color.focus,
      outlineOffset: -2,
    },
  },
  completionTitle: { ...lg, margin: 0, fontWeight: weight.semibold, color: color.fg },
  completionDescription: { ...sm, margin: 0, marginTop: space[2], color: color.fgMuted },
});
