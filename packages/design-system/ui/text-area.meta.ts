import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const textAreaMeta = {
  component: 'textArea',
  whenNotToUse: [
    {
      when: 'A form field with hideLabel, so its placeholder is the only visible label',
      why: 'a placeholder disappears on the first keystroke (DESIGN.md rule 4); hideLabel is for a composer whose purpose the screen already shows',
      instead: 'textArea with its visible label',
    },
  ],
  aliases: ['textarea', 'multi-line input', 'comment box', 'reply box'],
  replaces: ['textarea'],
  example:
    "textArea(h, { label: 'Reply', description: 'The customer gets this reply by email.', value: model.reply, maxLength: 280, error: model.error ?? undefined, required: true, onUpdate: (value) => Message.Edited({ value }), onSubmit: Message.Sent() })",
} satisfies ComponentMeta;
