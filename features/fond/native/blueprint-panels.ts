import * as CatalogTypes from '@features/fond/model/catalog-types';
import * as Messages from '@features/fond/model/fond-messages';
import type { FondModelType } from '@features/fond/model/fond-messages';
import * as UpdateHelpers from '@features/fond/model/fond-update-helpers';
import * as PantryState from '@features/fond/model/pantry-state';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as ProgramDetails from '@features/fond/model/program-details';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import * as NativeCheckbox from '@repo/design-system/ui/native/checkbox';
import { emptyState } from '@repo/design-system/ui/native/empty-state';
import { field } from '@repo/design-system/ui/native/field';
import * as NativeList from '@repo/design-system/ui/native/list';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import { statCard } from '@repo/design-system/ui/native/stat-card';
import { switchControl } from '@repo/design-system/ui/native/switch';
import { text } from '@repo/design-system/ui/native/text';
import { textField } from '@repo/design-system/ui/native/text-field';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { DailyCheckin, MealLog } from '@repo/fond/contract/fond';
import { Array } from 'effect';
import { CheckCircle2, CircleAlert, Dumbbell, Flame, Footprints, Target } from 'lucide';

type LoadingFlags = {
  readonly loadingSync: boolean;
  readonly catalogLoading: boolean;
};

type NativeTargets = {
  readonly kcalTarget: number;
  readonly trainingKcal: number;
  readonly restKcal: number;
  readonly proteinTarget: number;
  readonly carbsTarget: number;
  readonly fatTarget: number;
  readonly stepsTarget: number;
};

function readNativeTargets(state: FondViewState): NativeTargets {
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
  };
}

function skeletonCards(h: NativeFondH, count: number) {
  const gap = NativeTokens.nativeMetrics.spacing * 3;
  const innerGap = NativeTokens.nativeMetrics.spacing * 2;
  return h.view.style({ gap }).children(
    Array.makeBy(count, (index) =>
      NativeCard.card(h, { size: 'sm' })
        .key(`native-skeleton-${index}`)
        .children(
          h.view
            .style({ gap: innerGap })
            .children(
              skeleton(h, { height: 4, width: 40 }),
              skeleton(h, { height: 6, width: 56 }),
              skeleton(h, { height: 3, width: 72 }),
            ),
        ),
    ),
  );
}

function nativeHabitsCard(h: NativeFondH, checkin: DailyCheckin | null, targets: NativeTargets) {
  const smallGap = NativeTokens.nativeMetrics.spacing * 2;
  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap: smallGap }).children(
      Typography.h4(h).children('Daily habits'),
      NativeCheckbox.checkbox(h, {
        key: 'native-habit-protein',
        label: `Protein hit (${targets.proteinTarget} g)`,
        checked: checkin?.proteinHit ?? false,
        onToggle: (value) =>
          Messages.FondMessage.ToggledCheckinHabit({ field: 'proteinHit', value }),
      }),
      NativeCheckbox.checkbox(h, {
        key: 'native-habit-kcal',
        label: `Calories hit (${targets.kcalTarget} kcal)`,
        checked: checkin?.kcalHit ?? false,
        onToggle: (value) => Messages.FondMessage.ToggledCheckinHabit({ field: 'kcalHit', value }),
      }),
      switchControl(h, {
        label: 'Creatine taken',
        checked: checkin?.creatine ?? false,
        onToggle: (value) => Messages.FondMessage.ToggledCheckinHabit({ field: 'creatine', value }),
      }),
      switchControl(h, {
        label: 'Strength workout done',
        checked: checkin?.workoutDone ?? false,
        onToggle: (value) =>
          Messages.FondMessage.ToggledCheckinHabit({ field: 'workoutDone', value }),
      }),
      switchControl(h, {
        label: 'Zone 2 ride done',
        checked: checkin?.zone2Done ?? false,
        onToggle: (value) =>
          Messages.FondMessage.ToggledCheckinHabit({ field: 'zone2Done', value }),
      }),
    ),
  );
}

