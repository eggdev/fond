import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const checkboxMeta = {
  component: 'checkbox',
  whenNotToUse: [],
  aliases: ['tick box', 'check'],
  example:
    "checkbox(h, { key: 'agree', label: 'Accept terms', checked: model.agreed, onToggle: (checked) => Message.ToggleAgreed({ checked }) })",
} satisfies ComponentMeta;
