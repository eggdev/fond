export type Step = {
  readonly title: string;
  readonly description?: string | undefined;
};

/** The indicator's generic words, in English by default. */
export type StepsLabels = {
  /** The list's accessible name. */
  readonly list: string;
  readonly completed: string;
  readonly current: string;
  readonly upcoming: string;
};

export const stepsLabels: StepsLabels = {
  list: 'Steps',
  completed: 'Completed',
  current: 'Current step',
  upcoming: 'Not started',
};

export type StepsOptions = {
  readonly steps: ReadonlyArray<Step>;
  readonly currentStep: number;
  readonly orientation?: 'horizontal' | 'vertical' | undefined;
  readonly labels?: Partial<StepsLabels> | undefined;
  readonly className?: string | undefined;
};

/** The word for a step's state, so a screen reader hears what the marker shows. */
export const stepStateLabel = (labels: StepsLabels, state: ReturnType<typeof stepState>) => {
  if (state === 'completed') {
    return labels.completed;
  }
  return state === 'current' ? labels.current : labels.upcoming;
};

export function stepState(index: number, current: number) {
  if (index < current) {
    return 'completed';
  }
  return index === current ? 'current' : 'inactive';
}
