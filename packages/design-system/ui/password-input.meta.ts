import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const passwordInputMeta = {
  component: 'passwordInput',
  whenNotToUse: [],
  aliases: ['secret input', 'show password'],
  example:
    "field(h, { label: 'Password', children: passwordInput(h, { key: 'password', attrs: { autocomplete: 'current-password' } }) })",
} satisfies ComponentMeta;
