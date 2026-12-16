import * as Messages from '@features/fond/model/fond-messages';
import type { FondModelType } from '@features/fond/model/fond-messages';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as TodayState from '@features/fond/model/today-state';
import type {
  ResolvedDayVitals,
  TodayTargets,
  UpNextCardData,
} from '@features/fond/model/today-state';
import * as Confirm from '@features/fond/native/confirm';
import type { NativeFondH } from '@features/fond/native/confirm';
import * as NativeTodayMealModal from '@features/fond/native/today-meal-modal';
import * as NativeTodayVitals from '@features/fond/native/today-vitals';
import * as NativeTodayVitalsModal from '@features/fond/native/today-vitals-modal';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import * as NativeCard from '@repo/design-system/ui/native/card';
import * as NativeList from '@repo/design-system/ui/native/list';
import { progress } from '@repo/design-system/ui/native/progress';
import { ringChart } from '@repo/design-system/ui/native/ring-chart';
import { skeleton } from '@repo/design-system/ui/native/skeleton';
import { switchControl } from '@repo/design-system/ui/native/switch';
import { text } from '@repo/design-system/ui/native/text';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { MealLog } from '@repo/fond/contract/fond';
import { Array } from 'effect';
import { ArrowRight, Copy, Pencil, Trash2 } from 'lucide';

type LoadingFlags = {
  readonly loadingSync: boolean;
  readonly catalogLoading: boolean;
};

function todaySkeletonCards(h: NativeFondH, count: number) {
  const space = NativeTokens.nativeMetrics.spacing;
  return h.view.style({ gap: space * 3 }).children(
    Array.makeBy(count, (index) =>
      NativeCard.card(h, { size: 'sm' })
        .key(`native-today-skel-${index}`)
        .children(
          h.view
            .style({ gap: space * 2 })
            .children(
              skeleton(h, { height: 4, width: 40 }),
              skeleton(h, { height: 6, width: 56 }),
              skeleton(h, { height: 3, width: 72 }),
            ),
        ),
    ),
  );
}

function nativeDateStrip(h: NativeFondH, state: FondViewState) {
  const space = NativeTokens.nativeMetrics.spacing;
  const days = TodayState.buildDateStrip(state.todayDate, state.selectedDate);
  const viewingPast = state.selectedDate !== state.todayDate;

  return h.view.style({ gap: space * 1.5 }).children(
    h.scroll
      .prop('horizontal', true)
      .prop('showsHorizontalScrollIndicator', false)
      .children(
        h.view.style({ flexDirection: 'row', gap: space * 1.5 }).children(
          days.map((day) =>
            button(h, {
              label: `${day.shortLabel} ${day.dayNum}`,
              accessibleName: `Select ${day.date}`,
              variant: day.isSelected ? 'secondary' : 'outline',
              size: 'sm',
              onPress: Messages.FondMessage.SelectedDate({ date: day.date }),
            }),
          ),
        ),
      ),
    viewingPast &&
      h.view.style({ alignItems: 'flex-start' }).children(
        button(h, {
          label: 'Jump to Today',
          variant: 'ghost',
          size: 'sm',
          onPress: Messages.FondMessage.SelectedDate({ date: state.todayDate }),
        }),
      ),
  );
}

function nativeMacroRow(h: NativeFondH, label: string, consumed: number, target: number) {
  const space = NativeTokens.nativeMetrics.spacing;
  return h.view.style({ gap: space }).children(
    h.view
      .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
      .children(text(h).children(label), Confirm.mutedTabular(h, `${consumed} / ${target} g`)),
    progress(h, {
      value: Math.min(consumed, target),
      max: Math.max(1, target),
      label: `${label} target progress`,
      size: 'sm',
    }),
  );
}

