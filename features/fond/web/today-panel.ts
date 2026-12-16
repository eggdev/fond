import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, FondModelType } from '@features/fond/model/fond-messages';
import * as UpdateHelpers from '@features/fond/model/fond-update-helpers';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as ConfirmAction from '@features/fond/web/confirm-action';
import * as WebAlert from '@repo/design-system/ui/web/alert';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import * as WebCheckbox from '@repo/design-system/ui/web/checkbox';
import { field } from '@repo/design-system/ui/web/field';
import { input } from '@repo/design-system/ui/web/input';
import * as WebList from '@repo/design-system/ui/web/list';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import { statCard } from '@repo/design-system/ui/web/stat-card';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { DailyCheckin, MealLog } from '@repo/fond/contract/fond';
import { Array } from 'effect';
import type { Html } from 'effect/ui/html';
import { Check, CircleAlert, Dumbbell, Flame, Footprints, Target } from 'lucide';

type FondH = Html.H<FondMessageType>;

type TodayTargets = {
  readonly kcalTarget: number;
  readonly trainingKcal: number;
  readonly restKcal: number;
  readonly proteinTarget: number;
  readonly carbsTarget: number;
  readonly fatTarget: number;
  readonly stepsTarget: number;
  readonly phaseLabel: string;
  readonly avoidSummary: string;
};

function readTargets(state: FondViewState): TodayTargets {
  const profile = state.activeProfile;
  const kcalTarget = profile?.kcalTarget ?? 2250;
  return {
    kcalTarget,
    trainingKcal: profile?.trainingKcalTarget ?? kcalTarget,
    restKcal: profile?.restKcalTarget ?? kcalTarget,
    proteinTarget: profile?.proteinTarget ?? 175,
    carbsTarget: profile?.carbsTarget ?? 215,
    fatTarget: profile?.fatTarget ?? 70,
    stepsTarget: profile?.stepsDaily ?? 8000,
    phaseLabel: profile ? profile.phase.toUpperCase() : 'CUT',
    avoidSummary: profile?.avoidList.join(', ') || 'No avoids',
  };
}

function todayLoadingState(h: FondH) {
  return h.section
    .attr('role', 'status')
    .attr('aria-label', 'Today Blueprint')
    .class('flex flex-col gap-4')
    .children(
      h.div
        .class('grid grid-cols-1 gap-3 @md:grid-cols-2 @xl:grid-cols-4')
        .children(
          [0, 1, 2, 3].map((index) =>
            skeleton(h, { height: 24, className: 'w-full' }).key(`today-stat-skel-${index}`),
          ),
        ),
      skeleton(h, { height: 28, className: 'w-full' }),
      skeleton(h, { height: 32, className: 'w-full' }),
    );
}

function countCompletedHabits(checkin: DailyCheckin | null): number {
  if (!checkin) {
    return 0;
  }
  return [
    checkin.proteinHit,
    checkin.kcalHit,
    checkin.creatine,
    checkin.workoutDone,
    checkin.zone2Done,
  ].filter(Boolean).length;
}

function todayStatsGrid(h: FondH, state: FondViewState, targets: TodayTargets) {
  const loggedSteps = state.todayCheckin?.steps;
  const stepsDescription =
    loggedSteps !== null && loggedSteps !== undefined
      ? `Logged ${loggedSteps.toLocaleString('en-US')}`
      : 'Not logged yet';
  const programLabel = state.activeProgram?.name ?? state.activeProfile?.programId ?? '4-Day Plan';

  return h.div.class('grid grid-cols-1 gap-3 @md:grid-cols-2 @xl:grid-cols-4').children(
    statCard(h, {
      label: 'Daily calories',
      value: `${targets.kcalTarget} kcal`,
      description: `Train ${targets.trainingKcal} · Rest ${targets.restKcal}`,
      icon: Flame,
    }),
    statCard(h, {
      label: 'Protein target',
      value: `${targets.proteinTarget} g`,
      description: `Carbs ${targets.carbsTarget}g · Fat ${targets.fatTarget}g`,
      icon: Target,
    }),
    statCard(h, {
      label: 'Daily steps',
      value: targets.stepsTarget.toLocaleString('en-US'),
      description: stepsDescription,
      icon: Footprints,
    }),
    statCard(h, {
      label: 'Program',
      value: programLabel,
      description: targets.avoidSummary,
      icon: Dumbbell,
    }),
  );
}

