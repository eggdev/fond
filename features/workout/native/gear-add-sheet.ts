import * as WorkoutModel from '@features/workout/model/workout';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import { textField } from '@repo/design-system/ui/native/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { Check, Plus } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

export function nativeAddGearSheet<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  return Workspace.detail(h, {
    title: 'Add custom gear',
    onClose: mapMsg(Message.ToggledAddGear({ open: false })),
    children: h.view.style({ gap: m.spacing * 4 }).children(
      model.errorMessage !== null &&
        NativeAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          description: model.errorMessage,
        }),
      textField(h, {
        label: 'Equipment name',
        value: model.customGearName,
        onUpdate: (name) => mapMsg(Message.UpdatedCustomGearName({ name })),
      }).prop('placeholder', 'e.g. TRX straps, Plyo box, Slam ball'),
      h.view.style({ gap: m.spacing * 2 }).children(
        Typography.small(h).children('Style'),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
          Helpers.CUSTOM_GEAR_STYLES.map((styleOption) => {
            const isSelected = model.customGearStyle === styleOption;
            return button(h, {
              label: styleOption,
              variant: isSelected ? 'outline' : 'ghost',
              size: 'sm',
              ...(isSelected ? { icon: Check } : {}),
              onPress: mapMsg(Message.UpdatedCustomGearStyle({ style: styleOption })),
            }).key(`add-style-${styleOption}`);
          }),
        ),
      ),
      textField(h, {
        label: 'Weights in lb (optional)',
        value: model.customGearWeightsInput,
        onUpdate: (text) => mapMsg(Message.UpdatedCustomGearWeights({ text })),
      }).prop('placeholder', 'e.g. 15, 25, 35'),
      textField(h, {
        label: 'Notes (optional)',
        value: model.customGearNote,
        onUpdate: (note) => mapMsg(Message.UpdatedCustomGearNote({ note })),
      }).prop('placeholder', 'e.g. Mounted in garage, 20 inch box'),
      button(h, {
        label: 'Add to gym',
        variant: 'primary',
        icon: Plus,
        disabled: model.customGearName.trim().length === 0,
        onPress: mapMsg(Message.SubmittedCustomGear()),
      }),
    ),
  });
}
