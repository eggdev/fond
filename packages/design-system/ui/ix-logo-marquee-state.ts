import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const MARQUEE_RAMP = 0.19;
export const MARQUEE_SETTLE = 0.16;
export const MARQUEE_MAX_COPIES = 14;

export const ixMarqueeDirectionSchema = Schema.Literals(['left', 'right']);

export const ixLogoMarqueeMessage = UiSchema.TaggedEnum({
  MeasuredCopies: { copies: Schema.Number },
  HeldChanged: { held: Schema.Boolean },
  Selected: { id: Schema.String },
});

export const ixLogoMarqueeEvents = UiSchema.TaggedEnum({
  Selected: { id: Schema.String },
});

export const ixLogoMarqueeSpec = {
  name: 'IxLogoMarquee',
  props: Schema.Struct({
    speed: Schema.Number,
    direction: ixMarqueeDirectionSchema,
    gap: Schema.Number,
    paused: Schema.Boolean,
    reduced: Schema.Boolean,
  }),
  model: Schema.Struct({
    copies: Schema.Number,
    held: Schema.Boolean,
  }),
  message: ixLogoMarqueeMessage,
  events: ixLogoMarqueeEvents,
} as const;

export function clampMarquee(value: number, min: number, max: number): number {
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

export function foldMarqueeOffset(offset: number, loop: number): number {
  const remainder = offset % loop;
  return remainder > 0 ? remainder - loop : remainder;
}

export function marqueeCopyCount(room: number, loop: number, reduced: boolean): number {
  if (reduced || loop <= 0) {
    return 4;
  }
  return clampMarquee(Math.ceil(room / loop) + 3, 4, MARQUEE_MAX_COPIES);
}
