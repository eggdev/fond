import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const listMeta = {
  component: 'list',
  whenNotToUse: [
    {
      when: 'Navigation drawn as list rows with a per-row "Open" button',
      why: 'a list of Open buttons hides which destination is active',
      instead:
        'sidebarItem on desktop or platform tabs on a phone. See docs/design/mobile-navigation.md.',
    },
  ],
  aliases: ['stack of rows'],
  example:
    "list(h).children(listItem(h).children(text(h).children(model.signedInEmail)), listItem(h).children(button(h, { label: 'Sign out', variant: 'secondary', onPress: AuthMessage.SignedOut() })))",
} satisfies ComponentMeta;
