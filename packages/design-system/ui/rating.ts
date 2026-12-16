import type { RatingOptions } from '@repo/design-system/ui/choice-options';
import type { IconShape } from '@repo/design-system/ui/options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const RatingMessage = UiSchema.TaggedEnum({
  Hover: { value: Schema.NullOr(Schema.Number) },
  Pick: { value: Schema.Number },
});
export const RatingEvent = UiSchema.TaggedEnum({ Changed: { value: Schema.Number } });
export const ratingSpec = {
  name: 'DesignSystemRating',
  props: Schema.Struct({
    value: Schema.Number,
    count: Schema.Number,
    readonly: Schema.Boolean,
    size: Schema.Number,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ hover: Schema.NullOr(Schema.Number) }),
  message: RatingMessage,
  events: RatingEvent,
} as const;
export function ratingProps<M>(o: RatingOptions<M>) {
  return {
    key: o.key,
    props: {
      value: o.value ?? 0,
      count: Math.max(0, Math.floor(o.max ?? 5)),
      readonly: o.readonly === true,
      size: { sm: 16, md: 20, lg: 24 }[o.size ?? 'md'],
      className: o.className,
    },
    onEmit: { Changed: ({ value }: { value: number }) => o.onChange?.(value) },
  };
}
export const starIcon = (filled: boolean): IconShape[] => [
  [
    'path',
    {
      d: 'M11.526 2.295a.53.53 0 0 1 .948 0l2.304 4.669a2.12 2.12 0 0 0 1.595 1.16l5.153.749a.53.53 0 0 1 .293.904l-3.728 3.632a2.12 2.12 0 0 0-.61 1.876l.88 5.13a.53.53 0 0 1-.77.56l-4.605-2.421a2.12 2.12 0 0 0-1.972 0L6.409 20.97a.53.53 0 0 1-.77-.56l.88-5.13a2.12 2.12 0 0 0-.61-1.875L2.18 9.775a.53.53 0 0 1 .294-.904l5.152-.749a2.12 2.12 0 0 0 1.596-1.16z',
      fill: filled ? 'currentColor' : 'none',
    },
  ],
];
