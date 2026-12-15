import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const ratingMeta = {
  component: 'rating',
  whenNotToUse: [],
  aliases: ['stars', 'star rating'],
  example:
    "rating(h, { key: 'review', label: 'Rating', value: model.stars, onChange: (value) => Message.Rated({ value }) })",
} satisfies ComponentMeta;
