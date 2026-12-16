import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const calendarMeta = {
  component: 'calendar',
  whenNotToUse: [],
  aliases: ['month grid', 'day picker'],
  example:
    "calendar(h, { key: 'single', mode: 'single', today, selected: date, onSelect: (value) => Message.PickedDate({ date: value }), disabled: { before: new Date(2026, 11, 3) } })",
} satisfies ComponentMeta;
