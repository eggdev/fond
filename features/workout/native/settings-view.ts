import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as HealthSettingsCard from '@features/workout/native/health-settings-card';
import { nativeHeartRateSettingsCard } from '@features/workout/native/hr-settings-card';
import { nativeWeightSheet } from '@features/workout/native/weight-sheet';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { button } from '@repo/design-system/ui/native/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import { Check } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function renderGoalsSection<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const { goals } = model;
  const { scheduledWeekdays } = derived.streak;

  return h.view.style({ gap: m.spacing * 2.5 }).children(
    Typography.h3(h).children('Goals & preferences'),
    h.view
      .style({
        backgroundColor: t.surface,
        borderRadius: m.radiusSurface,
        borderWidth: m.hairline,
        borderColor: t.line,
        paddingHorizontal: m.spacing * 4,
        paddingVertical: m.spacing * 4,
        gap: m.spacing * 4,
      })
      .children(
        h.view.style({ gap: m.spacing * 2 }).children(
          h.view
            .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
            .children(
              Typography.h4(h).children('Session duration target'),
              Typography.muted(h).children(`${goals.targetSessionMinutes} min`),
            ),
          h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
            Helpers.SESSION_MINUTE_PRESETS.map((mins) => {
              const isSelected = goals.targetSessionMinutes === mins;
              return button(h, {
                label: `${mins}m`,
                accessibleName: `${mins} minute session target`,
                variant: isSelected ? 'outline' : 'ghost',
                size: 'sm',
                ...(isSelected ? { icon: Check } : {}),
                onPress: mapMsg(
                  Message.UpdatedGoals({
                    goals: { ...goals, targetSessionMinutes: mins },
                    notice: `Target workout duration set to ${mins} min.`,
                  }),
                ),
              }).key(`mins-${mins}`);
            }),
          ),
        ),
        h.view
          .style({
            gap: m.spacing * 2,
            paddingTop: m.spacing * 3,
            borderTopWidth: m.hairline,
            borderTopColor: t.line,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              })
              .children(
                Typography.h4(h).children('Daily steps goal'),
                Typography.muted(h).children(goals.dailyStepsGoal.toLocaleString()),
              ),
            h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
              Helpers.DAILY_STEPS_PRESETS.map((steps) => {
                const isSelected = goals.dailyStepsGoal === steps;
                return button(h, {
                  label: `${Math.round(steps / 1000)}k`,
                  accessibleName: `${steps} daily steps goal`,
                  variant: isSelected ? 'outline' : 'ghost',
                  size: 'sm',
                  ...(isSelected ? { icon: Check } : {}),
                  onPress: mapMsg(
                    Message.UpdatedGoals({
                      goals: { ...goals, dailyStepsGoal: steps },
                      notice: `Daily steps goal set to ${steps.toLocaleString()}.`,
                    }),
                  ),
                }).key(`steps-${steps}`);
              }),
            ),
          ),
        h.view
          .style({
            gap: m.spacing * 2,
            paddingTop: m.spacing * 3,
            borderTopWidth: m.hairline,
            borderTopColor: t.line,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              })
              .children(
                Typography.h4(h).children('Daily active energy goal'),
                Typography.muted(h).children(`${goals.dailyActiveKcalGoal} kcal`),
              ),
            h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
              Helpers.DAILY_KCAL_PRESETS.map((kcal) => {
                const isSelected = goals.dailyActiveKcalGoal === kcal;
                return button(h, {
                  label: `${kcal}`,
                  accessibleName: `${kcal} active kcal goal`,
                  variant: isSelected ? 'outline' : 'ghost',
                  size: 'sm',
                  ...(isSelected ? { icon: Check } : {}),
                  onPress: mapMsg(
                    Message.UpdatedGoals({
                      goals: { ...goals, dailyActiveKcalGoal: kcal },
                      notice: `Active energy goal set to ${kcal} kcal.`,
                    }),
                  ),
                }).key(`kcal-${kcal}`);
              }),
            ),
          ),
        h.view
          .style({
            gap: m.spacing * 2,
            paddingTop: m.spacing * 3,
            borderTopWidth: m.hairline,
            borderTopColor: t.line,
          })
          .children(
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              })
              .children(
                Typography.h4(h).children('Weekly training days'),
                Typography.muted(h).children(`${scheduledWeekdays.length} days/wk`),
              ),
            h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
              Helpers.WEEKDAY_ORDER.map((entry) => {
                const isSelected = scheduledWeekdays.includes(entry.day);
                return button(h, {
                  label: entry.short,
                  accessibleName: `Schedule ${entry.short}`,
                  variant: isSelected ? 'outline' : 'ghost',
                  size: 'sm',
                  ...(isSelected ? { icon: Check } : {}),
                  onPress: mapMsg(
                    Message.ToggledScheduleWeekday({
                      day: entry.day,
                      currentDays: [...scheduledWeekdays],
                    }),
                  ),
                }).key(`goal-day-${entry.day}`);
              }),
            ),
          ),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: m.spacing * 3,
            borderTopWidth: m.hairline,
            borderTopColor: t.line,
          })
          .children(
            Typography.h4(h).children('Weight units'),
            h.view.style({ flexDirection: 'row', gap: m.spacing * 1.5 }).children(
              button(h, {
                label: 'lb',
                variant: goals.weightUnit === 'lb' ? 'outline' : 'ghost',
                size: 'sm',
                ...(goals.weightUnit === 'lb' ? { icon: Check } : {}),
                onPress: mapMsg(
                  Message.UpdatedGoals({
                    goals: { ...goals, weightUnit: 'lb' },
                  }),
                ),
              }),
              button(h, {
                label: 'kg',
                variant: goals.weightUnit === 'kg' ? 'outline' : 'ghost',
                size: 'sm',
                ...(goals.weightUnit === 'kg' ? { icon: Check } : {}),
                onPress: mapMsg(
                  Message.UpdatedGoals({
                    goals: { ...goals, weightUnit: 'kg' },
                  }),
                ),
              }),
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
  const isWide = h.reads.theme.isWide === true;
  const content = h.scroll.style({ flex: 1 }).children(
    h.view
      .style({
        paddingHorizontal: isWide ? m.spacing * 7 : m.spacing * 5,
        paddingTop: m.spacing * 4,
        paddingBottom: m.spacing * 6,
        gap: m.spacing * 5,
      })
      .children(
        Typography.h1(h).children('Settings'),
        model.errorMessage !== null &&
          NativeAlert.alert(h, {
            variant: 'destructive',
            size: 'sm',
            description: model.errorMessage,
          }),
        model.statusNotice !== null &&
          NativeAlert.alert(h, {
            tone: 'accent',
            size: 'sm',
            description: model.statusNotice,
          }),
        isWide
          ? h.view
              .style({ flexDirection: 'row', alignItems: 'flex-start', gap: m.spacing * 5 })
              .children(
                h.view
                  .style({ flex: 1, gap: m.spacing * 4 })
                  .children(
                    HealthSettingsCard.renderAppleHealthCard(h, model, mapMsg),
                    HealthSettingsCard.renderPersonalMetrics(h, model, mapMsg),
                  ),
                h.view
                  .style({ flex: 1, gap: m.spacing * 4 })
                  .children(
                    nativeHeartRateSettingsCard(h, model, derived, mapMsg),
                    renderGoalsSection(h, model, derived, mapMsg),
                  ),
              )
          : h.view
              .style({ gap: m.spacing * 5 })
              .children(
                HealthSettingsCard.renderAppleHealthCard(h, model, mapMsg),
                HealthSettingsCard.renderPersonalMetrics(h, model, mapMsg),
                nativeHeartRateSettingsCard(h, model, derived, mapMsg),
                renderGoalsSection(h, model, derived, mapMsg),
              ),
      ),
  );

  return {
    content,
    overlays: [model.weightSheetOpen && nativeWeightSheet(h, model, mapMsg)],
  };
}
