# Dates and times

Source of truth: [calendar-options.ts](../../packages/design-system/ui/calendar-options.ts) and [date-range-picker-options.ts](../../packages/design-system/ui/date-range-picker-options.ts).

## Choose the control

```text
Is it one day in a form?
 └── Yes -> DatePicker
Is it a span of days, such as a report period?
 └── Yes -> DateRangePicker, with presets for the common spans
Is it a time of day?
 └── Yes -> TimePicker
Must the month stay open on the page, such as a booking screen?
 └── Yes -> Calendar
```

Every date control takes `today` from the caller. Because: a view never reads the clock, so a test or a journey can fix the day.

## DatePicker and DateRangePicker

A button that names the chosen date and opens a calendar, in a popover on web and a modal on native. `dateRangePicker` takes a required `label`, such as "Report period". It shows above the trigger, as a field's label does, and starts the trigger's accessible name.

- `value` with `onChange` is controlled: the caller stores each pick. `value` alone seeds the picker's own.
- `dateRangePicker` takes `presets`, each `{ label, range: { from, to } }`, in a row above the calendar. The caller builds them from `today`.
- `dateRangePicker` takes `min` and `max` to bound the days a user can pick. It shows 2 months on web and 1 on native; `numberOfMonths` changes it.
- `locale` is a BCP 47 tag, such as `"de-DE"`, for the trigger's words. An unknown tag falls back to English.
- `datePicker` takes `placeholder`. `dateRangePicker` takes `labels` for its placeholder, the preset list's name and Clear. Both default to English.

```ts
// Correct: from apps/web/src/gallery-calendar.ts
dateRangePicker(h, {
  key: 'main',
  label: 'Report period',
  today,
  value: range,
  onChange: (value) => Message.PickedRange({ range: value }),
  presets: rangePresets(today),
  max: today,
});

// Incorrect: a date typed as text, with no calendar and no format check.
input(h, { placeholder: 'MM/DD/YYYY' });
```

## TimePicker

An `HH:MM` field with an AM/PM toggle. `value` is `HH:MM` in 24 hours, and `onChange` hears the same shape.
`labels` names the group and its fields: `group`, `hours`, `minutes`, `am` and `pm`.

## Calendar

The month grid the pickers open, with react-day-picker's props: `mode` `single`, `multiple` or `range`, `selected` with `onSelect`, `disabled` matchers, `numberOfMonths` and `locale` (a date-fns locale).
The arrow keys move between days, Page Up and Page Down change the month, and Enter picks a day.