function nativeBiometricsCard(h: NativeFondH, model: FondModelType, checkin: DailyCheckin | null) {
  const smallGap = NativeTokens.nativeMetrics.spacing * 2;
  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap: smallGap }).children(
      Typography.h4(h).children('Biometrics & steps'),
      field(h, {
        htmlFor: 'native-fond-weight',
        label: 'Weight (lb)',
        children: textField(h, {
          label: 'Weight (lb)',
          keyboardType: 'decimal-pad',
          returnKeyType: 'next',
          value: UpdateHelpers.formatBiometricsDraft(model.weightDraft, checkin?.weightLb),
          onUpdate: (value) => Messages.FondMessage.UpdatedWeightDraft({ value }),
        }),
      }),
      field(h, {
        htmlFor: 'native-fond-steps',
        label: 'Steps today',
        children: textField(h, {
          label: 'Steps today',
          keyboardType: 'number-pad',
          returnKeyType: 'done',
          onSubmit: () => Messages.FondMessage.SavedCheckinForm(),
          value: UpdateHelpers.formatBiometricsDraft(model.stepsDraft, checkin?.steps),
          onUpdate: (value) => Messages.FondMessage.UpdatedStepsDraft({ value }),
        }),
      }),
      model.biometricsError !== null &&
        NativeAlert.alert(h, {
          variant: 'destructive',
          size: 'sm',
          icon: CircleAlert,
          title: 'Could not save check-in',
          description: model.biometricsError,
        }),
      model.biometricsSaved !== null &&
        NativeAlert.alert(h, {
          variant: 'default',
          tone: 'accent',
          size: 'sm',
          icon: CheckCircle2,
          title: 'Check-in saved',
          description: model.biometricsSaved,
        }),
      button(h, {
        label: 'Save check-in',
        variant: 'primary',
        size: 'sm',
        onPress: Messages.FondMessage.SavedCheckinForm(),
      }),
    ),
  );
}

function nativeMealRow(h: NativeFondH, meal: MealLog) {
  const smallGap = NativeTokens.nativeMetrics.spacing * 2;
  return NativeList.listItem(h)
    .key(`native-meal-${meal.id}`)
    .children(
      h.view.style({ flex: 1, gap: smallGap }).children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: smallGap,
          })
          .children(
            h.view
              .style({ flex: 1, minWidth: 0, gap: NativeTokens.nativeMetrics.spacing })
              .children(
                text(h).children(meal.title),
                h.view
                  .style({ flexDirection: 'row', flexWrap: 'wrap', gap: smallGap })
                  .children(
                    badge(h, { label: meal.mealSlot, variant: 'secondary', size: 'sm' }),
                    badge(h, { label: meal.source, variant: 'outline', size: 'sm' }),
                  ),
                Confirm.mutedTabular(
                  h,
                  `${meal.kcal} kcal · ${meal.proteinG}g P · ${meal.carbsG}g C · ${meal.fatG}g F`,
                ),
              ),
            Confirm.confirmActionButton(h, {
              key: `confirm-remove-meal-${meal.id}`,
              label: 'Remove',
              accessibleName: `Remove ${meal.title}`,
              variant: 'ghost',
              size: 'sm',
              title: 'Remove meal?',
              description: `Remove ${meal.title} from today's log?`,
              confirmLabel: 'Remove',
              onConfirm: Messages.FondMessage.DeletedMealLog({ id: meal.id }),
            }),
          ),
      ),
    );
}

