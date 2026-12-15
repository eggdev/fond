import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const tabBarMeta = {
  component: 'tabBar',
  whenNotToUse: [
    {
      when: 'Switching sections or filters inside a single screen',
      why: 'A bottom tab bar navigates between top-level app destinations, not local panes.',
      instead: 'tabs',
    },
    {
      when: 'Rendering desktop navigation at 64rem and wider',
      why: 'Desktop layouts use a persistent side rail rather than a bottom bar.',
      instead: 'sidebar',
    },
  ],
  aliases: ['bottom tabs', 'mobile navigation', 'bottom bar', 'tab bar'],
  example:
    "tabBar(h, { label: 'Primary navigation', items: [{ key: 'today', label: 'Today', icon: Sun, active: true, href: '/today', onPress: Message.Went({ to: 'today' }) }] })",
} satisfies ComponentMeta;
