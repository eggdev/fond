import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const tagInputMeta = {
  component: 'tagInput',
  whenNotToUse: [],
  aliases: ['chips input', 'token input'],
  example:
    "field(h, { label: 'Labels', children: tagInput(h, { key: 'labels', value: model.labels, placeholder: 'Add a label', maxTags: 5, onChange: (tags) => Message.SetLabels({ tags }) }) })",
} satisfies ComponentMeta;
