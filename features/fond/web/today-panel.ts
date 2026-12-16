import * as Messages from '@features/fond/model/fond-messages';
import type { FondMessageType, FondModelType } from '@features/fond/model/fond-messages';
import type { FondViewState } from '@features/fond/model/pantry-state';
import * as TodayState from '@features/fond/model/today-state';
import type {
  ResolvedDayVitals,
  TodayTargets,
  UpNextCardData,
} from '@features/fond/model/today-state';
import * as TodayMealDialog from '@features/fond/web/today-meal-dialog';
import * as TodayVitals from '@features/fond/web/today-vitals';
import * as TodayVitalsDialog from '@features/fond/web/today-vitals-dialog';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { icon } from '@repo/design-system/ui/web/icon';
import { iconButton } from '@repo/design-system/ui/web/icon-button';
import * as WebList from '@repo/design-system/ui/web/list';
import { progress } from '@repo/design-system/ui/web/progress';
import { ringChart } from '@repo/design-system/ui/web/ring-chart';
import { sectionHeader } from '@repo/design-system/ui/web/section-header';
import { skeleton } from '@repo/design-system/ui/web/skeleton';
import { switchControl } from '@repo/design-system/ui/web/switch';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { MealLog } from '@repo/fond/contract/fond';
import { Array } from 'effect';
import type { Html } from 'effect/ui/html';
import { ArrowRight, Copy, Pencil, Trash2 } from 'lucide';

type FondH = Html.H<FondMessageType>;

function todayLoadingState(h: FondH) {
  return h.section
    .attr('role', 'status')
    .attr('aria-label', 'Today Cockpit')
    .class('flex flex-col gap-4')
    .children(
      skeleton(h, { height: 12, className: 'w-full' }),
      skeleton(h, { height: 40, className: 'w-full' }),
      h.div
        .class('grid grid-cols-1 gap-3 @md:grid-cols-2')
        .children(
          skeleton(h, { height: 28, className: 'w-full' }),
          skeleton(h, { height: 28, className: 'w-full' }),
        ),
      skeleton(h, { height: 32, className: 'w-full' }),
    );
}

function dateStripCard(h: FondH, state: FondViewState) {
  const days = TodayState.buildDateStrip(state.todayDate, state.selectedDate);
  const viewingPast = state.selectedDate !== state.todayDate;

  return h.div.class('flex flex-wrap items-center justify-between gap-2').children(
    h.div
      .attr('role', 'group')
      .attr('aria-label', 'Select date')
      .class('flex flex-wrap items-center gap-1.5')
      .children(
        days.map((day) =>
          button(h, {
            label: `${day.shortLabel} ${day.dayNum}`,
            accessibleName: `Select ${day.date}`,
            variant: day.isSelected ? 'secondary' : 'ghost',
            size: 'sm',
            onPress: Messages.FondMessage.SelectedDate({ date: day.date }),
          }).attr('aria-pressed', day.isSelected ? 'true' : 'false'),
        ),
      ),
    viewingPast &&
      button(h, {
        label: 'Jump to Today',
        variant: 'outline',
        size: 'sm',
        onPress: Messages.FondMessage.SelectedDate({ date: state.todayDate }),
      }),
  );
}

function macroProgressRow(h: FondH, label: string, consumed: number, target: number) {
  return h.div.class('flex flex-col gap-1').children(
    h.div
      .class('flex items-baseline justify-between gap-2 text-caption')
      .children(
        h.span.class('font-medium text-fg').children(label),
        h.span.class('text-fg-muted tabular-nums').children(`${consumed} / ${target} g`),
      ),
    progress(h, {
      value: Math.min(consumed, target),
      max: Math.max(1, target),
      label: `${label} target progress`,
      size: 'sm',
    }),
  );
}

function heroNutritionCard(h: FondH, state: FondViewState, targets: TodayTargets) {
  const { kcal, proteinG, carbsG, fatG } = state.todayMacros;
  const remaining = targets.kcalTarget - kcal;
  const centerValue = remaining >= 0 ? `${remaining}` : `+${Math.abs(remaining)}`;
  const centerLabel = remaining >= 0 ? 'kcal left' : 'kcal over';
  const scheduleBadge = targets.isTrainingDay ? 'Training day target' : 'Rest day target';

  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-4 @md:flex-row @md:items-center @md:justify-between').children(
      h.div.class('flex items-center gap-4').children(
        ringChart(h, {
          size: 132,
          strokeWidth: 12,
          data: [
            {
              label: 'Calories',
              value: Math.min(kcal, targets.kcalTarget),
              maxValue: Math.max(1, targets.kcalTarget),
              color: remaining < 0 ? '#b91c1c' : '#c2410c',
            },
          ],
          center: { value: centerValue, label: centerLabel },
          ariaLabel: `${centerValue} ${centerLabel} of ${targets.kcalTarget} calorie target`,
        }),
        h.div
          .class('flex flex-col gap-1.5')
          .children(
            badge(h, { label: scheduleBadge, variant: 'secondary', size: 'sm' }),
            h.span
              .class('text-title font-medium text-fg tabular-nums')
              .children(`${kcal} / ${targets.kcalTarget} kcal`),
            h.span
              .class('text-caption text-fg-muted')
              .children(`${targets.phaseLabel} phase · Avoid: ${targets.avoidSummary}`),
          ),
      ),
      h.div
        .class('flex min-w-0 flex-1 flex-col gap-2.5 max-w-sm')
        .children(
          macroProgressRow(h, 'Protein', proteinG, targets.proteinTarget),
          macroProgressRow(h, 'Carbs', carbsG, targets.carbsTarget),
          macroProgressRow(h, 'Fat', fatG, targets.fatTarget),
        ),
    ),
  );
}

