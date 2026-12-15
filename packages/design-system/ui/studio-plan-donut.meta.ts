import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const studioPlanDonutMeta = {
  component: 'studioPlanDonut',
  whenNotToUse: [],
  aliases: ['plan mix donut'],
  example:
    "studioPlanDonut(h, { key: 'plans', title: 'Members by plan', totalLabel: 'total members', defaultRange: 'month' })",
} satisfies ComponentMeta;