function nativeHeroNutritionCard(h: NativeFondH, state: FondViewState, targets: TodayTargets) {
  const space = NativeTokens.nativeMetrics.spacing;
  const { kcal, proteinG, carbsG, fatG } = state.todayMacros;
  const remaining = targets.kcalTarget - kcal;
  const centerValue = remaining >= 0 ? `${remaining}` : `+${Math.abs(remaining)}`;
  const centerLabel = remaining >= 0 ? 'kcal left' : 'kcal over';
  const scheduleBadge = targets.isTrainingDay ? 'Training day target' : 'Rest day target';

  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap: space * 3 }).children(
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: space * 3 }).children(
        ringChart(h, {
          size: space * 30,
          strokeWidth: space * 2.5,
          data: [
            {
              label: 'Calories',
              value: Math.min(kcal, targets.kcalTarget),
              maxValue: Math.max(1, targets.kcalTarget),
              color: remaining < 0 ? h.reads.theme.danger : h.reads.theme.accent,
            },
          ],
          center: { value: centerValue, label: centerLabel },
          ariaLabel: `${centerValue} ${centerLabel} of ${targets.kcalTarget} calorie target`,
        }),
        h.view
          .style({ flex: 1, minWidth: 0, gap: space * 1.5 })
          .children(
            badge(h, { label: scheduleBadge, variant: 'secondary', size: 'sm' }),
            Typography.h4(h).children(`${kcal} / ${targets.kcalTarget} kcal`),
            Confirm.mutedTabular(h, `${targets.phaseLabel} phase · Avoid: ${targets.avoidSummary}`),
          ),
      ),
      h.view
        .style({ gap: space * 2 })
        .children(
          nativeMacroRow(h, 'Protein', proteinG, targets.proteinTarget),
          nativeMacroRow(h, 'Carbs', carbsG, targets.carbsTarget),
          nativeMacroRow(h, 'Fat', fatG, targets.fatTarget),
        ),
    ),
  );
}

function nativeUpNextCard(h: NativeFondH, nextUp: UpNextCardData) {
  const space = NativeTokens.nativeMetrics.spacing;
  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap: space * 2 }).children(
      badge(h, { label: nextUp.badge, variant: 'outline', size: 'sm' }),
      Typography.h4(h).children(nextUp.title),
      Typography.muted(h).children(nextUp.detail),
      nextUp.targetSection !== 'today' &&
        h.view.style({ alignItems: 'flex-start' }).children(
          button(h, {
            label: nextUp.ctaLabel,
            icon: ArrowRight,
            variant: 'primary',
            size: 'sm',
            onPress: Messages.FondMessage.RequestedSection({ section: nextUp.targetSection }),
          }),
        ),
    ),
  );
}

function nativeHabitsCard(
  h: NativeFondH,
  state: FondViewState,
  vitals: ResolvedDayVitals,
  targets: TodayTargets,
) {
  const space = NativeTokens.nativeMetrics.spacing;
  const auto = TodayState.autoHabitStatus(targets, state.todayMacros);

  return NativeCard.card(h, { size: 'sm' }).children(
    h.view.style({ gap: space * 2 }).children(
      Typography.h4(h).children('Daily habits'),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: space * 1.5 }).children(
        badge(h, {
          label: `Protein hit (${targets.proteinTarget} g)`,
          dot: auto.proteinHit,
          variant: auto.proteinHit ? 'default' : 'outline',
          size: 'sm',
        }),
        badge(h, {
          label: `Calorie window (${targets.kcalTarget} kcal)`,
          dot: auto.kcalHit,
          variant: auto.kcalHit ? 'default' : 'outline',
          size: 'sm',
        }),
      ),
      switchControl(h, {
        label: 'Creatine (5 g)',
        checked: vitals.creatineDone,
        onToggle: (value) => Messages.FondMessage.ToggledCheckinHabit({ field: 'creatine', value }),
      }),
      switchControl(h, {
        label: 'Strength workout',
        checked: vitals.workoutDone,
        onToggle: (value) =>
          Messages.FondMessage.ToggledCheckinHabit({ field: 'workoutDone', value }),
      }),
      switchControl(h, {
        label: 'Zone 2 ride',
        checked: vitals.zone2Done,
        onToggle: (value) =>
          Messages.FondMessage.ToggledCheckinHabit({ field: 'zone2Done', value }),
      }),
    ),
  );
}

