import * as Native from '@effect/ui-native/Native';
import * as BlockGanttTimelineData from '@repo/design-system/ui/block-gantt-timeline-data';
import type { GanttTask } from '@repo/design-system/ui/block-gantt-timeline-data';
import * as SvgPaint from '@repo/design-system/ui/native/internal/svg-paint';

const canvas = Native.defineView(() => new Native.ViewElement<never, never>('ganttArrowsSvg'), {
  viewName: (_, host) => (host.os === 'android' ? 'RNSVGSvgViewAndroid' : 'RNSVGSvgView'),
  defaults: { minX: 0, minY: 0, align: 'xMidYMid', meetOrSlice: 0 },
});

const path = Native.defineView(() => new Native.Element<never, never>('ganttArrowPath'), {
  viewName: 'RNSVGPath',
  defaults: { strokeLinecap: 1, strokeLinejoin: 1, fill: 'none', strokeWidth: 1.25 },
  props: SvgPaint.svgPaints,
});

const mid = (i: number) =>
  i * BlockGanttTimelineData.GANTT_ROW_PX + BlockGanttTimelineData.GANTT_ROW_PX / 2;

export function ganttArrowsSvg(options: {
  readonly tasks: ReadonlyArray<GanttTask>;
  readonly byId: ReadonlyMap<string, GanttTask>;
  readonly rowOf: ReadonlyMap<string, number>;
  readonly at: (t: GanttTask) => { readonly start: number; readonly dur: number };
  readonly pxPerDay: number;
  readonly width: number;
  readonly rowCount: number;
  readonly stroke: string;
}) {
  const height = Math.max(1, options.rowCount * BlockGanttTimelineData.GANTT_ROW_PX);
  const children: ReturnType<typeof path.prop>[] = [];

  for (const b of options.tasks) {
    const a = b.after === null ? undefined : options.byId.get(b.after);
    const ia = a === undefined ? undefined : options.rowOf.get(a.id);
    const ib = options.rowOf.get(b.id);
    if (a === undefined || ia === undefined || ib === undefined) {
      continue;
    }
    const pa = options.at(a);
    const pb = options.at(b);
    const xa = (pa.start + pa.dur) * options.pxPerDay;
    const xb = pb.start * options.pxPerDay;
    const ya = mid(ia);
    const yb = mid(ib);
    const line =
      xb - xa >= 14
        ? `M${xa} ${ya}H${xa + 8}V${yb}H${xb}`
        : `M${xa} ${ya}H${xa + 8}V${ib * BlockGanttTimelineData.GANTT_ROW_PX}H${xb - 10}V${yb}H${xb}`;
    const head = `M${xb - 5} ${yb - 3.5}L${xb} ${yb}L${xb - 5} ${yb + 3.5}`;
    children.push(
      path.key(`line-${b.id}`).prop('d', line).prop('stroke', options.stroke).prop('fill', 'none'),
      path.key(`head-${b.id}`).prop('d', head).prop('stroke', options.stroke).prop('fill', 'none'),
    );
  }

  return canvas
    .style({ position: 'absolute', left: 0, top: 0, width: options.width, height })
    .prop('pointerEvents', 'none')
    .prop('vbWidth', options.width)
    .prop('vbHeight', height)
    .prop('bbWidth', options.width)
    .prop('bbHeight', height)
    .children(...children);
}
