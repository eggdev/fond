import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, FondModelType } from '@features/fond/model/fond-messages';
import * as UpdateHelpers from '@features/fond/model/fond-update-helpers';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as TodayState from '@features/fond/model/today-state';
import type { ResolvedDayVitals } from '@features/fond/model/today-state';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { button } from '@repo/design-system/ui/web/button';
import * as WebDialog from '@repo/design-system/ui/web/dialog';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import * as Bridge from '@repo/fond/ui/health-bridge';
import type { Html } from 'effect/ui/html';
import { CircleAlert } from 'lucide';

type FondH = Html.H<FondMessageType>;

function weightPlaceholder(weightLb: number | null, unit: 'lb' | 'kg'): number | null {
  if (weightLb === null) {
    return null;
  }
  return Bridge.convertWeightFromLb(weightLb, unit);
}

export function todayVitalsDialog(
  h: FondH,
  model: FondModelType,
  state: FondViewState,
  vitals: ResolvedDayVitals,
) {
  const unit = model.weightUnit;
  const weightInitial = weightPlaceholder(vitals.weightLb, unit);
  const stepsTarget = state.activeProfile?.stepsDaily ?? 8000;

  return WebDialog.dialog(h, {
    key: 'web-vitals-dialog',
    open: model.vitalsModalOpen,
    title: `Log vitals · ${state.selectedDate}`,
    description: vitals.isPrivateRecord
      ? 'Saved privately to your personal account.'
      : 'Saved locally to today’s check-in.',
    onClose: Messages.FondMessage.ClosedVitalsModal(),
    content: h.form
      .id('fond-vitals-dialog-form')
      .class('flex flex-col gap-3')
      .on('submit', Messages.FondMessage.SavedCheckinForm(), { preventDefault: true })
      .children(
        h.div.class('grid grid-cols-1 gap-3 @sm:grid-cols-2').children(
          field(h, {
            htmlFor: 'fond-modal-weight',
            label: `Weight (${unit})`,
            children: input(h)
              .id('fond-modal-weight')
              .attrs({
                type: 'number',
                step: '0.1',
                min: '0',
                inputmode: 'decimal',
                placeholder: unit === 'kg' ? 'e.g. 81.5' : 'e.g. 180.4',
              })
              .value(UpdateHelpers.formatBiometricsDraft(model.weightDraft, weightInitial))
              .on('input', ({ value }) => Messages.FondMessage.UpdatedWeightDraft({ value })),
          }),
          field(h, {
            htmlFor: 'fond-modal-steps',
            label: 'Steps',
            children: input(h)
              .id('fond-modal-steps')
              .attrs({
                type: 'number',
                min: '0',
                inputmode: 'numeric',
                placeholder: `e.g. ${stepsTarget}`,
              })
              .value(UpdateHelpers.formatBiometricsDraft(model.stepsDraft, vitals.steps))
              .on('input', ({ value }) => Messages.FondMessage.UpdatedStepsDraft({ value })),
          }),
          field(h, {
            htmlFor: 'fond-modal-sleep',
            label: 'Sleep (hours)',
            children: input(h)
              .id('fond-modal-sleep')
              .attrs({
                type: 'number',
                step: '0.1',
                min: '0',
                max: '24',
                inputmode: 'decimal',
                placeholder: 'e.g. 7.5',
              })
              .value(UpdateHelpers.formatBiometricsDraft(model.vitalsSleepDraft, vitals.sleepHours))
              .on('input', ({ value }) =>
                Messages.FondMessage.UpdatedVitalsDraft({ field: 'sleep', value }),
              ),
          }),
          field(h, {
            htmlFor: 'fond-modal-water',
            label: 'Water (oz)',
            children: input(h)
              .id('fond-modal-water')
              .attrs({
                type: 'number',
                min: '0',
                inputmode: 'decimal',
                placeholder: 'e.g. 64',
              })
              .value(UpdateHelpers.formatBiometricsDraft(model.vitalsWaterDraft, vitals.waterOz))
              .on('input', ({ value }) =>
                Messages.FondMessage.UpdatedVitalsDraft({ field: 'water', value }),
              ),
          }),
        ),
        model.biometricsError !== null &&
          WebAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            icon: CircleAlert,
            title: 'Could not save vitals',
            description: model.biometricsError,
          }),
        h.div.class('flex justify-end gap-2 pt-2').children(
          button(h, {
            label: 'Cancel',
            variant: 'ghost',
            type: 'button',
            size: 'sm',
            onPress: Messages.FondMessage.ClosedVitalsModal(),
          }),
          button(h, {
            label: 'Save vitals',
            variant: 'primary',
            type: 'submit',
            size: 'sm',
          }),
        ),
      ),
    footer: h.span.class('sr-only').children(TodayState.formatWeightForUnit(vitals.weightLb, unit)),
  });
}
