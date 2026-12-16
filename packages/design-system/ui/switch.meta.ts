import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const switchMeta = {
  component: 'switchControl',
  whenNotToUse: [
    {
      when: 'A Switch in a settings row named only by aria-label',
      why: 'the row title is the name a sighted user reads, so the switch needs a visible label tied to it, not a hidden one',
      instead: 'switchControl with a visible label tied to the row title',
    },
  ],
  aliases: ['toggle switch', 'on-off'],
  example:
    "switchControl(h, { label: 'Enable alerts', checked: model.alerts, onToggle: (checked) => Message.ToggleAlerts({ checked }) })",
} satisfies ComponentMeta;
