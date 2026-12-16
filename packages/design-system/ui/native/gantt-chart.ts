import * as Native from '@effect/ui-native/Native';
import type { GanttChartOptions } from '@repo/design-system/ui/gantt-chart-options';
import * as GanttChartScale from '@repo/design-system/ui/gantt-chart-scale';
import * as GanttChartState from '@repo/design-system/ui/gantt-chart-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { button } from '@repo/design-system/ui/native/button';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import * as DataState from '@repo/design-system/ui/native/internal/data-state';
import { ganttBody } from '@repo/design-system/ui/native/internal/gantt-chart-views';
import * as SchedulingParts from '@repo/design-system/ui/native/internal/scheduling-parts';
import { scheduling } from '@repo/design-system/ui/native/styles/scheduling';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Theme from '@repo/design-system/ui/native/theme';

const Control = Native.component({
  ...GanttChartState.ganttSpec,
  reads: Theme.nativeThemeReads,
}).make({
  ...GanttChartState.ganttBehavior,
  view: (h, model) => {
    const scene = GanttChartState.ganttScene(h.props, model);
    const st = scheduling(h.reads.theme);
    const { selected } = scene;
    const zoom = (label: string, direction: number, enabled: boolean) =>
      button(h, {
        variant: 'ghost',
        size: 'sm',
        label,
        disabled: !enabled,
        onPress: GanttChartState.ganttMessage.Zoomed({ direction }),
      });
    return h.view
      .style(st.root.view)
      .prop('accessibilityLabel', scene.label)
      .children(
        SchedulingParts.toolbar(h, {
          title: scene.title,
          today: GanttChartState.ganttMessage.WentToday(),
          step: (direction) => GanttChartState.ganttMessage.Stepped({ direction }),
          words: scene.labels,
          views: GanttChartScale.ganttScales.map((scale) => ({
            label: scene.labels[scale],
            active: scale === scene.scale,
            press: GanttChartState.ganttMessage.ScaleChosen({ scale }),
          })),
          extra: [
            zoom(scene.labels.zoomOut, 1, scene.canZoomOut),
            zoom(scene.labels.zoomIn, -1, scene.canZoomIn),
          ],
        }),
        h.props.status === 'error' &&
          DataState.dataError(h, {
            message: h.props.errorMessage === '' ? scene.labels.error : h.props.errorMessage,
            retryLabel: scene.labels.retry,
            onRetry: h.props.canRetry ? GanttChartState.ganttMessage.Retried() : undefined,
          }),
        h.props.status === 'loading' &&
          SchedulingParts.loadingBody(h, scene.labels.loading, GanttChartState.ganttLoadingShape),
        h.props.status === 'ready' &&
          h.props.tasks.length === 0 &&
          emptyState(h, {
            title: scene.labels.empty,
            description: scene.labels.emptyDescription,
            action:
              h.props.emptyActionLabel === ''
                ? undefined
                : button(h, {
                    label: h.props.emptyActionLabel,
                    variant: 'primary',
                    onPress: GanttChartState.ganttMessage.EmptyActionPressed(),
                  }),
          }),
        h.props.status === 'ready' && h.props.tasks.length > 0 && ganttBody(h, scene),
        selected !== null &&
          SchedulingParts.detail(h, {
            color: selected.color,
            title: selected.title,
            lines: [
              selected.range,
              fillLabel(scene.labels.complete, { percent: selected.progress }),
            ],
            close: GanttChartState.ganttMessage.Selected({ id: selected.id }),
            words: scene.labels,
          }),
      );
  },
});

/**
 * A Gantt chart: a task list beside a timeline of bars, a Day, Week, Month,
 * Quarter and Year scale with zoom buttons, and the details of the selected
 * task under the chart. A group folds away its tasks and draws a summary bar.
 */
export function ganttChart<M>(h: ThemedH<M>, options: GanttChartOptions<M>) {
  return Control(h, GanttChartState.ganttBindings(options));
}
