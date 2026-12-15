import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const avatarMeta = {
  component: 'avatar',
  whenNotToUse: [],
  aliases: ['profile picture', 'user image'],
  example:
    "avatar(h, { key: 'grace', src: avatarImage, view: (a) => a.root().children(a.image({ alt: 'Grace Hopper' }), a.fallback()?.children('GH')) })",
} satisfies ComponentMeta;
