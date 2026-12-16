import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const carouselMeta = {
  component: 'carousel',
  whenNotToUse: [],
  aliases: ['slideshow', 'image gallery'],
  example:
    "carousel(h, { key: 'carousel-api', count: letters.length, index: model.current, onSelect: ({ index }) => Message.Selected({ index }), view: (c) => [c.content().children(slides), c.previous(), c.next()] })",
} satisfies ComponentMeta;
