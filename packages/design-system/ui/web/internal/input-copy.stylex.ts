import { color, font, space, weight } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/**
 * The web input copy: a read-only field with the copy button inside its right
 * edge, drawn as the source draws it (its own border, page fill and focus ring,
 * not the text field's). Native draws its own control from `styles/copy.stylex.ts`.
 */
export const inputCopy = stylex.create({
  root: { display: 'flex', flexDirection: 'column', gap: 'calc(var(--spacing) * 1.5)' },
  label: { fontSize: space[3], fontWeight: weight.medium, color: color.fg },
  input: {
    width: '100%',
    height: space[9],
    paddingInline: space[3],
    paddingRight: space[10],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: color.line,
    borderRadius: 'calc(var(--spacing) * 1.6)',
    backgroundColor: {
      default: color.bg,
      '::selection': color.accent,
      ':disabled': color.disabled,
    },
    color: {
      default: color.fg,
      '::placeholder': { default: color.fgMuted, ':disabled': color.disabledFg },
      '::selection': color.onAccent,
      ':disabled': color.disabledFg,
    },
    fontFamily: font.sans,
    fontSize: 'calc(var(--spacing) * 3.25)',
    lineHeight: 'calc(var(--spacing) * 4.875)',
    outlineStyle: 'none',
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-ring-offset)' },
    cursor: { default: null, ':disabled': 'not-allowed' },
  },
  button: {
    position: 'absolute',
    right: space[1],
    display: 'inline-flex',
    width: space[7],
    height: space[7],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0,
    borderRadius: 'calc(var(--spacing) * 1.2)',
    backgroundColor: {
      default: color.transparent,
      ':hover': { default: null, '@media (hover: hover)': color.hover },
    },
    color: {
      default: color.fgMuted,
      ':hover': { default: null, '@media (hover: hover)': color.fg },
    },
    outlineStyle: 'none',
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-ring)' },
    transitionProperty: 'background-color,color',
    transitionDuration: 'var(--speed-quick)',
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
});
