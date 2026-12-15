import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const copyButtonMeta = {
  component: 'copyButton',
  whenNotToUse: [],
  aliases: ['copy to clipboard'],
  example: "copyButton(h, { key: 'install', value: 'bun add clutch', label: 'Copy command' })",
} satisfies ComponentMeta;
