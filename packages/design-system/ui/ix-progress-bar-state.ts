import type { IxProgressBarOptions } from '@repo/design-system/ui/ix-progress-bar-options';

export type IxProgressBarDerived = {
  readonly indeterminate: boolean;
  readonly max: number;
  readonly fraction: number;
  readonly percent: number;
  readonly now: number;
  readonly complete: boolean;
  readonly label: string;
  readonly pendingLabel: string;
  readonly completeLabel: string;
  readonly liveText: string;
  readonly readout: string;
  readonly state: 'indeterminate' | 'determinate' | 'complete';
};

export function deriveIxProgressBar(options: IxProgressBarOptions): IxProgressBarDerived {
  const max = options.max ?? 100;
  const label = options.label ?? 'Progress';
  const pendingLabel = options.pendingLabel ?? 'Working';
  const completeLabel = options.completeLabel ?? 'Complete';
  const indeterminate = options.value === null;
  const fraction =
    options.value === null || max <= 0 || !Number.isFinite(options.value)
      ? 0
      : Math.min(1, Math.max(0, options.value / max));
  const percent = Math.round(fraction * 100);
  const now = Math.round(fraction * max * 100) / 100;
  const complete = !indeterminate && fraction >= 1;
  let liveText = '';
  if (complete) {
    liveText = completeLabel;
  } else if (indeterminate) {
    liveText = pendingLabel;
  }
  const readout = indeterminate ? pendingLabel : `${percent}%`;
  let state: IxProgressBarDerived['state'] = 'determinate';
  if (indeterminate) {
    state = 'indeterminate';
  } else if (complete) {
    state = 'complete';
  }

  return {
    indeterminate,
    max,
    fraction,
    percent,
    now,
    complete,
    label,
    pendingLabel,
    completeLabel,
    liveText,
    readout,
    state,
  };
}
