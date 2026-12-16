import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const collapsibleMeta = {
  component: 'collapsible',
  whenNotToUse: [],
  aliases: ['disclosure', 'expander', 'show more'],
  example:
    "collapsible(h, { key: 'repos', defaultOpen: false, view: (c) => c.root().children(h.div.children(heading(h, 4).children('@peduarte starred 3 repositories'), c.trigger().attr('aria-label', 'Toggle')), c.content().children(repos.map(repo))) })",
} satisfies ComponentMeta;
