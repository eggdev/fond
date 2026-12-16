import { color, shadow } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** Web only: the badge sits in the text line, takes hover and focus, and the paragraph keeps no margin. */
export const inlineCitationsWeb = stylex.create({
  paragraph: { margin: 0 },
  badge: {
    display: 'inline-flex',
    verticalAlign: 'text-bottom',
    padding: 0,
    borderWidth: 0,
    textDecorationLine: 'none',
    outlineStyle: 'none',
  },
  interactive: {
    cursor: 'pointer',
    backgroundColor: {
      default: color.press,
      ':hover': { default: color.press, '@media (hover: hover)': color.hover },
      ':focus-visible': color.hover,
    },
    boxShadow: { default: null, ':focus-visible': shadow.ring },
    transitionProperty: 'background-color, box-shadow',
    transitionDuration: 'var(--speed-quick)',
  },
  plain: { cursor: 'default' },
});
