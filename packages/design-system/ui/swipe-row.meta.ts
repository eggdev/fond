import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const swipeRowMeta = {
  component: 'swipeRow',
  whenNotToUse: [
    {
      when: 'The row has no quick status or contextual action, or the screen runs only on desktop web',
      why: 'Swipe actions are a touch accelerator and must never trap mouse-only users.',
      instead: 'item',
    },
  ],
  aliases: [
    'swipeable row',
    'swipe actions',
    'leading swipe',
    'trailing swipe',
    'contextual row actions',
    'dual-threshold swipe',
  ],
  example:
    "swipeRow(h, { key: row.id, leadingPrimary: { label: 'Done', icon: Check, tone: 'success', onTrigger: Msg.Done() }, children: content })",
} satisfies ComponentMeta;
