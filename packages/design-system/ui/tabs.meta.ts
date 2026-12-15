import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const tabsMeta = {
  component: 'tabs',
  whenNotToUse: [
    {
      when: 'Moving between primary destinations on a phone',
      why: 'these tabs switch panels within one screen and do not own navigation stacks',
      instead: 'Use platform navigation tabs and keep each destination’s place.',
    },
  ],
  aliases: ['tab bar', 'segmented views'],
  example:
    "tabs(h, { key: 'settings', value: model.tab, tabs: [{ value: 'account', label: 'Account' }, { value: 'billing', label: 'Billing' }], onSelect: (value) => Message.ChoseTab({ value }) })",
} satisfies ComponentMeta;
