import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const selectMeta = {
  component: 'select',
  whenNotToUse: [],
  aliases: ['dropdown', 'listbox', 'picker'],
  example:
    "select(h, { key: 'plan', label: 'Plan', value: model.plan, options: [{ value: 'starter', label: 'Starter', hint: 'Free' }, { value: 'team', label: 'Team', hint: '$12 a seat' }], onSelect: (value) => Message.ChosePlan({ value }) })",
} satisfies ComponentMeta;