function upNextCard(h: FondH, nextUp: UpNextCardData) {
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex min-h-14 flex-wrap items-center justify-between gap-3').children(
      h.div
        .class('flex min-w-0 flex-1 flex-col items-start gap-1')
        .children(
          badge(h, { label: nextUp.badge, variant: 'outline', size: 'sm' }),
          h.span.class('text-body font-medium text-fg').children(nextUp.title),
          h.span.class('text-caption text-fg-muted').children(nextUp.detail),
        ),
      nextUp.targetSection !== 'today' &&
        button(h, {
          label: nextUp.ctaLabel,
          icon: ArrowRight,
          variant: 'primary',
          size: 'sm',
          onPress: Messages.FondMessage.RequestedSection({ section: nextUp.targetSection }),
        }),
    ),
  );
}

function todayHabitsCard(
  h: FondH,
  state: FondViewState,
  vitals: ResolvedDayVitals,
  targets: TodayTargets,
) {
  const auto = TodayState.autoHabitStatus(targets, state.todayMacros);
  return WebCard.card(h, { size: 'sm' }).children(
    h.div.class('flex flex-col gap-3').children(
      sectionHeader(h, {
        size: 'sm',
        title: 'Daily habits',
        description: 'Auto-calculated nutrition checks plus your daily training & creatine habits.',
      }),
      h.div.class('flex flex-wrap items-center gap-2').children(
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
      h.div.class('grid grid-cols-1 gap-3 @md:grid-cols-3').children(
        switchControl(h, {
          label: 'Creatine (5 g)',
          checked: vitals.creatineDone,
          onToggle: (value) =>
            Messages.FondMessage.ToggledCheckinHabit({ field: 'creatine', value }),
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
          h.div.class('flex min-w-0 flex-1 flex-col gap-1').children(
            h.div.class('flex flex-wrap items-center gap-2').children(
              h.span.class('truncate text-body font-medium text-fg').children(meal.title),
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
            h.span
              .class('text-caption text-fg-muted tabular-nums')
              .children(
                `${meal.kcal} kcal · ${meal.proteinG}g P · ${meal.carbsG}g C · ${meal.fatG}g F`,
              ),
          ),
          h.div.class('flex items-center gap-1').children(
            iconButton(h, {
              variant: 'ghost',
              size: 'sm',
              ariaLabel: `Edit ${meal.title}`,
              onPress: Messages.FondMessage.OpenedEditMeal({ id: meal.id }),
            }).children(icon(h, { icon: Pencil, size: 16 })),
            iconButton(h, {
              variant: 'ghost',
              size: 'sm',
              ariaLabel: `Repeat ${meal.title}`,
              onPress: Messages.FondMessage.RepeatedMealLog({ id: meal.id }),
            }).children(icon(h, { icon: Copy, size: 16 })),
            iconButton(h, {
              variant: 'ghost',
              size: 'sm',
              ariaLabel: `Remove ${meal.title}`,
              onPress: Messages.FondMessage.DeletedMealLog({ id: meal.id }),
            }).children(icon(h, { icon: Trash2, size: 16 })),
          ),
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
            'No meals logged for this day yet. Use + Quick actions to log a photo, paste, or recipe.',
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

  return h.section
    .attr('aria-label', 'Today Cockpit')
    .class('flex flex-col gap-4')
    .children(
      dateStripCard(h, state),
      heroNutritionCard(h, state, targets),
      upNextCard(h, nextUp),
      TodayVitals.todayVitalsSection(h, model, state, vitals, targets),
      todayHabitsCard(h, state, vitals, targets),
      todayMealsCard(h, state, targets),
      TodayVitalsDialog.todayVitalsDialog(h, model, state, vitals),
      TodayMealDialog.todayMealDialog(h, model.mealEditor),
    );
}
