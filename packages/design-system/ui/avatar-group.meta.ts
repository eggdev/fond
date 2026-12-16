import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const avatarGroupMeta = {
  component: 'avatarGroup',
  whenNotToUse: [],
  aliases: ['avatar stack', 'facepile'],
  example: "avatarGroup(h, { key: 'team', items, size: 'lg', max: 3 })",
} satisfies ComponentMeta;
