import * as Messages from '@features/fond/model/fond-messages';
import type { FondModelType } from '@features/fond/model/fond-messages';
import * as UpdateHelpers from '@features/fond/model/fond-update-helpers';
import type { FondViewState } from '@features/fond/model/pantry-state';
import type { ResolvedDayVitals } from '@features/fond/model/today-state';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { field } from '@repo/design-system/ui/native/field';
import * as NativeSheet from '@repo/design-system/ui/native/sheet';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Bridge from '@repo/fond/ui/health-bridge';
import { CircleAlert } from 'lucide';

function weightPlaceholder(weightLb: number | null, unit: 'lb' | 'kg'): number | null {
  if (weightLb === null) {
    return null;
  }
  return Bridge.convertWeightFromLb(weightLb, unit);
}

export function nativeTodayVitalsModal(
  h: NativeFondH,
  model: FondModelType,
  state: FondViewState,
  vitals: ResolvedDayVitals,
) {
  const space = NativeTokens.nativeMetrics.spacing;
  const unit = model.weightUnit;
  const weightInitial = weightPlaceholder(vitals.weightLb, unit);

  return NativeSheet.sheet(h, {
    key: 'native-vitals-sheet',
    open: model.vitalsModalOpen,
    onOpenChange: (open) =>
      open ? Messages.FondMessage.OpenedVitalsModal() : Messages.FondMessage.ClosedVitalsModal(),
    view: (parts) =>
      h.view.children(
        parts.content({ side: 'bottom' })?.children(
          h.scroll
            .prop('keyboardDismissMode', 'interactive')
            .prop('keyboardShouldPersistTaps', 'handled')
            .children(
              h.view.style({ gap: space * 3, padding: space * 4 }).children(
                NativeSheet.sheetHeader(h).children(
                  parts.title().children(`Log vitals · ${state.selectedDate}`),
                  parts
                    .description()
                    .children(
                      vitals.isPrivateRecord
                        ? 'Saved privately to your personal account.'
                        : 'Saved locally to today’s check-in.',
                    ),
                ),
                field(h, {
                  htmlFor: 'native-modal-weight',
                  label: `Weight (${unit})`,
                  children: textField(h, {
                    label: `Weight (${unit})`,
                    keyboardType: 'decimal-pad',
                    returnKeyType: 'next',
                    value: UpdateHelpers.formatBiometricsDraft(model.weightDraft, weightInitial),
                    onUpdate: (value) => Messages.FondMessage.UpdatedWeightDraft({ value }),
                  }),
                }),
                field(h, {
                  htmlFor: 'native-modal-steps',
                  label: 'Steps',
                  children: textField(h, {
                    label: 'Steps',
                    keyboardType: 'number-pad',
                    returnKeyType: 'next',
                    value: UpdateHelpers.formatBiometricsDraft(model.stepsDraft, vitals.steps),
                    onUpdate: (value) => Messages.FondMessage.UpdatedStepsDraft({ value }),
                  }),
                }),
                field(h, {
                  htmlFor: 'native-modal-sleep',
                  label: 'Sleep (hours)',
                  children: textField(h, {
                    label: 'Sleep hours',
                    keyboardType: 'decimal-pad',
                    returnKeyType: 'next',
                    value: UpdateHelpers.formatBiometricsDraft(
                      model.vitalsSleepDraft,
                      vitals.sleepHours,
                    ),
                    onUpdate: (value) =>
                      Messages.FondMessage.UpdatedVitalsDraft({ field: 'sleep', value }),
                  }),
                }),
                field(h, {
                  htmlFor: 'native-modal-water',
                  label: 'Water (oz)',
                  children: textField(h, {
                    label: 'Water (oz)',
                    keyboardType: 'decimal-pad',
                    returnKeyType: 'done',
                    onSubmit: () => Messages.FondMessage.SavedCheckinForm(),
                    value: UpdateHelpers.formatBiometricsDraft(
                      model.vitalsWaterDraft,
                      vitals.waterOz,
                    ),
                    onUpdate: (value) =>
                      Messages.FondMessage.UpdatedVitalsDraft({ field: 'water', value }),
                  }),
                }),
                model.biometricsError !== null &&
                  NativeAlert.alert(h, {
                    variant: 'destructive',
                    size: 'sm',
                    icon: CircleAlert,
                    title: 'Could not save vitals',
                    description: model.biometricsError,
                  }),
                NativeSheet.sheetFooter(h).children(
                  button(h, {
                    label: 'Cancel',
                    variant: 'ghost',
                    size: 'sm',
                    onPress: Messages.FondMessage.ClosedVitalsModal(),
                  }),
                  button(h, {
                    label: 'Save vitals',
                    variant: 'primary',
                    size: 'sm',
                    onPress: Messages.FondMessage.SavedCheckinForm(),
                  }),
                ),
                Typography.muted(h).children('Empty fields stay cleared or unchanged.'),
              ),
            ),
        ),
      ),
  });
}
