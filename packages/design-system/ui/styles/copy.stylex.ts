import { color, radius, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

export const copy = stylex.create({
  button: {
    position: 'relative',
    display: 'inline-flex',
    width: space[8],
    height: space[8],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: radius.control,
    backgroundColor: {
      default: color.bg,
      ':hover': { default: null, '@media (hover: hover)': color.press },
    },
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
    },
    transitionProperty: 'background-color,color',
    transitionDuration: 'var(--speed-quick)',
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: 'calc(var(--spacing) * 0.5)',
    outlineColor: color.focus,
    // On a touch screen, a hit area at least 44px each way that keeps the drawn size.
    '::after': {
      content: { default: null, '@media (pointer: coarse)': '""' },
      position: 'absolute',
      left: '50%',
      top: '50%',
      width: 'max(100%, var(--spacing-control))',
      height: 'max(100%, var(--spacing-control))',
      translate: '-50% -50%',
    },
  },
  field: { position: 'relative', display: 'flex', alignItems: 'center', width: '100%' },
  input: {
    width: '100%',
    height: space[9],
    paddingInline: space[3],
    paddingRight: space[10],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: radius.control,
    backgroundColor: color.bg,
    color: color.fg,
    fontSize: 'calc(var(--spacing) * 3.25)',
  },
  copyInside: {
    position: 'absolute',
    right: space[1],
    display: 'inline-flex',
    width: space[7],
    height: space[7],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
    borderRadius: radius.control,
    backgroundColor: {
      default: color.transparent,
      ':hover': { default: null, '@media (hover: hover)': color.press },
    },
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
    },
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: 'calc(var(--spacing) * 0.5)',
    outlineColor: color.focus,
    '::after': {
      content: { default: null, '@media (pointer: coarse)': '""' },
      position: 'absolute',
      left: '50%',
      top: '50%',
      width: 'max(100%, var(--spacing-control))',
      height: 'max(100%, var(--spacing-control))',
      translate: '-50% -50%',
    },
  },
  label: { fontSize: space[3], fontWeight: weight.medium },
  root: { display: 'flex', flexDirection: 'column', gap: space[1] },
});

/** @public */
export const copyNative = {
  button: { '::after': null },
  copyInside: { '::after': null },
} as const;
