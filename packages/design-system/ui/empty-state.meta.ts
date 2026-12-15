import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const emptyStateMeta = {
  component: 'emptyState',
  whenNotToUse: [],
  aliases: ['empty', 'blank state', 'zero state', 'no results'],
  example:
    "emptyState(h, { title: 'Start writing', description: 'No notes yet. Type a title above, then press Add.' })",
} satisfies ComponentMeta;