function todayHabitsCard(h: FondH, checkin: DailyCheckin | null, targets: TodayTargets) {
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3').children(
      sectionHeader(h, {
        size: 'sm',
        title: 'Daily habits',
        description: 'Each toggle saves locally and syncs across your household.',
      }),
      h.div.class('grid grid-cols-1 gap-3 @md:grid-cols-2').children(
        WebCheckbox.checkbox(h, {
          key: 'habit-protein',
          label: `Protein target hit (${targets.proteinTarget} g)`,
          checked: checkin?.proteinHit ?? false,
          onToggle: (value) =>
            Messages.FondMessage.ToggledCheckinHabit({ field: 'proteinHit', value }),
        }),
        WebCheckbox.checkbox(h, {
          key: 'habit-kcal',
          label: `Calorie target hit (${targets.kcalTarget} kcal)`,
          checked: checkin?.kcalHit ?? false,
          onToggle: (value) =>
            Messages.FondMessage.ToggledCheckinHabit({ field: 'kcalHit', value }),
        }),
        switchControl(h, {
          label: 'Creatine taken (5 g)',
          checked: checkin?.creatine ?? false,
          onToggle: (value) =>
            Messages.FondMessage.ToggledCheckinHabit({ field: 'creatine', value }),
        }),
        switchControl(h, {
          label: 'Strength workout done',
          checked: checkin?.workoutDone ?? false,
          onToggle: (value) =>
            Messages.FondMessage.ToggledCheckinHabit({ field: 'workoutDone', value }),
        }),
        switchControl(h, {
          label: 'Zone 2 Peloton ride done',
          checked: checkin?.zone2Done ?? false,
          onToggle: (value) =>
            Messages.FondMessage.ToggledCheckinHabit({ field: 'zone2Done', value }),
        }),
      ),
    ),
  );
}

function todayBiometricsCard(
  h: FondH,
  model: FondModelType,
  checkin: DailyCheckin | null,
  stepsTarget: number,
) {
  return WebCard.card(h, { size: 'sm' }).children(
    h.form
      .class('flex flex-col gap-3')
      .on('submit', Messages.FondMessage.SavedCheckinForm(), { preventDefault: true })
      .children(
        sectionHeader(h, {
          size: 'sm',
          title: 'Biometrics & steps',
          description: 'Log morning weight and daily step count.',
        }),
        h.div.class('grid grid-cols-1 gap-3 @md:grid-cols-2').children(
          field(h, {
            htmlFor: 'fond-checkin-weight',
            label: 'Weight (lb)',
            children: input(h)
              .id('fond-checkin-weight')
              .attrs({
                type: 'number',
                step: '0.1',
                min: '0',
                inputmode: 'decimal',
                placeholder: 'e.g. 184.2',
              })
              .value(UpdateHelpers.formatBiometricsDraft(model.weightDraft, checkin?.weightLb))
              .on('input', ({ value }) => Messages.FondMessage.UpdatedWeightDraft({ value })),
          }),
          field(h, {
            htmlFor: 'fond-checkin-steps',
            label: 'Steps today',
            children: input(h)
              .id('fond-checkin-steps')
              .attrs({
                type: 'number',
                min: '0',
                inputmode: 'numeric',
                placeholder: `e.g. ${stepsTarget}`,
              })
              .value(UpdateHelpers.formatBiometricsDraft(model.stepsDraft, checkin?.steps))
              .on('input', ({ value }) => Messages.FondMessage.UpdatedStepsDraft({ value })),
          }),
        ),
        model.biometricsError !== null &&
          WebAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            icon: CircleAlert,
            title: 'Could not save check-in',
            description: model.biometricsError,
          }),
        model.biometricsSaved !== null &&
          WebAlert.alert(h, {
            tone: 'accent',
            size: 'sm',
            icon: Check,
            title: 'Check-in saved',
            description: model.biometricsSaved,
          }),
        h.div.class('flex justify-end').children(
          button(h, {
            label: 'Save check-in',
            variant: 'primary',
            type: 'submit',
            size: 'sm',
          }),
        ),
      ),
  );
}

