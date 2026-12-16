import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const commandMeta = {
  component: 'command',
  whenNotToUse: [],
  aliases: ['command palette', 'command menu', 'cmdk'],
  example:
    "command(h, { key: 'inline', label: 'Search commands', view: (c) => [c.input({ placeholder: 'Type a command or search...' }), c.list({}, c.empty({}, 'No results found.'), c.group({ heading: 'Suggestions' }, c.item({ value: 'calendar' }, 'Calendar')))] })",
} satisfies ComponentMeta;
