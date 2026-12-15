import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const textareaMeta = {
  component: 'textarea',
  whenNotToUse: [
    {
      when: 'A form field, a reply box or any text the user types and reads back',
      why: 'Textarea is the bare box with no label, error or count, so block files name it with a placeholder or an aria-label alone',
      instead: 'textArea',
    },
  ],
  example: "textarea(h).attr('aria-label', 'Message').attr('rows', '3')",
} satisfies ComponentMeta;