function todayMealRow(h: FondH, meal: MealLog) {
  return WebList.listItem(h)
    .key(meal.id)
    .children(
      h.div
        .class('flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 py-2.5')
        .children(
          h.div
            .class('flex min-w-0 flex-1 flex-col gap-1')
            .children(
              h.div
                .class('flex flex-wrap items-center gap-2')
                .children(
                  h.span.class('truncate text-body font-medium text-fg').children(meal.title),
                  badge(h, { label: meal.mealSlot, variant: 'secondary', size: 'sm' }),
                  badge(h, { label: meal.source, variant: 'outline', size: 'sm' }),
                ),
              h.span
                .class('text-caption text-fg-muted tabular-nums')
                .children(
                  `${meal.kcal} kcal · ${meal.proteinG}g P · ${meal.carbsG}g C · ${meal.fatG}g F`,
                ),
            ),
          ConfirmAction.confirmActionButton(h, {
            key: `remove-meal-${meal.id}`,
            label: 'Remove',
            confirmLabel: 'Remove',
            accessibleName: `Remove ${meal.title}`,
            confirmAccessibleName: `Remove ${meal.title} permanently`,
            onConfirm: Messages.FondMessage.DeletedMealLog({ id: meal.id }),
          }),
        ),
    );
}

function todayMealsCard(h: FondH, state: FondViewState, targets: TodayTargets) {
  const { kcal, proteinG, carbsG, fatG } = state.todayMacros;
  const macroSummary = `${kcal} / ${targets.kcalTarget} kcal · ${proteinG} / ${targets.proteinTarget}g P · ${carbsG}g C · ${fatG}g F`;

  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3').children(
      sectionHeader(h, {
        size: 'sm',
        title: "Today's meals",
        description: macroSummary,
      }),
      Array.isReadonlyArrayEmpty(state.todayMeals)
        ? Typography.muted(h).children(
            'No meals logged yet — use Quick actions (+) to snap a meal photo or ask Fond Agent.',
          )
        : WebList.list(h).children(...state.todayMeals.map((meal) => todayMealRow(h, meal))),
    ),
  );
}

export function todayPanel(
  h: FondH,
  model: FondModelType,
  state: FondViewState,
  loadingSync = false,
) {
  if (loadingSync) {
    return todayLoadingState(h);
  }
  const targets = readTargets(state);
  const completedHabits = countCompletedHabits(state.todayCheckin);
  const name = state.activeProfile?.name ?? 'Household';

  return h.section
    .attr('aria-label', 'Today Blueprint')
    .class('flex flex-col gap-4')
    .children(
      h.div.class('flex flex-wrap items-center justify-between gap-2').children(
        sectionHeader(h, {
          size: 'sm',
          title: `${name} · 90-Day Blueprint`,
          description: `Daily check-in for ${state.todayDate}`,
        }),
        h.div
          .class('flex items-center gap-2')
          .children(
            badge(h, { label: targets.phaseLabel, variant: 'secondary' }),
            h.span
              .class('text-caption text-fg-muted tabular-nums')
              .children(`${completedHabits}/5 habits`),
          ),
      ),
      todayStatsGrid(h, state, targets),
      todayMealsCard(h, state, targets),
      todayHabitsCard(h, state.todayCheckin, targets),
      todayBiometricsCard(h, model, state.todayCheckin, targets.stepsTarget),
    );
}
