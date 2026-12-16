import type { SchedulingColor } from '@repo/design-system/ui/event-calendar-options';

export type GanttScale = 'day' | 'week' | 'month' | 'quarter' | 'year';

export type GanttTask = {
  readonly id: string;
  readonly title: string;
  /** The id of the group this row sits under. */
  readonly parent?: string | undefined;
  /** Epoch milliseconds. A group ignores both: its children set them. */
  readonly start: number;
  /** Epoch milliseconds, exclusive. */
  readonly end: number;
  /** 0 to 100. */
  readonly progress?: number | undefined;
  readonly color?: SchedulingColor | undefined;
};

/** The chart's generic words, in English by default. `{title}`, `{percent}`, `{quarter}` and `{year}` are filled in. */
export type GanttChartLabels = {
  /** The scale switch's name. */
  readonly views: string;
  readonly day: string;
  readonly week: string;
  readonly month: string;
  readonly quarter: string;
  readonly year: string;
  /** A quarter in the timeline, such as "Q3 2026". */
  readonly quarterName: string;
  readonly today: string;
  readonly previous: string;
  readonly next: string;
  readonly close: string;
  readonly details: string;
  readonly zoomIn: string;
  readonly zoomOut: string;
  readonly expand: string;
  readonly collapse: string;
  readonly complete: string;
  /** The heading of the task list. */
  readonly resources: string;
  readonly retry: string;
  readonly error: string;
  readonly loading: string;
  /** The title and the next step when the plan has no tasks. */
  readonly empty: string;
  readonly emptyDescription: string;
};

export const ganttChartLabels: GanttChartLabels = {
  views: 'Scale',
  day: 'Day',
  week: 'Week',
  month: 'Month',
  quarter: 'Quarter',
  year: 'Year',
  quarterName: 'Q{quarter} {year}',
  today: 'Today',
  previous: 'Previous',
  next: 'Next',
  close: 'Close',
  details: 'Details of {title}',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  expand: 'Expand {title}',
  collapse: 'Collapse {title}',
  complete: '{percent}% complete',
  resources: 'Resources',
  retry: 'Retry',
  error: 'The plan could not load. Check your connection.',
  loading: 'Loading the plan',
  empty: 'No tasks yet',
  emptyDescription: 'Tasks you add appear here on the timeline.',
};

export type GanttChartOptions<M> = {
  /** Tells two charts in one view apart. */
  readonly key?: string | undefined;
  /** Now, in epoch milliseconds: the line for today and where Today goes. The caller reads the clock. */
  readonly today: number;
  readonly tasks: ReadonlyArray<GanttTask>;
  readonly defaultScale?: GanttScale | undefined;
  /** A day to center on, in epoch milliseconds. Left out, `today`. */
  readonly defaultDate?: number | undefined;
  /** The chart's accessible name, such as "Launch plan". */
  readonly label: string;
  /** A BCP 47 tag for dates, such as `"de-DE"`. Default: the runtime's locale. */
  readonly locale?: string | undefined;
  /** `loading` marks the chart busy and holds its place; `error` shows `errorMessage` and Retry. */
  readonly status?: 'ready' | 'loading' | 'error' | undefined;
  readonly errorMessage?: string | undefined;
  readonly onRetry?: (() => M | undefined) | undefined;
  readonly labels?: Partial<GanttChartLabels> | undefined;
  /** A task was selected for inspection. */
  readonly onTaskSelect?: ((id: string) => M | undefined) | undefined;
  /** The scale changed, by the scale buttons or the zoom buttons. */
  readonly onScaleChange?: ((scale: GanttScale) => M | undefined) | undefined;
  /** The empty plan's button, such as Add a task. Left out, the empty plan draws no button. */
  readonly emptyAction?:
    | { readonly label: string; readonly onPress: () => M | undefined }
    | undefined;
};
