import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const notificationMeta = {
  component: 'notification',
  whenNotToUse: [],
  aliases: ['inbox item', 'alert card'],
  example:
    "notification(h, { title: 'Could not save your notes', description: 'Check your connection and try again.', variant: 'destructive', onDismiss: () => dismiss('save') })",
} satisfies ComponentMeta;
