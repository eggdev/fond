import { space } from '@repo/design-system/ui/tokens.stylex';
import * as stylex from '@stylexjs/stylex';

/** embla-carousel's slide animation: a settle of about half a second, quick off the mark and slow at the end. */
const slide = {
  transitionProperty: 'transform',
  transitionDuration: {
    default: 'var(--speed-drawer)',
    '@media (prefers-reduced-motion: reduce)': 'var(--speed-instant)',
  },
  transitionTimingFunction: 'cubic-bezier(0.2, 0, 0.3, 1)',
} as const;

export const carousel = stylex.create({
  root: { position: 'relative' },
  viewport: { overflow: 'hidden', touchAction: 'pan-y' },
  viewportVertical: { touchAction: 'pan-x' },
  content: {
    ...slide,
    display: 'flex',
    flexDirection: 'row',
    marginLeft: 'calc(var(--spacing) * -4)',
  },
  contentVertical: {
    flexDirection: 'column',
    marginLeft: 0,
    marginTop: 'calc(var(--spacing) * -4)',
  },
  /** The content follows a drag at once. */
  dragging: { transitionDuration: 'var(--speed-instant)' },
  item: {
    minWidth: 0,
    flexShrink: 0,
    flexGrow: 0,
    flexBasis: '100%',
    paddingLeft: space[4],
  },
  itemVertical: { paddingLeft: 0, paddingTop: space[4] },
  /** Holds a button over the middle of the viewport's edge. */
  control: { position: 'absolute', display: 'flex', top: '50%', translate: '0 -50%' },
  previous: { left: space[3] },
  next: { right: space[3] },
});

/**
 * Native moves the content with an animated offset and pans with a gesture, and centers a button by its height.
 * @public
 */
export const carouselNative = {
  viewport: { touchAction: null },
  viewportVertical: { touchAction: null },
  control: { translate: null },
} as const;
