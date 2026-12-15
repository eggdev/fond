# Schedules and filters

Source of truth: [event-calendar-options.ts](../../packages/design-system/ui/event-calendar-options.ts), [gantt-chart-options.ts](../../packages/design-system/ui/gantt-chart-options.ts) and [filter-builder-options.ts](../../packages/design-system/ui/filter-builder-options.ts).

## Choose the view

```text
Events at times of day, by month, week, day or agenda?
 └── EventCalendar
Tasks that span days, nested under each other, with progress?
 └── GanttChart
Rules that narrow a long list, such as "Priority is Urgent"?
 └── FilterBuilder (a few fixed filters stay a ToggleGroup)
```

## EventCalendar and GanttChart

Both take `today` in epoch milliseconds from the caller, so a view never reads the clock, and a required `label` that names the grid.

- `events` (`{ id, title, start, end, allDay, color }`) or `tasks` (with `parent` and `progress`) are the caller's.
- `defaultView` or `defaultScale` and `defaultDate` pick where they open. `onRangeChange` and `onScaleChange` report a change.
- `onEventSelect` and `onTaskSelect` report a selection. With `onEventCreate`, the calendar draws an Add event button. A press proposes a one-hour event with its own id; add it to `events` to keep it.
- A chart with no tasks says so and how to add one. `emptyAction` (`{ label, onPress }`) adds the button for that step.
- `status: 'loading'` holds the grid's place and marks it busy. `status: 'error'` shows `errorMessage` with Retry when `onRetry` is passed.
- `locale` words the dates and times, and `labels` holds the generic words, such as Today, the view names and the chart's `quarterName`, "Q{quarter} {year}".

```ts
// Correct: from apps/web/src/gallery-scheduling.ts
eventCalendar(h, {
  key: 'event-calendar',
  today: now,
  events: model.events,
  defaultView: 'week',
  label: 'Team calendar',
  onEventCreate: (event) => CalendarMessage.Created({ event }),
});
```

## FilterBuilder

A row of rule chips over `fields`, each a `select` field with `options` or a `text` field. `onChange` reports the whole set of rules after each change, and `defaultRules` seeds it.
`labels` holds the toolbar's words, such as Add filter, the search prompts and the chip menu. A field's `operatorLabels` rewords its operators.
