/** One node of the hierarchy: a leaf has a `value`, a branch has `children` whose values add up. */
export type SunburstNode = {
  readonly name: string;
  readonly value?: number;
  readonly children?: ReadonlyArray<SunburstNode>;
};

/** @public */
export type SunburstChartOptions<Message = unknown> = {
  readonly data?: SunburstNode;
  /** The side of the square plot in px. */
  readonly size?: number;
  /** The id of the node at the center: its names from the root, joined by "/". The root's own name by default. */
  readonly focusId?: string;
  /** The inspected arc, by index into the scene's arcs, or null when none is. */
  readonly hoveredIndex?: number | null;
  readonly onHoverChange?: (index: number | null) => Message;
  /** Drills into an arc, or back out to a parent or the root, by id. */
  readonly onFocusChange?: (id: string) => Message;
  /** Names on the arcs wide enough to hold them. */
  readonly showLabels?: boolean;
  /** The trail of ancestors above the plot; each step zooms out to it. */
  readonly showBreadcrumb?: boolean;
  /** The line under the plot that names the inspected arc. */
  readonly showHint?: boolean;
  readonly ariaLabel?: string;
};

const leaf = (name: string, value: number): SunburstNode => ({ name, value });

export const sunburstData: SunburstNode = {
  name: 'Revenue',
  children: [
    {
      name: 'Products',
      children: [
        { name: 'Hardware', children: [leaf('Phones', 40), leaf('Laptops', 30)] },
        { name: 'Software', children: [leaf('Apps', 25), leaf('Cloud', 35)] },
      ],
    },
    { name: 'Services', children: [leaf('Support', 28), leaf('Training', 17)] },
    { name: 'Licensing', children: [leaf('Patents', 18), leaf('Brand', 12)] },
  ],
};

export const sunburstShuffleData: SunburstNode = {
  name: 'Revenue',
  children: [
    {
      name: 'Products',
      children: [
        { name: 'Hardware', children: [leaf('Phones', 20), leaf('Laptops', 45)] },
        { name: 'Software', children: [leaf('Apps', 15), leaf('Cloud', 55)] },
      ],
    },
    { name: 'Services', children: [leaf('Support', 10), leaf('Training', 32)] },
    { name: 'Licensing', children: [leaf('Patents', 30), leaf('Brand', 8)] },
  ],
};
