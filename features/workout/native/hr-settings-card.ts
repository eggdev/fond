import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Studio from '@features/workout/native/studio-layout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { HeartRateSplitModel } from '@repo/workout/types/heart-rate';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

const SPLIT_OPTIONS: ReadonlyArray<{ readonly id: HeartRateSplitModel; readonly label: string }> = [
  { id: 'hybrid', label: 'Hybrid' },
  { id: 'cardio_first', label: 'Cardio-first' },
  { id: 'strength_first', label: 'Strength-first' },
];

const restingSource = { healthkit: 'Apple Health', manual: 'Manual', default: 'Default' };
const maxSource = { manual: 'Manual', observed: 'Observed', tanaka: 'Tanaka estimate' };

function zoneRanges<M>(h: ThemedH<M>, derived: DerivedWorkoutView) {
  return h.view.children(
    derived.hrZones.map((band) =>
      Studio.row(h)
        .key(`native-z-${band.zone}`)
        .style({
          paddingVertical: m.spacing * 2.5,
          borderTopWidth: m.hairline,
          borderTopColor: h.reads.theme.line,
        })
        .children(
          Typography.large(h).children(band.shortLabel),
          Typography.metric(h, { size: 'body' }).children(`${band.minBpm}–${band.maxBpm} bpm`),
        ),
    ),
  );
}

export function nativeHeartRateSettingsCard<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { goals } = model;
  const { hrProfile } = derived;

  return Studio.panel(h).children(
    h.view
      .style({ gap: m.spacing })
      .children(
        Typography.h3(h).children('Heart rate zones'),
        Typography.muted(h).children('Karvonen zones use your resting and maximum heart rates.'),
      ),
    Studio.row(h).children(
      Typography.large(h).children('Age'),
      Studio.stepper(h, {
        name: 'age',
        value: goals.ageYears,
        min: 16,
        max: 95,
        onChange: (ageYears) => mapMsg(Message.UpdatedGoals({ goals: { ...goals, ageYears } })),
      }),
    ),
    Studio.row(h).children(
      h.view
        .style({ gap: m.spacing })
        .children(
          Typography.large(h).children('Resting HR (bpm)'),
          Typography.muted(h).children(restingSource[hrProfile.restingHrSource]),
        ),
      Studio.stepper(h, {
        name: 'resting heart rate',
        value: hrProfile.restingHrBpm,
        min: 35,
        max: 115,
        step: 2,
        onChange: (manualRestingHrBpm) =>
          mapMsg(Message.UpdatedGoals({ goals: { ...goals, manualRestingHrBpm } })),
      }),
    ),
    goals.manualRestingHrBpm !== null &&
      button(h, {
        label: 'Reset resting heart rate',
        accessibleName: 'Reset resting heart rate to automatic',
        element: h.view.style({ minHeight: m.controlHeight }),
        variant: 'secondary',
        onPress: mapMsg(
          Message.UpdatedGoals({
            goals: { ...goals, manualRestingHrBpm: null },
            notice: 'Resting heart rate set to automatic.',
          }),
        ),
      }),
    Studio.row(h).children(
      h.view
        .style({ gap: m.spacing })
        .children(
          Typography.large(h).children('Maximum HR'),
          Typography.muted(h).children(maxSource[hrProfile.maxHrSource]),
        ),
      Studio.reading(h).children(`${hrProfile.maxHrBpm} bpm`),
    ),
    zoneRanges(h, derived),
    h.view.style({ gap: m.spacing * 2 }).children(
      Typography.h4(h).children('Weekly HR split'),
      Studio.choices(h).children(
        SPLIT_OPTIONS.map((item) =>
          Studio.choice(h, {
            label: item.label,
            selected: goals.hrSplitModel === item.id,
            onPress: mapMsg(
              Message.UpdatedGoals({
                goals: { ...goals, hrSplitModel: item.id },
                notice: `Weekly HR balance set to ${item.label}.`,
              }),
            ),
          }).key(`hr-split-${item.id}`),
        ),
      ),
    ),
    Studio.switchRow(h, {
      label: 'Auto-adapt from HRV & resting HR',
      description: 'Reduce hard days to Zone 2 or Zone 1 when readiness drops.',
      checked: goals.hrAutoAdapt,
      onToggle: (checked) =>
        mapMsg(Message.UpdatedGoals({ goals: { ...goals, hrAutoAdapt: checked } })),
    }),
  );
}
