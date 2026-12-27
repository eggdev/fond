import * as WorkoutModel from '@features/workout/model/workout';
import { draftSheet } from '@features/workout/native/presentation/draft-sheet';
import { studioField } from '@features/workout/native/studio-field';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Upload } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

export function nativeAthImportSheet<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { ath } = model;
  const canSubmit = !ath.busy && ath.importDraft.trim().length > 0;
  const submit = canSubmit ? mapMsg(Message.AthUi({ kind: 'submit-paste' })) : undefined;

  return draftSheet(h, {
    title: 'Import Athletic Standard',
    draft: [ath.importDraft],
    onClose: mapMsg(Message.AthUi({ kind: 'discard-paste' })),
    children: h.view.style({ gap: m.spacing * 5 }).children(
      studioField(h, {
        label: 'Athletic Standard package JSON',
        value: ath.importDraft,
        placeholder: '{"athleticstandard_version":"3.2.0", ...}',
        error: ath.importError,
        onUpdate: (text) => mapMsg(Message.AthUi({ kind: 'draft', text })),
        onSubmit: submit,
      }),
      Typography.muted(h).children(
        'Paste athlete.ath.json from ath export to hydrate completed workouts, planned sessions and 14-day HRV readiness.',
      ),
      button(h, {
        label: 'Import package JSON',
        loadingLabel: 'Importing…',
        loading: ath.busy,
        variant: 'primary',
        size: 'lg',
        element: h.view.style({ minHeight: m.rowHeight }),
        icon: Upload,
        disabled: submit === undefined,
        onPress: submit,
      }),
    ),
  });
}
