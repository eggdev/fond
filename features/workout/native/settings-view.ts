import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { nativeAthImportSheet } from '@features/workout/native/ath-import-sheet';
import { renderAthPackageCard } from '@features/workout/native/ath-package-card';
import * as HealthSettingsCard from '@features/workout/native/health-settings-card';
import { nativeHeartRateSettingsCard } from '@features/workout/native/hr-settings-card';
import * as StudioControls from '@features/workout/native/studio-controls';
import * as Studio from '@features/workout/native/studio-layout';
import { trainingDays } from '@features/workout/native/training-days';
import { nativeWeightSheet } from '@features/workout/native/weight-sheet';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function goal<M>(
  h: ThemedH<M>,
  options: {
    readonly title: string;
    readonly value: number;
    readonly display: string;
    readonly presets: ReadonlyArray<number>;
    readonly label: (value: number) => string;
    readonly name: (value: number) => string;
    readonly onChange: (value: number) => M;
  },
) {
  return h.view.style({ gap: m.spacing * 2 }).children(
    Studio.row(h).children(
      Typography.large(h).children(options.title),
      Studio.reading(h).children(options.display),
    ),
    Studio.choices(h).children(
      options.presets.map((value) =>
        Studio.choice(h, {
          label: options.label(value),
          accessibleName: options.name(value),
          selected: options.value === value,
          onPress: options.onChange(value),
        }).key(String(value)),
      ),
    ),
  );
}

function renderGoalsSection<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { goals } = model;
  const { scheduledWeekdays } = derived.streak;

  return Studio.panel(h)
    .style({ gap: m.spacing * 5 })
    .children(
      Typography.h3(h).children('Goals & preferences'),
      goal(h, {
        title: 'Session duration',
        value: goals.targetSessionMinutes,
        display: `${goals.targetSessionMinutes} min`,
        presets: Helpers.SESSION_MINUTE_PRESETS,
        label: (mins) => `${mins}m`,
        name: (mins) => `${mins} minute session target`,
        onChange: (mins) =>
          mapMsg(
            Message.UpdatedGoals({
              goals: { ...goals, targetSessionMinutes: mins },
              notice: `Target workout duration set to ${mins} min.`,
            }),
          ),
      }),
      h.view
        .style({ gap: m.spacing * 2 })
        .children(
          Studio.row(h).children(
            Typography.large(h).children('Weekly training days'),
            !derived.loading && Studio.reading(h).children(`${scheduledWeekdays.length}/7`),
          ),
          derived.loading
            ? skeleton(h, { height: 11 })
            : trainingDays(h, scheduledWeekdays, mapMsg),
        ),
      goal(h, {
        title: 'Daily steps',
        value: goals.dailyStepsGoal,
        display: goals.dailyStepsGoal.toLocaleString(),
        presets: Helpers.DAILY_STEPS_PRESETS,
        label: (steps) => `${steps / 1000}k`,
        name: (steps) => `${steps} daily steps goal`,
        onChange: (steps) =>
          mapMsg(
            Message.UpdatedGoals({
              goals: { ...goals, dailyStepsGoal: steps },
              notice: `Daily steps goal set to ${steps.toLocaleString()}.`,
            }),
          ),
      }),
      goal(h, {
        title: 'Daily active energy',
        value: goals.dailyActiveKcalGoal,
        display: `${goals.dailyActiveKcalGoal} kcal`,
        presets: Helpers.DAILY_KCAL_PRESETS,
        label: String,
        name: (kcal) => `${kcal} active kcal goal`,
        onChange: (kcal) =>
          mapMsg(
            Message.UpdatedGoals({
              goals: { ...goals, dailyActiveKcalGoal: kcal },
              notice: `Active energy goal set to ${kcal} kcal.`,
            }),
          ),
      }),
      Studio.row(h).children(
        Typography.large(h).children('Weight units'),
        Studio.choices(h).children(
          (['lb', 'kg'] as const).map((unit) =>
            Studio.choice(h, {
              label: unit,
              selected: goals.weightUnit === unit,
              onPress: mapMsg(Message.UpdatedGoals({ goals: { ...goals, weightUnit: unit } })),
            }).key(unit),
          ),
        ),
      ),
    );
}

export function nativeSettingsTab<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const content = h.scroll
    .key('settings')
    .style({ flex: 1 })
    .children(
      Studio.page(h).children(
        Typography.h1(h).children('Settings'),
        !model.weightSheetOpen && !model.ath.importOpen && StudioControls.notice(h, model, mapMsg),
        Studio.columns(h).children(
          Studio.column(h).children(
            HealthSettingsCard.renderPersonalMetrics(h, model, mapMsg),
            HealthSettingsCard.renderAppleHealthCard(h, model, mapMsg),
            renderAthPackageCard(h, model, derived, mapMsg),
          ),
          Studio.column(h).children(
            renderGoalsSection(h, model, derived, mapMsg),
            nativeHeartRateSettingsCard(h, model, derived, mapMsg),
          ),
        ),
      ),
    );

  return {
    content,
    overlays: [
      model.weightSheetOpen && nativeWeightSheet(h, model, mapMsg),
      model.ath.importOpen && nativeAthImportSheet(h, model, mapMsg),
    ],
  };
}