function nativeMealRow(h: NativeFondH, meal: MealLog) {
  const space = NativeTokens.nativeMetrics.spacing;
  return NativeList.listItem(h)
    .key(`native-meal-${meal.id}`)
    .children(
      h.view.style({ flex: 1, gap: space * 1.5 }).children(
        h.view
          .style({
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: space,
          })
          .children(
            h.view.style({ flex: 1, minWidth: 0, gap: space }).children(
              text(h).children(meal.title),
              Confirm.mutedTabular(
                h,
                `${meal.kcal} kcal · ${meal.proteinG}g P · ${meal.carbsG}g C · ${meal.fatG}g F`,
              ),
              h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: space }).children(
                badge(h, {
                  label: TodayState.humanMealSlot(meal.mealSlot),
                  variant: 'secondary',
                  size: 'sm',
                }),
                badge(h, {
                  label: TodayState.humanMealSource(meal.source),
                  variant: 'outline',
                  size: 'sm',
                }),
              ),
            ),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: space * 0.5 }).children(
              button(h, {
                accessibleName: `Edit ${meal.title}`,
                icon: Pencil,
                variant: 'ghost',
                size: 'icon-sm',
                onPress: Messages.FondMessage.OpenedEditMeal({ id: meal.id }),
              }),
              button(h, {
                accessibleName: `Repeat ${meal.title}`,
                icon: Copy,
                variant: 'ghost',
                size: 'icon-sm',
                onPress: Messages.FondMessage.RepeatedMealLog({ id: meal.id }),
              }),
              button(h, {
                accessibleName: `Remove ${meal.title}`,
                icon: Trash2,
                variant: 'ghost',
                size: 'icon-sm',
                onPress: Messages.FondMessage.DeletedMealLog({ id: meal.id }),
              }),
            ),
          ),
      ),
    );
}

function nativeTodayMealsCard(h: NativeFondH, state: FondViewState, targets: TodayTargets) {
  const space = NativeTokens.nativeMetrics.spacing;
  const totals = `${state.todayMacros.kcal} / ${targets.kcalTarget} kcal · ${state.todayMacros.proteinG} / ${targets.proteinTarget}g P · ${state.todayMacros.carbsG}g C · ${state.todayMacros.fatG}g F`;

  return NativeCard.card(h, { size: 'sm' }).children(
    h.view
      .style({ gap: space * 2 })
      .children(
        h.view
          .style({ gap: space })
          .children(Typography.h4(h).children("Today's meals"), Confirm.mutedTabular(h, totals)),
        Array.isReadonlyArrayEmpty(state.todayMeals)
          ? Typography.muted(h).children(
              'No meals logged for this day yet. Tap + below to log a photo, paste, or recipe.',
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
  const space = NativeTokens.nativeMetrics.spacing;
  if (loading.loadingSync) {
    return todaySkeletonCards(h, 4);
  }
  const targets = TodayState.resolveDailyTargets(
    state.activeProfile,
    state.activeProgram,
    state.selectedDate,
  );
  const vitals = TodayState.resolveDayVitals({
    userId: state.userId,
    date: state.selectedDate,
    personalVitals: state.personalVitals,
    checkin: state.todayCheckin,
  });
  const nextUp = TodayState.resolveUpNextCard({
    targets,
    vitals,
    dayMeals: state.todayMeals,
    macros: state.todayMacros,
    mealPlanSlots: state.mealPlanSlots,
    weekOf: state.weekOf,
    selectedDate: state.selectedDate,
    recipeMatches: state.recipeMatches,
    workouts: state.personalWorkouts,
  });

  return h.view
    .style({ gap: space * 3 })
    .children(
      Typography.h3(h).children(
        `${state.activeProfile?.name ?? 'Household'} · ${state.selectedDate}`,
      ),
      nativeDateStrip(h, state),
      nativeHeroNutritionCard(h, state, targets),
      nativeUpNextCard(h, nextUp),
      NativeTodayVitals.nativeTodayVitalsSection(h, model, state, vitals, targets),
      nativeHabitsCard(h, state, vitals, targets),
      nativeTodayMealsCard(h, state, targets),
      NativeTodayVitalsModal.nativeTodayVitalsModal(h, model, state, vitals),
      NativeTodayMealModal.nativeTodayMealModal(h, model.mealEditor),
    );
}
