import type { Update } from '@repo/application/ui/update';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const GalleryChoiceMessage = UiSchema.TaggedEnum({
  Plan: { value: Schema.String },
  Range: { value: Schema.String },
});
export const choiceGallerySpec = {
  name: 'GalleryChoices',
  props: Schema.Struct({ scene: Schema.Literals(['radio-group', 'toggle-group']) }),
  model: Schema.Struct({ plan: Schema.String, range: Schema.String }),
  message: GalleryChoiceMessage,
} as const;
const definition = Component.define(choiceGallerySpec);
export const choiceGalleryState = {
  init: () => ({ plan: 'pro', range: 'week' }),
  update: ($: Update<typeof definition>, message: typeof GalleryChoiceMessage.Type) =>
    message._tag === 'Plan'
      ? $.evolve({ plan: message.value })
      : $.evolve({ range: message.value }),
};
export const densityChoices = [
  ['default', 'r1', 'Default'],
  ['comfortable', 'r2', 'Comfortable'],
  ['compact', 'r3', 'Compact (disabled)'],
  ['spacious', 'r4', 'Spacious'],
] as const;
export const planChoices = [
  ['free', 'p1', 'Free'],
  ['pro', 'p2', 'Pro'],
  ['team', 'p3', 'Team'],
] as const;
export function demoToggles(range: string) {
  return [
    {
      key: 'align',
      type: 'single',
      defaultValue: 'center',
      attrs: { 'aria-label': 'Alignment' },
      labels: ['Left', 'Center', 'Right'],
    },
    {
      key: 'format',
      type: 'multiple',
      defaultValue: ['bold'],
      attrs: { 'aria-label': 'Formatting' },
      labels: ['Bold', 'Italic', 'Underline'],
    },
    {
      key: 'range',
      type: 'single',
      value: range,
      onValueChange: (value: string | string[]) =>
        typeof value === 'string' && value !== ''
          ? GalleryChoiceMessage.Range({ value })
          : undefined,
      spacing: '0',
      attrs: { 'aria-label': 'Range' },
      labels: ['Day', 'Week', 'Month'],
    },
  ] as const;
}