function nativeTodayMealsCard(h: NativeFondH, state: FondViewState, targets: NativeTargets) {
  const smallGap = NativeTokens.nativeMetrics.spacing * 2;
  const totals = `${state.todayMacros.kcal} / ${targets.kcalTarget} kcal · ${state.todayMacros.proteinG} / ${targets.proteinTarget}g P · C ${state.todayMacros.carbsG}g · F ${state.todayMacros.fatG}g`;

  return NativeCard.card(h, { size: 'sm' }).children(
    h.view
      .style({ gap: smallGap })
      .children(
        h.view
          .style({ gap: NativeTokens.nativeMetrics.spacing })
          .children(Typography.h4(h).children("Today's meals"), Confirm.mutedTabular(h, totals)),
        Array.isReadonlyArrayEmpty(state.todayMeals)
          ? Typography.muted(h).children(
              'No meals logged yet — tap + below to snap a meal photo or ask Fond Agent.',
            )
          : NativeList.list(h).children(state.todayMeals.map((meal) => nativeMealRow(h, meal))),
      ),
  );
}

export function nativeTodayPanel(
  h: NativeFondH,
  model: FondModelType,
  state: FondViewState,
  loading: LoadingFlags,
) {
  const gap = NativeTokens.nativeMetrics.spacing * 3;
  if (loading.loadingSync) {
    return skeletonCards(h, 4);
  }
  const targets = readNativeTargets(state);
  const loggedSteps = state.todayCheckin?.steps;
  const stepsDescription =
    loggedSteps !== null && loggedSteps !== undefined
      ? `Logged ${loggedSteps.toLocaleString('en-US')}`
      : 'Not logged yet';

  return h.view.style({ gap }).children(
    Typography.h3(h).children(`${state.activeProfile?.name ?? 'Household'} · ${state.todayDate}`),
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
    nativeTodayMealsCard(h, state, targets),
    nativeHabitsCard(h, state.todayCheckin, targets),
    nativeBiometricsCard(h, model, state.todayCheckin),
  );
}

export function nativeMealsPanel(h: NativeFondH, state: FondViewState, loading: LoadingFlags) {
  const gap = NativeTokens.nativeMetrics.spacing * 3;
  const smallGap = NativeTokens.nativeMetrics.spacing * 2;
  const activeName = state.activeProfile?.name ?? state.activeProfileId;

  if (loading.loadingSync || loading.catalogLoading) {
    return skeletonCards(h, 3);
  }

  return h.view.style({ gap }).children(
    Typography.h3(h).children(`Meal ballot · Week of ${state.weekOf}`),
    Confirm.mutedTabular(
      h,
      `Voting as ${activeName} · ${state.recipeMatches.length} recipes (${state.readyRecipesCount} ready now)`,
    ),
    Array.isReadonlyArrayEmpty(state.recipeMatches)
      ? emptyState(h, {
          title: 'No recipes loaded yet',
          description: 'Reload the Fond catalog to browse recipes and vote for the week.',
          action: button(h, {
            label: 'Reload catalog',
            variant: 'secondary',
            size: 'sm',
            onPress: Messages.FondMessage.RequestedCatalogReload(),
          }),
        })
      : NativeList.list(h).children(
          state.recipeMatches.map((match) => {
            const { recipe } = match;
            const macros = CatalogTypes.estimateRecipeMacros(recipe, state.ingredientMap);
            const avoidHit = PantryState.recipeHasAvoid(
              recipe,
              state.activeProfile?.avoidList ?? [],
            );
            const myVote =
              state.weekVotes.find(
                (vote) => vote.recipeId === recipe.id && vote.profileId === state.activeProfileId,
              )?.vote ?? null;

            return NativeList.listItem(h)
              .key(`native-recipe-${recipe.id}`)
              .children(
                h.view.style({ flex: 1, minWidth: 0, gap: smallGap }).children(
                  text(h).children(recipe.name),
                  Confirm.mutedTabular(
                    h,
                    `${macros.protein} g P · ${macros.kcal} kcal · ${recipe.minutes.total} min`,
                  ),
                  h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: smallGap }).children(
                    badge(h, {
                      label: match.readyNow ? 'Ready now' : `${match.missingCount} away`,
                      variant: match.readyNow ? 'success-light' : 'secondary',
                    }),
                    avoidHit !== null &&
                      badge(h, { label: `Avoid: ${avoidHit}`, variant: 'destructive-light' }),
                  ),
                  h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: smallGap }).children(
                    button(h, {
                      label: 'Vote in',
                      variant: myVote === 'yes' ? 'secondary' : 'outline',
                      size: 'sm',
                      onPress: Messages.FondMessage.CastMealVote({
                        recipeId: recipe.id,
                        vote: 'yes',
                      }),
                    }),
                    button(h, {
                      label: 'Craving',
                      variant: myVote === 'craving' ? 'secondary' : 'outline',
                      size: 'sm',
                      onPress: Messages.FondMessage.CastMealVote({
                        recipeId: recipe.id,
                        vote: 'craving',
                      }),
                    }),
                    button(h, {
                      label: 'Pass',
                      variant: myVote === 'no' ? 'destructive' : 'ghost',
                      size: 'sm',
                      onPress: Messages.FondMessage.CastMealVote({
                        recipeId: recipe.id,
                        vote: 'no',
                      }),
                    }),
                  ),
                ),
              );
          }),
        ),
  );
}

