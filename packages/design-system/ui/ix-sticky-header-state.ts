import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export function condenseProgress(scrollTop: number, range = 48): number {
  return Math.min(1, Math.max(0, scrollTop / Math.max(1, range)));
}

export function condenseRamp(
  progress: number,
  from: number,
  to: number,
  outFrom: number,
  outTo: number,
): number {
  const t = Math.min(1, Math.max(0, (progress - from) / (to - from)));
  return outFrom + (outTo - outFrom) * t;
}

export function stickyHeaderMetrics(expandedHeight = 68, compactHeight = 48) {
  const tall = Math.max(expandedHeight, compactHeight);
  const short = Math.min(expandedHeight, compactHeight);
  const travel = Math.max(1, tall - short);
  const range = Math.max(64, travel * 3);
  return { tall, short, travel, range } as const;
}

export function stickyHeaderFrame(progress: number, tall: number, travel: number) {
  const clamped = Math.min(1, Math.max(0, progress));
  const smallOpacity = condenseRamp(clamped, 0.55, 0.9, 0, 1);
  return {
    plateScaleY: (tall - travel * clamped) / tall,
    edgeY: tall - travel * clamped,
    edgeOpacity: condenseRamp(clamped, 0, 0.12, 0, 1),
    bigOpacity: condenseRamp(clamped, 0, 0.45, 1, 0),
    bigY: -travel * clamped,
    bigScale: 1 - 0.05 * clamped,
    smallOpacity,
    smallY: (1 - smallOpacity) * 6,
    condensed: clamped >= 1,
  } as const;
}

export const ixStickyHeaderMessage = UiSchema.TaggedEnum({
  Scrolled: { scrollTop: Schema.Number },
  Condensed: { value: Schema.Boolean },
});

export const ixStickyHeaderSpec = {
  name: 'IxStickyHeader',
  props: Schema.Struct({
    tall: Schema.Number,
    travel: Schema.Number,
    range: Schema.Number,
  }),
  model: Schema.Struct({
    condensed: Schema.Boolean,
    progress: Schema.Number,
  }),
  message: ixStickyHeaderMessage,
} as const;

export type IxStickyHeaderProps = typeof ixStickyHeaderSpec.props.Type;
export type IxStickyHeaderModel = typeof ixStickyHeaderSpec.model.Type;
