import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const dropdownMenuMeta = {
  component: 'dropdownMenu',
  whenNotToUse: [],
  aliases: ['menu button', 'actions menu', 'kebab menu'],
  example:
    "dropdownMenu(h, { key: 'view', trigger: { label: 'View', variant: 'outline' }, nodes: [menuLabel({}, 'Appearance'), menuSeparator(), menuCheckboxItem({ value: 'urls', checked: model.urls, onCheckedChange: (value) => Choice.SetUrls({ value }) }, 'Show full URLs')] })",
} satisfies ComponentMeta;
