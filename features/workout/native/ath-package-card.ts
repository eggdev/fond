import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Studio from '@features/workout/native/studio-layout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Download, Upload } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

export function renderAthPackageCard<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const sessionCount = derived.snapshot?.sessions.length ?? 0;
  const vitalCount = model.healthDays.length;
  const { ath } = model;

  return Studio.panel(h).children(
    Studio.row(h).children(
      Typography.h3(h).children('Athletic Standard'),
      badge(h, { variant: 'outline', label: 'Format 3.2.0' }),
    ),
    Typography.muted(h).children(
      'Copy your Fond workouts, plans and heart-rate references as an ath.fit package, or import wearable records for HRV readiness.',
    ),
    Typography.metric(h, { size: 'muted' }).children(
      `${sessionCount} ${sessionCount === 1 ? 'session' : 'sessions'} · ${vitalCount} ${vitalCount === 1 ? 'vital day' : 'vital days'}`,
    ),
    Studio.choices(h).children(
      button(h, {
        label: 'Export ATH package',
        loadingLabel: 'Exporting…',
        loading: ath.busy && !ath.importOpen,
        disabled: ath.busy,
        variant: 'secondary',
        element: h.view.style({ minHeight: m.controlHeight }),
        icon: Download,
        onPress: mapMsg(Message.AthUi({ kind: 'export' })),
      }),
      button(h, {
        label: 'Import ATH JSON',
        disabled: ath.busy,
        variant: 'secondary',
        element: h.view.style({ minHeight: m.controlHeight }),
        icon: Upload,
        onPress: mapMsg(Message.AthUi({ kind: 'open-paste' })),
      }),
    ),
  );
}
