import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const toastMeta = {
  component: 'toast',
  whenNotToUse: [],
  aliases: ['notification toast', 'snackbar'],
  example:
    "toast.success({ title: 'Draft saved', description: 'Everyone on the team sees the new version.' })",
} satisfies ComponentMeta;
