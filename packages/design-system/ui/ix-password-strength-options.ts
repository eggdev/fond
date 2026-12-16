export type IxPasswordRule = {
  readonly id: string;
  readonly label: string;
  readonly test: (value: string) => boolean;
};

export type IxEvaluatedPasswordRule = IxPasswordRule & {
  readonly met: boolean;
};

export type IxPasswordStrengthTone = 'none' | 'danger' | 'caution' | 'safe';

export type IxPasswordStrengthOptions = {
  /** Tells two meters in one view apart. */
  readonly key?: string | undefined;
  readonly value: string;
  readonly rules?: ReadonlyArray<IxPasswordRule> | undefined;
  readonly labels?: ReadonlyArray<string> | undefined;
  readonly announceDelay?: number | undefined;
  readonly showRules?: boolean | undefined;
  readonly className?: string | undefined;
};
