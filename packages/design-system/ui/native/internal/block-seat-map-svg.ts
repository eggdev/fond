import * as BlockSeatMapData from '@repo/design-system/ui/block-seat-map-data';
import type { Seat } from '@repo/design-system/ui/block-seat-map-data';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import * as ChartSvg from '@repo/design-system/ui/native/internal/chart-svg';

export const NATIVE_MAP_W = 340;
export const NATIVE_MAP_H = 206;

const rectPath = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h-${w}Z`;
const circlePath = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 -${r * 2} 0`;

type SeatKind = 'chosen' | 'sold' | 'hold' | 'open';

const seatKindOf = (s: Seat, picked: ReadonlySet<string>, taken: ReadonlySet<string>): SeatKind => {
  if (picked.has(s.id)) {
    return 'chosen';
  }
  if (s.base === 'sold' || taken.has(s.id)) {
    return 'sold';
  }
  if (s.base === 'hold') {
    return 'hold';
  }
  return 'open';
};

export function renderNativeSeatMapSvg(
  t: NativePalette,
  model: {
    readonly tier: string;
    readonly zoom: number;
    readonly cx: number;
    readonly cy: number;
    readonly picks: ReadonlyArray<string>;
    readonly taken: ReadonlyArray<string>;
  },
) {
  const picked = new Set(model.picks);
  const taken = new Set(model.taken);
  const vb = BlockSeatMapData.hallView(model.zoom, model.cx, model.cy);

  const seatFill = (kind: SeatKind, s: Seat) => {
    if (kind === 'chosen') {
      return t.fg;
    }
    if (kind === 'sold') {
      return t.line;
    }
    if (kind === 'hold') {
      return t.surface;
    }
    return BlockSeatMapData.tierOf(s.tier).color;
  };

  const seatShape = (s: Seat) => {
    const kind = seatKindOf(s, picked, taken);
    const dim = model.tier !== '' && model.tier !== s.tier && kind === 'open';
    const d =
      s.wheelchair && kind !== 'sold'
        ? rectPath(s.x - 7, s.y - 7, 14, 14)
        : circlePath(s.x, s.y, kind === 'sold' ? 5 : 7.5);
    return ChartSvg.chartPath
      .key(s.id)
      .prop('d', d)
      .prop('fill', seatFill(kind, s))
      .prop('fillOpacity', dim ? 0.25 : 1)
      .prop('stroke', kind === 'hold' ? t.fgMuted : 'none')
      .prop('strokeWidth', kind === 'hold' ? 2.5 : 0);
  };

  return ChartSvg.chartSurface
    .style({ width: NATIVE_MAP_W, height: NATIVE_MAP_H })
    .prop('minX', vb.x)
    .prop('minY', vb.y)
    .prop('vbWidth', vb.w)
    .prop('vbHeight', vb.h)
    .prop('bbWidth', NATIVE_MAP_W)
    .prop('bbHeight', NATIVE_MAP_H)
    .children(
      ChartSvg.chartPath
        .key('stage')
        .prop(
          'd',
          'M 572.27 100.26 A 108 108 0 0 1 427.73 100.26 L 465.21 58.64 A 52 52 0 0 0 534.79 58.64 Z',
        )
        .prop('fill', t.press)
        .prop('stroke', t.line)
        .prop('strokeWidth', 1),
      ChartSvg.chartText(500, 108, 'Stage', t.fgMuted, 'middle', 12, '500'),
      ChartSvg.chartText(237, 376, 'Left', t.fgMuted, 'middle', 12),
      ChartSvg.chartText(500, 478, 'Centre', t.fgMuted, 'middle', 12),
      ChartSvg.chartText(763, 376, 'Right', t.fgMuted, 'middle', 12),
      BlockSeatMapData.SEATS.map(seatShape),
      model.picks.flatMap((id) => {
        const s = BlockSeatMapData.SEAT_BY_ID.get(id);
        if (s === undefined) {
          return [];
        }
        return [
          ChartSvg.chartPath
            .key(`check-${id}`)
            .prop('d', `M ${s.x - 3.2} ${s.y + 0.2} l 2.2 2.2 l 4.2 -4.6`)
            .prop('fill', 'none')
            .prop('stroke', t.bg)
            .prop('strokeWidth', 1.8),
        ];
      }),
    );
}
