import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const iconButtonMeta = {
  component: 'iconButton',
  whenNotToUse: [],
  aliases: ['icon-only button', 'toolbar button'],
  example:
    "iconButton(h, { variant: 'outline', corners: 'circle', label: 'Add', onPress: Message.Added() }).children(icon(h, { icon: Plus, size: 16 }))",
} satisfies ComponentMeta;
