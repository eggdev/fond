import * as WorkoutModel from '@features/workout/model/workout';
import * as Helpers from '@features/workout/model/workout-helpers';
import { studioField } from '@features/workout/native/studio-field';
import * as Studio from '@features/workout/native/studio-layout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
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
    readonly includeShortPass?: boolean;
    readonly mapMsg: (msg: WorkoutModel.WorkoutMessage) => M;
  },
) {
  const { model, queuedWorkoutId, title, allowRegenerate = false, mapMsg } = options;

  const busy = model.busyAction !== null;
  const submit =
    busy || model.constraintText.trim().length === 0
      ? undefined
      : mapMsg(Message.ClickedAdjust({ queuedWorkoutId }));
  const swaps = Helpers.QUICK_ADJUSTMENTS.filter(
    (preset) => options.includeShortPass || !Helpers.requestsLowEnergyShorten(preset.prompt),
  );

  return Workspace.detail(h, {
    title,
    onClose: mapMsg(Message.ToggledAdjustDrawer({ open: false })),
    children: h.view.style({ gap: m.spacing * 5 }).children(
      h.view.style({ gap: m.spacing * 2 }).children(
        Typography.small(h).children('Quick swaps'),
        Studio.choices(h).children(
          swaps.map((preset) =>
            button(h, {
              label: preset.label,
              variant: 'secondary',
              element: h.view.style({ minHeight: m.controlHeight }),
              disabled: busy,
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
        studioField(h, {
          label: 'Or describe what changed',
          placeholder: 'My calf is sore, no jumping, or 15 min',
          disabled: busy,
          value: model.constraintText,
          error: model.errorMessage,
          onUpdate: (text) => mapMsg(Message.UpdatedConstraint({ text })),
          onSubmit: submit,
        }),
        button(h, {
          element: h.view.style({ minHeight: m.rowHeight }),
          label: 'Apply adjustment',
          loadingLabel: 'Updating workout…',
          loading: model.busyAction === 'adjusting',
          variant: 'primary',
          disabled: submit === undefined,
          onPress: submit,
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
              element: h.view.style({ minHeight: m.controlHeight }),
              icon: RefreshCw,
              disabled: busy,
              onPress: mapMsg(Message.ClickedGenerate({})),
            }),
          ),
    ),
  });
}
