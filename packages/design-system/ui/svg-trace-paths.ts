/** Path data for the stroke-trace marks: the signature, the greeting and the logo outline. */
type TracePoint = readonly [number, number];

const rounded = (value: number) => String(Math.round(value * 100) / 100);

/** A smooth open curve through `points`, as cubic Bezier path data (a Catmull-Rom spline). */
function smoothPath(points: ReadonlyArray<TracePoint>, tension = 0.5): string {
  const first = points[0];
  if (first === undefined) {
    return '';
  }
  const k = ((tension / 3) * 2) / 2;
  let d = `M${rounded(first[0])} ${rounded(first[1])}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[Math.max(0, index - 1)] ?? first;
    const p1 = points[index] ?? first;
    const p2 = points[index + 1] ?? first;
    const p3 = points[Math.min(points.length - 1, index + 2)] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) * k;
    const c1y = p1[1] + (p2[1] - p0[1]) * k;
    const c2x = p2[0] - (p3[0] - p1[0]) * k;
    const c2y = p2[1] - (p3[1] - p1[1]) * k;
    d += `C${rounded(c1x)} ${rounded(c1y)} ${rounded(c2x)} ${rounded(c2y)} ${rounded(p2[0])} ${rounded(p2[1])}`;
  }
  return d;
}

/** The sample signature: two arches joined by smooth quadratic curves, in a 1000 x 320 box. */
export const SAMPLE_SIGNATURE = 'M60 200 Q180 60 300 180 T540 180 Q660 260 780 140 T940 180';
export const SIGNATURE_VIEW_BOX = '0 0 1000 320';

const SWASH_AND_H: ReadonlyArray<TracePoint> = [
  [12, 164],
  [35, 146],
  [60, 125],
  [84, 104],
  [107, 79],
  [123, 49],
  [128, 28],
  [121, 9],
  [107, 4],
  [93, 11],
  [84, 32],
  [75, 67],
  [67, 105],
  [61, 144],
  [58, 179],
  [59, 188],
];

const ELLO: ReadonlyArray<TracePoint> = [
  [58, 184],
  [62, 158],
  [70, 133],
  [83, 112],
  [98, 104],
  [114, 104],
  [126, 114],
  [130, 130],
  [125, 158],
  [123, 174],
  [128, 186],
  [142, 192],
  [161, 192],
  [183, 187],
  [201, 177],
  [225, 160],
  [244, 139],
  [254, 116],
  [248, 95],
  [230, 86],
  [211, 89],
  [193, 109],
  [186, 137],
  [193, 163],
  [208, 179],
  [232, 190],
  [260, 188],
  [284, 172],
  [300, 151],
  [304, 119],
  [311, 77],
  [323, 42],
  [337, 15],
  [351, 6],
  [367, 13],
  [372, 35],
  [363, 70],
  [344, 105],
  [323, 137],
  [316, 158],
  [326, 179],
  [347, 191],
  [372, 186],
  [397, 168],
  [411, 144],
  [412, 112],
  [418, 70],
  [432, 35],
  [444, 11],
  [458, 8],
  [467, 27],
  [460, 60],
  [439, 98],
  [418, 137],
  [416, 165],
  [432, 186],
  [456, 191],
  [477, 179],
  [491, 151],
  [502, 123],
  [516, 100],
  [540, 88],
  [563, 96],
  [575, 123],
  [568, 158],
  [547, 184],
  [526, 194],
  [509, 184],
  [503, 160],
  [512, 133],
  [533, 104],
  [556, 95],
  [580, 102],
  [598, 110],
  [613, 105],
  [628, 90],
];

/** Our own lettering: the lead-in swash with the tall loop of the h, then "ello" in one line. */
export const HELLO_PATHS: ReadonlyArray<string> = [smoothPath(SWASH_AND_H), smoothPath(ELLO)];
export const HELLO_VIEW_BOX = '0 0 638 200';
export const HELLO_STROKE_WIDTH = 14.8883;

/** The rounded-square outline the loader traces, and its length: four 480 sides and four 120 radius quarter turns. */
export const LOGO_OUTLINE =
  'M120 0H600A120 120 0 0 1 720 120V600A120 120 0 0 1 600 720H120A120 120 0 0 1 0 600V120A120 120 0 0 1 120 0Z';
export const LOGO_OUTLINE_LENGTH = 4 * 480 + 2 * Math.PI * 120;
export const LOGO_VIEW_BOX = '-8 -8 736 736';
export const LOGO_STROKE_WIDTH = 16;
export const LOGO_DEFAULT_SIZE = 88;

/** The dot-matrix "BD" mark: a 15 x 15 grid, `#` lit and `.` dim. */
const BD_GRID: ReadonlyArray<string> = [
  '...............',
  '.######.#####..',
  '.#....#.#....#.',
  '.#....#.#....#.',
  '.#....#.#....#.',
  '.#....#.#....#.',
  '.#...#..#....#.',
  '.####...#....#.',
  '.#...#..#....#.',
  '.#....#.#....#.',
  '.#....#.#....#.',
  '.#....#.#....#.',
  '.#....#.#....#.',
  '.######.#####..',
  '...............',
];

const circlePath = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** A dim dot's steady pseudo-random 0..1, for the faint background texture. */
const dotNoise = (col: number, row: number) =>
  Math.abs((Math.sin((col + 1) * 12.9898 + (row + 1) * 78.233) * 43_758.5453) % 1);

export type LogoDotLayer = { readonly opacity: number; readonly d: string };

/**
 * The dots of the mark, one path per opacity: lit dots at 1, dim dots at one of
 * four faint steps. A few paths draw the same mark as 225 circles, which keeps
 * the native view small.
 */
export const LOGO_DOT_LAYERS: ReadonlyArray<LogoDotLayer> = (() => {
  const byOpacity = new Map<number, string>();
  for (const [row, line] of BD_GRID.entries()) {
    for (const [col, cell] of [...line].entries()) {
      const opacity =
        cell === '#'
          ? 1
          : Math.round((0.05 + Math.round(dotNoise(col, row) * 3) * 0.05) * 100) / 100;
      byOpacity.set(
        opacity,
        (byOpacity.get(opacity) ?? '') + circlePath(73 + col * 41, 73 + row * 41, 18),
      );
    }
  }
  return [...byOpacity]
    .map(([opacity, d]) => ({ opacity, d }))
    .toSorted((a, b) => a.opacity - b.opacity);
})();
