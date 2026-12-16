/** Progress shapes supported by the onboarding stepper variants. */
export type OnboardingProgressStyle =
  | 'dots'
  | 'segments'
  | 'numbers'
  | 'rail'
  | 'path'
  | 'fraction'
  | 'circle'
  | 'vertical'
  | 'underline';

/** Controls how much step copy appears beside the progress shape. */
export type OnboardingLabelMode = 'none' | 'current' | 'all';
export type OnboardingDirection = 1 | -1;

export type OnboardingMotion = {
  readonly offset: number;
  readonly stiffness: number;
  readonly damping: number;
  readonly mass: number;
  readonly exitDuration: number;
};

export type OnboardingStepperStep<Content = unknown> = {
  readonly id: string;
  readonly label: string;
  readonly title: string;
  readonly description?: string | undefined;
  readonly content?: Content | undefined;
  readonly complete?: boolean | undefined;
};

export type OnboardingStepperOptions<Message, Content = unknown> = {
  readonly key?: string | undefined;
  readonly steps: ReadonlyArray<OnboardingStepperStep<Content>>;
  readonly index?: number | undefined;
  readonly defaultIndex?: number | undefined;
  readonly onIndexChange?:
    | ((index: number, direction: OnboardingDirection) => Message | undefined)
    | undefined;
  readonly complete?: boolean | undefined;
  readonly completion?: Content | undefined;
  readonly onComplete?: (() => Message | undefined) | undefined;
  readonly onSkip?: (() => Message | undefined) | undefined;
  readonly progressStyle?: OnboardingProgressStyle | undefined;
  readonly labelMode?: OnboardingLabelMode | undefined;
  readonly motionConfig?: Partial<OnboardingMotion> | undefined;
  readonly progressLabel?: string | undefined;
  readonly backLabel?: string | undefined;
  readonly nextLabel?: string | undefined;
  readonly finishLabel?: string | undefined;
  readonly skipLabel?: string | undefined;
  readonly className?: string | undefined;
};

export const DEFAULT_ONBOARDING_MOTION: OnboardingMotion = {
  offset: 18,
  stiffness: 280,
  damping: 30,
  mass: 0.8,
  exitDuration: 0.12,
};

/** Keeps a requested step inside the available range. */
export function clampOnboardingIndex(value: number, total: number) {
  if (total < 1) {
    return 0;
  }
  return Math.max(0, Math.min(total - 1, Math.trunc(value)));
}

export function resolveOnboardingLabelMode(
  style: OnboardingProgressStyle,
  mode: OnboardingLabelMode,
): OnboardingLabelMode {
  if (style === 'vertical') {
    return 'all';
  }
  if ((style === 'circle' || style === 'dots') && mode === 'all') {
    return 'current';
  }
  return mode;
}