export function nativeTrainPanel(h: NativeFondH, state: FondViewState, loading: LoadingFlags) {
  const gap = NativeTokens.nativeMetrics.spacing * 3;
  const smallGap = NativeTokens.nativeMetrics.spacing * 2;
  if (loading.loadingSync || loading.catalogLoading) {
    return skeletonCards(h, 3);
  }
  const program = state.activeProgram;

  if (!program) {
    return emptyState(h, {
      title: 'No training program loaded yet',
      description: 'Reload the Fond catalog to view your assigned 4-day home program.',
      action: button(h, {
        label: 'Reload catalog',
        variant: 'secondary',
        size: 'sm',
        onPress: Messages.FondMessage.RequestedCatalogReload(),
      }),
    });
  }

  const days = PantryState.WEEKDAY_ORDER.flatMap((weekday) => {
    const key = program.schedule[weekday];
    if (!key || key === 'rest') {
      return [];
    }
    const day = program.days[key];
    return day ? [{ weekday, day }] : [];
  });

  return h.view.style({ gap }).children(
    statCard(h, {
      label: `${state.activeProfile?.name ?? state.activeProfileId} program`,
      value: program.name,
      description: program.description,
      icon: Dumbbell,
    }),
    days.map(({ weekday, day }) => {
      const detail = ProgramDetails.PROGRAM_DAY_DETAILS[day.id];
      return NativeCard.card(h, { size: 'sm' })
        .key(`native-train-${weekday}-${day.id}`)
        .children(
          h.view.style({ gap: smallGap }).children(
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: smallGap,
              })
              .children(
                h.view
                  .style({ flex: 1, minWidth: 0 })
                  .children(
                    Typography.h4(h).children(
                      `${PantryState.WEEKDAY_LABELS[weekday] ?? weekday} · ${day.name}`,
                    ),
                  ),
                badge(h, {
                  label: day.optional === true ? 'Optional' : day.kind,
                  variant: day.optional === true ? 'outline' : 'secondary',
                }),
              ),
            detail !== undefined && Typography.muted(h).children(`Muscles: ${detail.muscles}`),
            detail !== undefined &&
              NativeList.list(h).children(
                detail.exercises.map((ex) =>
                  NativeList.listItem(h)
                    .key(`${day.id}-${ex.name}`)
                    .children(
                      h.view
                        .style({
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: smallGap,
                        })
                        .children(
                          h.view
                            .style({ flex: 1, minWidth: 0 })
                            .children(text(h).children(ex.name)),
                          Confirm.mutedTabular(h, ex.setsReps),
                        ),
                    ),
                ),
              ),
          ),
        );
    }),
  );
}
