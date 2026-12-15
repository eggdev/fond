import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const popoverMeta = {
  component: 'popover',
  whenNotToUse: [],
  aliases: ['popup', 'flyout'],
  example:
    "popover(h, { key: 'arrow', sideOffset: 8, collisionPadding: 8, view: (p) => h.div.children(p.trigger(button(h, { variant: 'outline' })).children('With arrow'), p.content({ width: 224, arrow: true })?.children(text(h).children('Points at its trigger.'))) })",
} satisfies ComponentMeta;
