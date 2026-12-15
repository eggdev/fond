import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const tooltipMeta = {
  component: 'tooltip',
  whenNotToUse: [],
  aliases: ['hint', 'title tip'],
  example:
    "tooltip(h, { key: 'add', view: (t) => h.div.children(t.trigger(button(h, { variant: 'outline', label: 'Add' })), t.content().children('Add to library')) })",
} satisfies ComponentMeta;
