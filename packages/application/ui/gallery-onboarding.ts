import * as IxOnboardingOptions from '@repo/design-system/ui/ix-onboarding-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const onboardingDemoSteps = [
  { id: 'account', label: 'Account', title: 'Account' },
  { id: 'profile', label: 'Profile', title: 'Profile' },
  { id: 'team', label: 'Team', title: 'Team' },
  { id: 'billing', label: 'Billing', title: 'Billing' },
  { id: 'launch', label: 'Launch', title: 'Launch' },
] as const;

export const onboardingMainSteps = [
  {
    id: 'welcome',
    label: 'Welcome',
    title: 'Welcome aboard',
    description: 'Tell us a little about how you plan to use the workspace.',
    content: 'Pick the options that fit best.',
  },
  {
    id: 'team',
    label: 'Team',
    title: 'Invite your team',
    description: 'Collaborators can join now or later.',
    content: 'You can add people from settings.',
  },
  {
    id: 'tools',
    label: 'Tools',
    title: 'Connect your tools',
    description: 'Link the services you already use.',
  },
  {
    id: 'launch',
    label: 'Launch',
    title: 'Ready to launch',
    description: 'Review your choices and finish setup.',
  },
] as const;

export const onboardingProgressStyles = [
  'dots',
  'segments',
  'numbers',
  'rail',
  'path',
  'fraction',
  'circle',
  'vertical',
  'underline',
] as const;

const onboardingProgressStyleSchema = Schema.Literals([
  'dots',
  'segments',
  'numbers',
  'rail',
  'path',
  'fraction',
  'circle',
  'vertical',
  'underline',
]);
export const onboardingGalleryMessage = UiSchema.TaggedEnum({
  Went: { index: Schema.Number },
  PickedStyle: { style: onboardingProgressStyleSchema },
});
export const onboardingGallerySpec = {
  name: 'OnboardingGallery',
  model: Schema.Struct({
    index: Schema.Number,
    furthest: Schema.Number,
    style: onboardingProgressStyleSchema,
  }),
  message: onboardingGalleryMessage,
} as const;

export const onboardingGalleryInitial = { index: 0, furthest: 0, style: 'segments' } as const;
/** The labels demo starts on the second step, so every label mode shows a current label. */
export const onboardingLabelsInitial = { ...onboardingGalleryInitial, index: 1 } as const;
/** The step the navigation demo has reached; later steps are not buttons yet. */
export const onboardingNavigationFurthest = 2;
/** The demos have no skip target, so Skip for now sends no message. */
export function onboardingSkipped(): undefined {
  // Nothing receives the skip.
}

export const onboardingIndicatorRoutes = {
  'ix-onboarding-stepper-circle': { style: 'circle', labelMode: 'current' },
  'ix-onboarding-stepper-dots': { style: 'dots', labelMode: 'current' },
  'ix-onboarding-stepper-fraction': { style: 'fraction', labelMode: 'current' },
  'ix-onboarding-stepper-numbers': { style: 'numbers', labelMode: 'all' },
  'ix-onboarding-stepper-path': { style: 'path', labelMode: 'all' },
  'ix-onboarding-stepper-rail': { style: 'rail', labelMode: 'all' },
  'ix-onboarding-stepper-segments': { style: 'segments', labelMode: 'all' },
  'ix-onboarding-stepper-underline': { style: 'underline', labelMode: 'all' },
  'ix-onboarding-stepper-vertical': { style: 'vertical', labelMode: 'all' },
} as const;

const labelModes = ['none', 'current', 'all'] as const;
const stepStates = ['completed', 'current', 'upcoming'] as const;
const labelTones = [
  'font-medium text-foreground',
  'font-semibold text-primary',
  'text-muted-foreground',
] as const;

function stepState(stepIndex: number, currentIndex: number) {
  if (stepIndex < currentIndex) {
    return 'completed';
  }
  if (stepIndex === currentIndex) {
    return 'current';
  }
  return 'upcoming';
}

const labelToneByState: globalThis.Record<(typeof stepStates)[number], string> = {
  completed: labelTones[0],
  current: labelTones[1],
  upcoming: labelTones[2],
};

function labelTone(state: (typeof stepStates)[number]) {
  return labelToneByState[state];
}

function labelVisible(mode: (typeof labelModes)[number], current: boolean) {
  return mode === 'all' || (mode === 'current' && current);
}

export function onboardingTypeLines() {
  const steps = [-3, 0, 2.9, 9].map((value) => IxOnboardingOptions.clampOnboardingIndex(value, 5));
  const empty = IxOnboardingOptions.clampOnboardingIndex(1, 0);
  const states = [0, 1, 2].map((step) => stepState(step, 1));
  const tones = states.map(labelTone);
  const visibility = labelModes.map(
    (mode) => `${mode}=${labelVisible(mode, true)}/${labelVisible(mode, false)}`,
  );
  const modes = onboardingProgressStyles.map(
    (style) =>
      `${style}: ${labelModes.map((mode) => IxOnboardingOptions.resolveOnboardingLabelMode(style, mode)).join(',')}`,
  );
  return [
    `clamp: ${steps.join(',')} ${empty}`,
    `states: ${states.join(',')}`,
    `tones: ${tones.join(' | ')}`,
    `visible: ${visibility.join(' ')}`,
    ...modes,
    `motion: ${JSON.stringify(IxOnboardingOptions.DEFAULT_ONBOARDING_MOTION)}`,
    `transition: ${JSON.stringify({ type: 'spring', stiffness: IxOnboardingOptions.DEFAULT_ONBOARDING_MOTION.stiffness, damping: IxOnboardingOptions.DEFAULT_ONBOARDING_MOTION.damping, mass: IxOnboardingOptions.DEFAULT_ONBOARDING_MOTION.mass })}`,
    `reduced: ${JSON.stringify({ duration: 0 })}`,
  ];
}
