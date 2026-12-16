import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockRangePickerMeta = {
  component: 'blockRangePicker',
  whenNotToUse: [],
  aliases: ['period picker', 'range pills', 'segmented range'],
  example:
    "blockRangePicker(h, { key: 'budget-variance-period', label: labels.period, options: p.periods, value: period, onChange: (value) => Message.PickedPeriod({ period: value }) })",
} satisfies ComponentMeta;
