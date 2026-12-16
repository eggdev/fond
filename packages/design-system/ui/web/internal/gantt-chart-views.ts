import * as GanttChartState from '@repo/design-system/ui/gantt-chart-state';
import type { GanttRow, GanttScene } from '@repo/design-system/ui/gantt-chart-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { scheduling as s } from '@repo/design-system/ui/styles/scheduling';
import { icon } from '@repo/design-system/ui/web/icon';
import * as SchedulingParts from '@repo/design-system/ui/web/internal/scheduling-parts';
import { schedulingWeb as w } from '@repo/design-system/ui/web/internal/scheduling.stylex';
import type { Html } from 'effect/ui/html';
import { ChevronDown, ChevronRight } from 'lucide';

type H = Html.H<typeof GanttChartState.ganttMessage.Type>;
const px = (n: number) => `${n}px`;
/** Points or pixels of indent for each level of the tree. */
const INDENT = 16;

function treeRow(h: H, row: GanttRow, labels: GanttScene['labels']) {
  return h.div
    .key(row.id)
    .class(SchedulingParts.cls(s.treeRow, row.selected && s.treeRowSelected))
    .style({ height: px(GanttChartState.ROW_HEIGHT), paddingLeft: px(row.depth * INDENT) })
    .children(
      row.group
        ? h.button
            .attr('type', 'button')
            .attr('aria-expanded', SchedulingParts.flag(!row.collapsed))
            .attr(
              'aria-label',
              fillLabel(row.collapsed ? labels.expand : labels.collapse, { title: row.title }),
            )
            .class(SchedulingParts.cls(s.toggle, w.control))
            .on('click', GanttChartState.ganttMessage.Toggled({ id: row.id }))
            .children(icon(h, { icon: row.collapsed ? ChevronRight : ChevronDown, size: 16 }))
        : h.span.attr('aria-hidden', 'true').class(SchedulingParts.cls(s.toggle)),
      h.button
        .attr('type', 'button')
        .attr('aria-label', row.title)
        .attr('aria-pressed', SchedulingParts.flag(row.selected))
        .class(
          SchedulingParts.cls(s.treeTitle, row.group && s.treeTitleGroup, w.control, w.truncate),
        )
        .on('click', GanttChartState.ganttMessage.Selected({ id: row.id }))
        .children(row.title),
    );
}

function lane(h: H, row: GanttRow) {
  const { bar } = row;
  const geometry = (inset: number) => ({
    left: `${bar?.left ?? 0}%`,
    width: `${bar?.width ?? 0}%`,
    top: px(inset),
    height: px(GanttChartState.ROW_HEIGHT - inset * 2),
  });
  const filled = h.span
    .class(SchedulingParts.cls(s.barFill, SchedulingParts.fill(row.color)))
    .attr('aria-hidden', 'true')
    .style({ width: `${row.progress}%` });
  const content = () => {
    if (bar === null) {
      return null;
    }
    return row.group
      ? h.div
          .key('bar')
          .attrs({ role: 'img', 'aria-label': row.label })
          .class(SchedulingParts.cls(s.bar, s.barGroup))
          .style(geometry(14))
          .children(filled)
      : h.button
          .key('bar')
          .attr('type', 'button')
          .attr('aria-label', row.label)
          .attr('aria-pressed', SchedulingParts.flag(row.selected))
          .class(SchedulingParts.cls(s.bar, row.selected && s.barSelected, w.control))
          .style(geometry(10))
          .on('click', GanttChartState.ganttMessage.Selected({ id: row.id }))
          .children(filled);
  };
  return h.div
    .key(row.id)
    .class(SchedulingParts.cls(s.lane))
    .style({ height: px(GanttChartState.ROW_HEIGHT) })
    .children(content());
}

const spans = (
  h: H,
  items: ReadonlyArray<{ key: string; label: string; width: number; weekend?: boolean }>,
) =>
  h.div
    .class(SchedulingParts.cls(s.rowLine))
    .style({ height: px(GanttChartState.HEAD_HEIGHT) })
    .attr('aria-hidden', 'true')
    .children(
      items.map((item) =>
        h.div
          .key(item.key)
          .class(SchedulingParts.cls(s.span, item.weekend === true && s.spanWeekend, w.truncate))
          .style({ width: `${item.width}%` })
          .children(item.label),
      ),
    );

/** The task list beside the timeline: both draw the same rows at the same height. */
export function ganttBody(h: H, scene: GanttScene) {
  return h.div
    .key(scene.scale)
    .class(SchedulingParts.cls(s.split, w.enter))
    .children(
      h.div
        .class(SchedulingParts.cls(s.tree))
        .attrs({ role: 'group', 'aria-label': scene.labels.resources })
        .children(
          h.div
            .class(SchedulingParts.cls(s.treeHead))
            .style({ height: px(GanttChartState.HEAD_HEIGHT * 2) })
            .children(scene.labels.resources),
          scene.rows.map((row) => treeRow(h, row, scene.labels)),
        ),
      h.div.class(SchedulingParts.cls(s.scroller, w.scroller)).children(
        h.div
          .class(SchedulingParts.cls(s.timeline))
          .style({ width: px(scene.width) })
          .children(
            spans(h, scene.groups),
            spans(h, scene.cells),
            scene.rows.map((row) => lane(h, row)),
            scene.today !== null &&
              h.div
                .class(SchedulingParts.cls(s.today))
                .attr('aria-hidden', 'true')
                .style({ left: `${scene.today}%` }),
          ),
      ),
    );
}
