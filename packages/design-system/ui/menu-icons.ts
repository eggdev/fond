import type { IconShape } from '@repo/design-system/ui/options';

/**
 * The marks of a menu row. The dropdown menu and the context menu draw an
 * iconoir check and chevron at 16 points with a thin stroke; the menubar draws
 * lucide's, and a filled circle for a radio item. Both hosts draw the same
 * shapes.
 */
type Shapes = ReadonlyArray<IconShape>;

export type MenuMarks = {
  readonly check: Shapes;
  readonly chevron: Shapes;
  readonly dot: Shapes | undefined;
  readonly strokeWidth: number;
};

export const iconoirMarks: MenuMarks = {
  check: [['path', { d: 'm5 13l4 4L19 7' }]],
  chevron: [['path', { d: 'm9 6l6 6l-6 6' }]],
  dot: undefined,
  strokeWidth: 1.5,
};

export const lucideMarks: MenuMarks = {
  check: [['path', { d: 'M20 6 9 17l-5-5' }]],
  chevron: [['path', { d: 'm9 18 6-6-6-6' }]],
  dot: [['circle', { cx: 12, cy: 12, r: 10, fill: 'currentColor' }]],
  strokeWidth: 2,
};

/** The arrow of a submenu's page header on a native sheet: back to the page above. */
export const menuBack: ReadonlyArray<IconShape> = [['path', { d: 'm15 18-6-6 6-6' }]];
