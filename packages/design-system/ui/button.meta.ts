import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

/**
 * The Button meta. The limit restates DESIGN.md rule 3 (one primary action
 * per view); the `whenNotToUse` line is the owner's (decision 5 of the
 * design-system conversion, 2026-12-08).
 */
export const buttonMeta = {
  component: 'button',
  whenNotToUse: [
    {
      when: 'A press that only changes the route, such as opening another screen',
      why: 'a link keeps the address, opens in a new tab and reads as navigation to a screen reader, and a button does none of that',
      instead: 'a link (button with an h.a element and an href) or sidebarItem',
    },
  ],
  limits: { maxPerView: { prop: 'variant', value: 'primary', max: 1 } },
  aliases: ['CTA', 'action button'],
  replaces: ['button'],
  example:
    "button(h, { label: 'Add', variant: 'primary', size: 'sm', onPress: NotesMessage.SubmittedNote() })",
} satisfies ComponentMeta;
