import * as WorkoutModel from '@features/workout/model/workout';
import { draftSheet } from '@features/workout/native/presentation/draft-sheet';
import { studioField } from '@features/workout/native/studio-field';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import { Scale } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

export function nativeWeightSheet<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { weightUnit: unit } = model.goals;
  const { healthStatus, weightInput, targetWeightInput } = model;
  const canExport =
    healthStatus.canWriteWeight ?? (healthStatus.authorized && !healthStatus.readOnly);
  // An empty target clears the goal. A mistyped target must never clear it.
  const invalid = (value: string) =>
    value.trim() !== '' && HealthBridge.parseWeightInputToLb(value, unit) === null;
  const invalidWeight = invalid(weightInput);
  const invalidTarget = invalid(targetWeightInput);
  const save = invalidWeight || invalidTarget ? undefined : mapMsg(Message.SubmittedWeight());

  return draftSheet(h, {
    title: 'Weight & target goal',
    draft: [weightInput, targetWeightInput],
    onClose: mapMsg(Message.ClosedWeightSheet()),
    children: h.view.style({ gap: m.spacing * 5 }).children(
      studioField(h, {
        label: `Current weight (${unit})`,
        value: weightInput,
        decimal: true,
        placeholder: unit === 'kg' ? 'e.g. 80.5' : 'e.g. 178.0',
        error: invalidWeight ? `Enter a valid weight in ${unit}.` : null,
        onUpdate: (text) => mapMsg(Message.UpdatedWeightInput({ text })),
      }),
      studioField(h, {
        label: `Goal weight (${unit}, optional)`,
        value: targetWeightInput,
        decimal: true,
        placeholder: unit === 'kg' ? 'e.g. 77.0' : 'e.g. 170.0',
        error: invalidTarget ? `Enter a valid goal in ${unit} or leave it blank.` : null,
        onUpdate: (text) => mapMsg(Message.UpdatedTargetWeightInput({ text })),
        onSubmit: save,
      }),
      model.goals.targetWeightLb !== null &&
        targetWeightInput.trim() === '' &&
        Typography.muted(h).children('Saving with a blank goal removes your target.'),
      Typography.muted(h).children(
        canExport
          ? 'Your current weight saves to personal metrics and syncs with Apple Health.'
          : 'Your weight and goal save to your personal metrics in Fond.',
      ),
      button(h, {
        label: 'Save weight & goal',
        variant: 'primary',
        size: 'lg',
        element: h.view.style({ minHeight: m.rowHeight }),
        icon: Scale,
        disabled: save === undefined,
        onPress: save,
      }),
    ),
  });
}
