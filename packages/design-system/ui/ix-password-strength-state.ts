import type {
  IxEvaluatedPasswordRule,
  IxPasswordRule,
  IxPasswordStrengthTone,
} from '@repo/design-system/ui/ix-password-strength-options';

const COMMON =
  /^(?:password|passw0rd|qwerty|letmein|welcome|admin|iloveyou|monkey|dragon|abc123|111111|123123|123456)/iu;
const RUN = /(.)\1{3,}/u;
const RUN_UP = /(?:0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|defg|qwer|wert|erty|asdf)/iu;
const SYMBOL = /[!-/:-@[-`{-~]/u;

export type IxPasswordStrengthEvaluation = {
  readonly score: number;
  readonly max: number;
  readonly label: string;
  readonly rules: ReadonlyArray<IxEvaluatedPasswordRule>;
  readonly guessable: boolean;
  readonly announcement: string;
  readonly tone: IxPasswordStrengthTone;
};

export const defaultIxPasswordRules: ReadonlyArray<IxPasswordRule> = [
  { id: 'length', label: '12 characters or more', test: (value) => value.length >= 12 },
  {
    id: 'case',
    label: 'Upper and lower case',
    test: (value) => /[a-z]/u.test(value) && /[A-Z]/u.test(value),
  },
  { id: 'digit', label: 'A number', test: (value) => /\d/u.test(value) },
  { id: 'symbol', label: 'A symbol', test: (value) => SYMBOL.test(value) },
];

export const defaultIxPasswordLabels = ['Empty', 'Weak', 'Fair', 'Good', 'Strong'] as const;

export function ixPasswordToneFor(score: number, max: number): IxPasswordStrengthTone {
  if (score === 0 || max === 0) {
    return 'none';
  }
  const ratio = score / max;
  if (ratio <= 0.34) {
    return 'danger';
  }
  if (ratio <= 0.67) {
    return 'caution';
  }
  return 'safe';
}

export function evaluateIxPasswordStrength(
  value: string,
  options: {
    readonly rules?: ReadonlyArray<IxPasswordRule> | undefined;
    readonly labels?: ReadonlyArray<string> | undefined;
  } = {},
): IxPasswordStrengthEvaluation {
  const rules = options.rules ?? defaultIxPasswordRules;
  const labels = options.labels ?? defaultIxPasswordLabels;
  const evaluated = rules.map((rule) => ({ ...rule, met: rule.test(value) }));
  const passed = evaluated.reduce((count, rule) => count + (rule.met ? 1 : 0), 0);
  const guessable =
    value.length > 0 && (COMMON.test(value) || RUN.test(value) || RUN_UP.test(value));
  let score = 0;
  if (value.length > 0) {
    score = guessable ? 1 : Math.min(rules.length, Math.max(1, passed));
  }
  const label = labels[Math.min(score, labels.length - 1)] ?? '';
  const unmet = evaluated.filter((rule) => !rule.met);
  const announcement =
    value.length === 0
      ? ''
      : [
          `Password strength ${label.toLowerCase()}.`,
          guessable ? 'This is a commonly guessed pattern.' : '',
          unmet.length === 0
            ? 'All requirements met.'
            : `Still needed: ${unmet.map((rule) => rule.label.toLowerCase()).join(', ')}.`,
        ]
          .filter(Boolean)
          .join(' ');
  return {
    score,
    max: rules.length,
    label,
    rules: evaluated,
    guessable,
    announcement,
    tone: ixPasswordToneFor(score, rules.length),
  };
}

export const ixPasswordCheckIcon = [['path', { d: 'M20 6 9 17l-5-5' }]] as const;
