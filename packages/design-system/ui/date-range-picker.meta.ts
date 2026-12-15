import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const dateRangePickerMeta = {
  component: 'dateRangePicker',
  whenNotToUse: [],
  aliases: ['range picker', 'date range', 'period picker'],
  example:
    "dateRangePicker(h, { key: 'main', label: 'Report period', today, value: range, onChange: (value) => Message.PickedRange({ range: value }), presets: rangePresets(today), max: today })",
} satisfies ComponentMeta;
