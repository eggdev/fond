import type { IxNewItemsAnchor } from '@repo/design-system/ui/ix-new-items-pill-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixNewItemsAnchorSchema = Schema.Literals(['top', 'bottom']);

export const ixNewItemsPillMessage = UiSchema.TaggedEnum({
  Pressed: {},
});

export const ixNewItemsPillEvents = UiSchema.TaggedEnum({
  Flushed: { count: Schema.Number },
});

export const ixNewItemsPillSpec = {
  name: 'IxNewItemsPill',
  props: Schema.Struct({
    count: Schema.Number,
    anchor: ixNewItemsAnchorSchema,
    max: Schema.Number,
  }),
  model: Schema.Null,
  message: ixNewItemsPillMessage,
  events: ixNewItemsPillEvents,
} as const;

export function defaultNewItemsLabel(count: number): string {
  return `${count} new ${count === 1 ? 'item' : 'items'}`;
}

export function formatNewItemsPhrase(
  count: number,
  max = 99,
  label: (count: number) => string = defaultNewItemsLabel,
): string {
  if (count <= 0) {
    return '';
  }
  return count > max ? `${max}+ new items` : label(count);
}

export function isNewItemsAnchorBottom(anchor: IxNewItemsAnchor): boolean {
  return anchor === 'bottom';
}

export const ixNewItemsArrowIcon = [
  ['path', { d: 'M12 19V5' }],
  ['path', { d: 'm5 12 7-7 7 7' }],
] as const;
