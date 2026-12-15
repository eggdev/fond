import type { IxBlurUpRadius } from '@repo/design-system/ui/ix-blur-up-image-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixBlurUpStatusSchema = Schema.Literals(['loading', 'ready', 'error']);

export const ixBlurUpImageMessage = UiSchema.TaggedEnum({
  Settled: { status: ixBlurUpStatusSchema, instant: Schema.Boolean },
});

export const ixBlurUpImageEvents = UiSchema.TaggedEnum({
  Ready: {},
  Failed: {},
});

export const ixBlurUpImageSpec = {
  name: 'IxBlurUpImage',
  props: Schema.Struct({
    src: Schema.String,
    srcSet: Schema.String,
  }),
  model: Schema.Struct({
    status: ixBlurUpStatusSchema,
    instant: Schema.Boolean,
  }),
  message: ixBlurUpImageMessage,
  events: ixBlurUpImageEvents,
} as const;

export type IxBlurUpRadiusVariant = 'radiusSm' | 'radiusMd' | 'radiusLg' | 'radiusXl';

const radiusVariants: globalThis.Record<IxBlurUpRadius, IxBlurUpRadiusVariant> = {
  5: 'radiusSm',
  6: 'radiusSm',
  9: 'radiusMd',
  11: 'radiusLg',
  14: 'radiusXl',
};

export function blurUpRadiusVariant(radius: IxBlurUpRadius): IxBlurUpRadiusVariant {
  return radiusVariants[radius];
}

export function blurUpAspectRatio(width: number, height: number): number {
  return width > 0 && height > 0 ? width / height : 1;
}
