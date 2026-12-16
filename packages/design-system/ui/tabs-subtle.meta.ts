import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const tabsSubtleMeta = {
  component: 'tabsSubtle',
  whenNotToUse: [],
  aliases: ['quiet tabs'],
  example:
    "tabsSubtle(h, { key: 'members', defaultValue: 'overview', tabs: members.map((t) => t.value), view: (p) => p.root().children(p.list().children(members.map((t) => p.trigger(t.value).children(t.label))), members.map((t) => p.content(t.value)?.children(panels[t.value]))) })",
} satisfies ComponentMeta;
