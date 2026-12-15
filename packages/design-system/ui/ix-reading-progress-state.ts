import type { IxReadingProgressOptions } from '@repo/design-system/ui/ix-reading-progress-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export type IxReadingProgressDerived = {
  readonly step: number;
  readonly steps: number;
  readonly progress: number;
  readonly percent: number;
  readonly minutesLeft: number;
  readonly totalMinutes: number;
  readonly complete: boolean;
  readonly estimate: boolean;
  readonly readout: string;
  readonly finish: string;
  readonly valueText: string;
};

export function clampReadingRatio(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.min(1, value);
}

export function stepFromReadingRatio(ratio: number, steps: number): number {
  const safeSteps = Math.max(1, Math.round(steps));
  return Math.round(clampReadingRatio(ratio) * safeSteps);
}

export function deriveIxReadingProgress(input: {
  readonly step: number;
  readonly steps?: number | undefined;
  readonly words?: number | undefined;
  readonly wordsPerMinute?: number | undefined;
  readonly doneLabel?: string | undefined;
}): IxReadingProgressDerived {
  const steps = Math.max(1, Math.round(input.steps ?? 24));
  const step = Math.min(steps, Math.max(0, Math.round(input.step)));
  const words = Math.max(0, input.words ?? 0);
  const wordsPerMinute = Math.max(1, input.wordsPerMinute ?? 220);
  const doneLabel = input.doneLabel ?? 'End';
  const progress = step / steps;
  const percent = Math.round(progress * 100);
  const totalMinutes = words > 0 ? Math.max(1, Math.ceil(words / wordsPerMinute)) : 0;
  const minutesLeft = words > 0 ? Math.ceil(((1 - progress) * words) / wordsPerMinute) : 0;
  const complete = step >= steps;
  const estimate = words > 0;
  const readout = `${minutesLeft} min left`;
  const finish = `${doneLabel} · ${totalMinutes} min`;
  const valueText = estimate ? `${percent}% read, ${readout}` : `${percent}% read`;

  return {
    step,
    steps,
    progress,
    percent,
    minutesLeft,
    totalMinutes,
    complete,
    estimate,
    readout,
    finish,
    valueText,
  };
}

export const ixReadingProgressMessage = UiSchema.TaggedEnum({
  Read: { step: Schema.Number },
});

export const ixReadingProgressSpec = {
  name: 'IxReadingProgress',
  props: Schema.Struct({
    target: Schema.String,
    scroller: Schema.String,
    progress: Schema.optional(Schema.Number),
    steps: Schema.Number,
    words: Schema.Number,
    wordsPerMinute: Schema.Number,
    label: Schema.String,
    doneLabel: Schema.String,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ step: Schema.Number }),
  message: ixReadingProgressMessage,
} as const;

export function ixReadingProgressProps(options: IxReadingProgressOptions) {
  return {
    target: options.target ?? '',
    scroller: options.scroller ?? '',
    ...(options.progress === undefined ? {} : { progress: options.progress }),
    steps: options.steps ?? 24,
    words: options.words ?? 0,
    wordsPerMinute: options.wordsPerMinute ?? 220,
    label: options.label ?? 'Reading progress',
    doneLabel: options.doneLabel ?? 'End',
    ...(options.className === undefined ? {} : { className: options.className }),
  };
}
