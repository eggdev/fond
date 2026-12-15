import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const inputCopyMeta = {
  component: 'inputCopy',
  whenNotToUse: [],
  aliases: ['copy field', 'secret field'],
  example: "inputCopy(h, { label: 'API key', value: model.apiKey, onCopy: Message.CopiedKey() })",
} satisfies ComponentMeta;
