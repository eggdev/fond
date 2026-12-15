import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const toggleMeta = {
  component: 'toggle',
  whenNotToUse: [],
  aliases: ['toggle button', 'pressed button'],
  example:
    "toggle(h, { key: 'bold', pressed: model.bold, attrs: { 'aria-label': 'Bold' }, onPressedChange: (pressed) => Message.SetBold({ pressed }), children: [icon(h, { icon: Bold, size: 16 })] })",
} satisfies ComponentMeta;
