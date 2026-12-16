import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const loadingStateMeta = {
  component: 'loadingState',
  whenNotToUse: [],
  aliases: ['busy indicator', 'thinking label'],
  example: "loadingState(h, { key: 'save', label: 'Saving your notes' })",
} satisfies ComponentMeta;
