export type IllustrationShape = {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly rx: number;
  readonly o: number;
};

export type IllustrationScene = {
  readonly title: string;
  readonly body: string;
  readonly shapes: ReadonlyArray<IllustrationShape>;
  readonly check: number;
};

const NONE: IllustrationShape = { x: 100, y: 60, w: 0, h: 0, rx: 0, o: 0 };

export const SCENES: ReadonlyArray<IllustrationScene> = [
  {
    title: 'Bring your clinic in',
    body: 'Import rooms, services and opening hours from the spreadsheet you already keep.',
    shapes: [
      { x: 60, y: 30, w: 80, h: 58, rx: 6, o: 1 },
      { x: 60, y: 22, w: 32, h: 14, rx: 4, o: 1 },
      { x: 54, y: 44, w: 92, h: 46, rx: 6, o: 1 },
      NONE,
      NONE,
      NONE,
      NONE,
    ],
    check: 0,
  },
  {
    title: 'Forms ready on day one',
    body: 'Intake and consent forms attach to each kind of visit, so patients fill them in before they arrive.',
    shapes: [
      { x: 50, y: 30, w: 44, h: 58, rx: 5, o: 1 },
      { x: 78, y: 20, w: 44, h: 66, rx: 5, o: 1 },
      { x: 106, y: 30, w: 44, h: 58, rx: 5, o: 1 },
      { x: 86, y: 34, w: 28, h: 3, rx: 1.5, o: 1 },
      { x: 86, y: 44, w: 20, h: 3, rx: 1.5, o: 1 },
      { x: 86, y: 54, w: 25, h: 3, rx: 1.5, o: 1 },
      { x: 86, y: 64, w: 16, h: 3, rx: 1.5, o: 1 },
    ],
    check: 0,
  },
  {
    title: 'Add the people who treat',
    body: 'Each practitioner sets their own hours and the rooms they work from.',
    shapes: [
      { x: 52, y: 38, w: 18, h: 18, rx: 9, o: 1 },
      { x: 90, y: 26, w: 20, h: 20, rx: 10, o: 1 },
      { x: 130, y: 38, w: 18, h: 18, rx: 9, o: 1 },
      { x: 44, y: 60, w: 34, h: 26, rx: 13, o: 1 },
      { x: 82, y: 50, w: 36, h: 34, rx: 16, o: 1 },
      { x: 122, y: 60, w: 34, h: 26, rx: 13, o: 1 },
      NONE,
    ],
    check: 0,
  },
  {
    title: 'You are ready for bookings',
    body: 'Share your booking page and the first patients can pick a time tonight.',
    shapes: [
      { x: 80, y: 66, w: 14, h: 32, rx: 3, o: 1 },
      { x: 106, y: 66, w: 14, h: 32, rx: 3, o: 1 },
      { x: 72, y: 18, w: 56, h: 56, rx: 28, o: 1 },
      { x: 80, y: 26, w: 40, h: 40, rx: 20, o: 1 },
      NONE,
      NONE,
      NONE,
    ],
    check: 1,
  },
];

export const DONE_SCENE = {
  title: 'Your tour is done',
  body: 'Open the schedule from the sidebar whenever you are ready. You can replay this tour from Help.',
} as const;

export const LAST_SCENE_INDEX = SCENES.length - 1;

export const SHAPE_PALETTE: ReadonlyArray<{ readonly stroke: string; readonly fill: string }> = [
  { stroke: '#60a5fa', fill: 'rgba(96, 165, 250, 0.15)' },
  { stroke: '#4ade80', fill: 'rgba(74, 222, 128, 0.15)' },
  { stroke: '#fb923c', fill: 'rgba(251, 146, 60, 0.15)' },
  { stroke: '#a78bfa', fill: 'rgba(167, 139, 250, 0.15)' },
  { stroke: '#f472b6', fill: 'rgba(244, 114, 182, 0.15)' },
  { stroke: '#60a5fa', fill: 'rgba(96, 165, 250, 0.15)' },
  { stroke: '#4ade80', fill: 'rgba(74, 222, 128, 0.15)' },
];

export const CHECK_STROKE = '#4ade80';

export function roundedRectPath(s: IllustrationShape): string {
  if (s.w <= 0 || s.h <= 0 || s.o <= 0) {
    return '';
  }
  const r = Math.min(s.rx, s.w / 2, s.h / 2);
  if (r <= 0) {
    return `M${s.x},${s.y} h${s.w} v${s.h} h${-s.w} Z`;
  }
  return [
    `M${s.x + r},${s.y}`,
    `h${s.w - 2 * r}`,
    `a${r},${r} 0 0 1 ${r},${r}`,
    `v${s.h - 2 * r}`,
    `a${r},${r} 0 0 1 ${-r},${r}`,
    `h${-(s.w - 2 * r)}`,
    `a${r},${r} 0 0 1 ${-r},${-r}`,
    `v${-(s.h - 2 * r)}`,
    `a${r},${r} 0 0 1 ${r},${-r}`,
    'Z',
  ].join(' ');
}
