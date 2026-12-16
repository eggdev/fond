import * as GanttChartState from '@repo/design-system/ui/gantt-chart-state';
import type { GanttRow, GanttScene } from '@repo/design-system/ui/gantt-chart-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { icon } from '@repo/design-system/ui/native/icon';
import * as SchedulingParts from '@repo/design-system/ui/native/internal/scheduling-parts';
import { scheduling } from '@repo/design-system/ui/native/styles/scheduling';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown, ChevronRight } from 'lucide';

type H = ThemedH<typeof GanttChartState.ganttMessage.Type>;
/** Points of indent for each level of the tree. */
const INDENT = 16;

function treeRow(h: H, row: GanttRow, labels: GanttScene['labels']) {
  const st = scheduling(h.reads.theme);
  return h.view
    .key(row.id)
    .style({
      ...st.treeRow.view,
      ...(row.selected && st.treeRowSelected.view),
      height: GanttChartState.ROW_HEIGHT,
      paddingLeft: row.depth * INDENT,
    })
    .children(
      row.group
        ? SchedulingParts.press(
            h,
            GanttChartState.ganttMessage.Toggled({ id: row.id }),
            fillLabel(row.collapsed ? labels.expand : labels.collapse, { title: row.title }),
          )
            .prop('accessibilityState', { expanded: !row.collapsed })
            .style(st.toggle.view)
            .children(
              icon(h, {
                icon: row.collapsed ? ChevronRight : ChevronDown,
                size: 16,
                color: h.reads.theme.fgMuted,
              }),
            )
        : h.view.prop('accessibilityElementsHidden', true).style(st.toggle.view),
      SchedulingParts.press(
        h,
        GanttChartState.ganttMessage.Selected({ id: row.id }),
        row.title,
        row.selected,
      )
        .style(st.treeTitle.view)
        .children(
          h.text
            .style(SchedulingParts.textStyle(st.treeTitle, row.group && st.treeTitleGroup))
            .prop('numberOfLines', 1)
            .children(row.title),
        ),
    );
}

function lane(h: H, row: GanttRow) {
  const st = scheduling(h.reads.theme);
  const { bar } = row;
  const geometry = (inset: number) => ({
    left: `${bar?.left ?? 0}%` as const,
    width: `${bar?.width ?? 0}%` as const,
    top: inset,
    height: GanttChartState.ROW_HEIGHT - inset * 2,
  });
  const filled = h.view.prop('accessibilityElementsHidden', true).style({
    ...st.barFill.view,
    ...SchedulingParts.fills(st)[row.color],
    width: `${row.progress}%`,
  });
  const content = () => {
    if (bar === null) {
      return null;
    }
    return row.group
      ? h.view
          .key('bar')
          .prop('accessible', true)
          .prop('accessibilityRole', 'image')
          .prop('accessibilityLabel', row.label)
          .style({ ...st.bar.view, ...st.barGroup.view, ...geometry(14) })
          .children(filled)
      : SchedulingParts.press(
          h,
          GanttChartState.ganttMessage.Selected({ id: row.id }),
          row.label,
          row.selected,
        )
          .key('bar')
          .style({
            ...st.bar.view,
            ...(row.selected && st.barSelected.view),
            ...geometry(10),
          })
          .children(filled);
  };
  return h.view
    .key(row.id)
    .style({ ...st.lane.view, height: GanttChartState.ROW_HEIGHT })
    .children(content());
}

const spans = (
  h: H,
  items: ReadonlyArray<{ key: string; label: string; width: number; weekend?: boolean }>,
) => {
  const st = scheduling(h.reads.theme);
  return h.view
    .style({ ...st.rowLine.view, height: GanttChartState.HEAD_HEIGHT })
    .prop('accessibilityElementsHidden', true)
    .children(
      items.map((item) =>
        h.view
          .key(item.key)
          .style({
            ...st.span.view,
            ...(item.weekend === true && st.spanWeekend.view),
            width: `${item.width}%`,
          })
          .children(
            h.text
              .style(SchedulingParts.textStyle(st.span))
              .prop('numberOfLines', 1)
              .children(item.label),
          ),
      ),
    );
};

/** The task list beside the timeline: both draw the same rows at the same height. */
export function ganttBody(h: H, scene: GanttScene) {
  const st = scheduling(h.reads.theme);
  return h.view
    .key(scene.scale)
    .style(st.split.view)
    .children(
      h.view
        .style(st.tree.view)
        .prop('accessibilityLabel', scene.labels.resources)
        .children(
          h.view
            .style({ ...st.treeHead.view, height: GanttChartState.HEAD_HEIGHT * 2 })
            .children(
              h.text.style(SchedulingParts.textStyle(st.treeHead)).children(scene.labels.resources),
            ),
          scene.rows.map((row) => treeRow(h, row, scene.labels)),
        ),
      h.scroll
        .horizontal()
        .style(st.scroller.view)
        .children(
          h.view.style({ ...st.timeline.view, width: scene.width }).children(
            spans(h, scene.groups),
            spans(h, scene.cells),
            scene.rows.map((row) => lane(h, row)),
            scene.today !== null &&
              h.view
                .prop('accessibilityElementsHidden', true)
                .style({ ...st.today.view, left: `${scene.today}%` }),
          ),
        ),
    );
}
