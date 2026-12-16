import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

/**
 * A skeleton takes the shape of the content it stands for, so the caller sets
 * its `height`, and its `width` when it is not the container's. Its size is a
 * prop, so no class restyles it. docs/design/feedback.md holds the rule.
 */
export const skeletonMeta = {
  component: 'skeleton',
  whenNotToUse: [
    {
      when: 'A wait inside a button',
      why: 'The button shows its own spinner and keeps its label.',
      instead: 'button',
    },
  ],
  example: "skeleton(h, { height: 10, width: 80, className: 'max-w-full' })",
} satisfies ComponentMeta;
