import type { IconShape } from '@repo/design-system/ui/options';

const path = (d: string): IconShape => ['path', { d }];
const square = (x: number, y: number): IconShape => [
  'rect',
  { x, y, width: 7, height: 7, rx: 1.5 },
];

/** The nav's own glyphs, drawn on lucide's 24-unit grid. */
export const sidebarNavIcons = {
  activity: [path('M22 12h-4l-3 9L9 3l-3 9H2')],
  tasks: [
    path('M9 11l3 3L22 4'),
    path('M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11'),
  ],
  spaces: [path('M12 2L2 7l10 5 10-5-10-5z'), path('M2 17l10 5 10-5M2 12l10 5 10-5')],
  dashboard: [square(3, 3), square(14, 3), square(3, 14), square(14, 14)],
  analytics: [path('M4 20V10M10 20V4M16 20v-7M22 20H2')],
  chevrons: [path('M7 15l5 5 5-5M7 9l5-5 5 5')],
  search: [['circle', { cx: 11, cy: 11, r: 7 }], path('M21 21l-4.3-4.3')],
  plus: [path('M12 5v14M5 12h14')],
} as const satisfies globalThis.Record<string, ReadonlyArray<IconShape>>;
