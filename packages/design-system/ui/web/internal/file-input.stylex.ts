import { color } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/**
 * The web half of the file input: the hidden `<input type="file">`, the zone's
 * hover, its keyboard ring and the highlight while a file is dragged over it.
 * Native has no hover and no drag, and picks files through the device.
 */
export const fileInputWeb = stylex.create({
  hidden: { display: 'none' },
  /** `hover:border-foreground/30 hover:bg-secondary/30`, over the resting border. */
  zone: {
    borderColor: {
      default: color.line,
      ':hover': { default: null, '@media (hover: hover)': 'var(--select-hover-border)' },
    },
    backgroundColor: {
      default: color.transparent,
      ':hover': {
        default: null,
        '@media (hover: hover)': 'color-mix(in oklab, var(--press) 30%, transparent)',
      },
    },
    outlineStyle: 'none',
    boxShadow: { default: 'none', ':focus-visible': 'var(--shadow-ring)' },
  },
  /** `border-primary bg-primary/5`: it replaces the hover while a file is over the zone. */
  dragging: {
    borderColor: color.accent,
    backgroundColor: 'color-mix(in oklab, var(--accent) 5%, transparent)',
  },
  name: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
});
