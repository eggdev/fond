import * as WorkoutModel from '@features/workout/model/workout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { textField } from '@repo/design-system/ui/native/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Scale } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

export function nativeWeightSheet<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const unit = model.goals.weightUnit;
  return Workspace.detail(h, {
    title: 'Weight & target goal',
    onClose: mapMsg(Message.ClosedWeightSheet()),
    children: h.view.style({ gap: m.spacing * 4 }).children(
      model.errorMessage !== null &&
        NativeAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          description: model.errorMessage,
        }),
      Typography.muted(h).children(
        model.healthStatus.authorized
          ? 'Logged weights save to your personal metrics and sync directly to Apple Health.'
          : 'Track your current weight and target goal here. Link Apple Health to sync automatically.',
      ),
      textField(h, {
        label: `Current weight (${unit})`,
        value: model.weightInput,
        onUpdate: (text) => mapMsg(Message.UpdatedWeightInput({ text })),
      })
        .prop('placeholder', unit === 'kg' ? 'e.g. 80.5' : 'e.g. 178.0')
        .prop('keyboardType', 'decimal-pad'),
      textField(h, {
        label: `Goal weight (${unit}, optional)`,
        value: model.targetWeightInput,
        onUpdate: (text) => mapMsg(Message.UpdatedTargetWeightInput({ text })),
      })
        .prop('placeholder', unit === 'kg' ? 'e.g. 77.0' : 'e.g. 170.0')
        .prop('keyboardType', 'decimal-pad'),
      button(h, {
        label: 'Save weight & goal',
        variant: 'primary',
        icon: Scale,
        onPress: mapMsg(Message.SubmittedWeight()),
      }),
    ),
  });
}
