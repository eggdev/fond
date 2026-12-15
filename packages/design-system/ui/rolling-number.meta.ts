import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const rollingNumberMeta = {
  component: 'rollingNumber',
  whenNotToUse: [],
  aliases: ['ticker', 'odometer', 'animated number'],
  example: 'rollingNumber(h, { value: model.total })',
} satisfies ComponentMeta;
