import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const screenMeta = {
  component: 'screen',
  whenNotToUse: [],
  aliases: ['page', 'main'],
  example:
    "screen(h).children(emptyState(h, { title: 'Page not found', description: 'This link no longer works.', action: button(h, { label: 'Go to notes', variant: 'primary', element: h.a.attr('href', '/notes') }) }))",
} satisfies ComponentMeta;
