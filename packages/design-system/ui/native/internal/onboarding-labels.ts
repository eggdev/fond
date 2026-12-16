import type {
  OnboardingLabelMode,
  OnboardingStepperStep,
} from '@repo/design-system/ui/ix-onboarding-options';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

export const nativeText = <M>(
  h: ThemedH<M>,
  value: string,
  style: globalThis.Record<string, unknown> = {},
) =>
  h.text
    .style({
      fontFamily: NativeTokens.nativeMetrics.fontFamily,
      fontSize: 12,
      color: h.reads.theme.fgMuted,
      ...style,
    })
    .children(value);

export const renderOnboardingCaption = <M>(
  h: ThemedH<M>,
  show: boolean | undefined,
  value: string,
) => (show === false ? null : nativeText(h, value));

/** The labels under a progress shape: the current one, or one per step. */
export function renderOnboardingLabels<M>(
  h: ThemedH<M>,
  options: {
    readonly steps: ReadonlyArray<OnboardingStepperStep>;
    readonly index: number;
    readonly mode: OnboardingLabelMode;
    readonly vertical?: boolean;
  },
) {
  const { steps, index, mode } = options;
  const t = h.reads.theme;
  if (mode === 'none') {
    return null;
  }
  if (mode === 'current') {
    return nativeText(h, steps[index]?.label ?? '', {
      color: t.accentText,
      fontSize: 14,
      fontWeight: '600',
      textAlign: 'center',
    });
  }
  return h.view
    .style({ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 })
    .children(
      steps.map((step, i) =>
        nativeText(h, step.label, {
          flex: 1,
          textAlign: options.vertical ? 'left' : 'center',
          color: i === index ? t.accentText : t.fgMuted,
        }),
      ),
    );
}
