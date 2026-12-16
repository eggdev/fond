import * as WorkoutModel from '@features/workout/model/workout';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { field } from '@repo/design-system/ui/native/field';
import { input } from '@repo/design-system/ui/native/input';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Workspace from '@repo/design-system/ui/native/workspace';
import { RefreshCw } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

export function nativeAdjustSheet<M>(
  h: ThemedH<M>,
  options: {
    readonly model: WorkoutModel.WorkoutModelState;
    readonly queuedWorkoutId: string;
    readonly title: string;
    readonly allowRegenerate?: boolean;
    readonly mapMsg: (msg: WorkoutModel.WorkoutMessage) => M;
  },
) {
  const { model, queuedWorkoutId, title, allowRegenerate = false, mapMsg } = options;

  return Workspace.detail(h, {
    title,
    onClose: mapMsg(Message.ToggledAdjustDrawer({ open: false })),
    children: h.view.style({ gap: m.spacing * 5 }).children(
      h.view.style({ gap: m.spacing * 2 }).children(
        Typography.small(h).children('Quick swaps'),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 2 }).children(
          Helpers.QUICK_ADJUSTMENTS.map((preset) =>
            button(h, {
              label: preset.label,
              variant: 'secondary',
              size: 'sm',
              disabled: model.busyAction !== null,
              onPress: mapMsg(
                Message.ClickedAdjust({
                  queuedWorkoutId,
                  prompt: preset.prompt,
                }),
              ),
            }).key(preset.label),
          ),
        ),
      ),
      h.view.style({ gap: m.spacing * 3 }).children(
        field(h, {
          label: 'Or describe what changed',
          children: input(h, { disabled: model.busyAction !== null })
            .value(model.constraintText)
            .placeholder('My calf is sore, no jumping, or 15 min')
            .on('input', ({ value }) => mapMsg(Message.UpdatedConstraint({ text: value }))),
        }),
        button(h, {
          label: 'Apply adjustment',
          loadingLabel: 'Updating workout…',
          loading: model.busyAction === 'adjusting',
          variant: 'primary',
          disabled: model.busyAction !== null || model.constraintText.trim().length === 0,
          onPress: mapMsg(Message.ClickedAdjust({ queuedWorkoutId })),
        }),
      ),
      allowRegenerate &&
        h.view
          .style({
            paddingTop: m.spacing * 3,
            borderTopWidth: m.hairline,
            borderTopColor: h.reads.theme.line,
          })
          .children(
            button(h, {
              label: 'New plan',
              loadingLabel: 'Building workout…',
              loading: model.busyAction === 'generating',
              variant: 'ghost',
              size: 'sm',
              icon: RefreshCw,
              disabled: model.busyAction !== null,
              onPress: mapMsg(Message.ClickedGenerate({})),
            }),
          ),
    ),
  });
}
