import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import { nativeCoachCreatorSheet } from '@features/workout/native/coach-creator-sheet';
import { nativeWeightSheet } from '@features/workout/native/weight-sheet';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as NativeAlert from '@repo/design-system/ui/native/alert';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import * as Progress from '@repo/design-system/ui/native/progress';
import { switchControl } from '@repo/design-system/ui/native/switch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as Coach from '@repo/workout/types/coach-character';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import { Activity, Check, Flame, HeartPulse, Moon, RefreshCw, Scale, Sparkles } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function resolveHealthBadge(status: WorkoutModel.WorkoutModelState['healthStatus']) {
  if (status.authorized) {
    return { label: 'Connected', variant: 'success-light' as const };
  }
  if (status.status === 'sharingDenied') {
    return { label: 'Declined', variant: 'warning-light' as const };
  }
  if (status.available) {
    return { label: 'Not linked', variant: 'outline' as const };
  }
  return { label: 'iPhone only', variant: 'outline' as const };
}

function renderAppleHealthCard<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const statusBadge = resolveHealthBadge(model.healthStatus);
  const { authorized } = model.healthStatus;

  return h.view
    .style({
      backgroundColor: t.surfaceRaised,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      paddingHorizontal: m.spacing * 4,
      paddingVertical: m.spacing * 4,
      gap: m.spacing * 3.5,
    })
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: m.spacing * 2,
        })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2 })
            .children(
              icon(h, { icon: HeartPulse, size: m.spacing * 5.5, color: t.accent }),
              Typography.h3(h).children('Apple Health'),
            ),
          badge(h, { variant: statusBadge.variant, label: statusBadge.label }),
        ),
      Typography.muted(h).children(
        authorized
          ? 'Syncing steps, active energy, weight, sleep, resting heart rate, and HRV directly from Apple Health.'
          : 'Connect Apple Health to read daily vitals, auto-credit active days toward your streak, and save completed workouts.',
      ),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 2 }).children(
        button(h, {
          label: authorized ? 'Sync Apple Health' : 'Link Apple Health',
          loadingLabel: authorized ? 'Syncing…' : 'Linking…',
          loading: model.healthBusy,
          variant: 'primary',
          size: 'sm',
          icon: authorized ? RefreshCw : HeartPulse,
          onPress: mapMsg(authorized ? Message.ClickedSyncHealth() : Message.ClickedLinkHealth()),
        }),
        button(h, {
          label: 'Log active day',
          accessibleName: 'Log Apple Health active day',
          variant: 'secondary',
          size: 'sm',
          icon: Flame,
          onPress: mapMsg(Message.ClickedHealthActiveDay()),
        }),
      ),
      h.view
        .style({
          paddingTop: m.spacing * 2.5,
          borderTopWidth: m.hairline,
          borderTopColor: t.line,
        })
        .children(
          switchControl(h, {
            label: 'Auto-export workouts to Apple Health',
            checked: model.goals.autoExportWorkouts,
            onToggle: (checked) =>
              mapMsg(
                Message.UpdatedGoals({
                  goals: { ...model.goals, autoExportWorkouts: checked },
                  notice: checked
                    ? 'Completed workouts will export to Apple Health.'
                    : 'Auto-export to Apple Health paused.',
                }),
              ),
          }),
        ),
    );
}

function renderMetricTile<M>(
  h: ThemedH<M>,
  options: {
    readonly title: string;
    readonly value: string;
    readonly detail: string;
    readonly iconGlyph: typeof Activity;
    readonly progressPct?: number;
  },
) {
  const t = h.reads.theme;
  return h.view
    .style({
      flex: 1,
      backgroundColor: t.surface,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      paddingHorizontal: m.spacing * 3.5,
      paddingVertical: m.spacing * 3,
      gap: m.spacing * 1.5,
    })
    .children(
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 1.5 })
        .children(
          icon(h, { icon: options.iconGlyph, size: m.spacing * 4, color: t.fgMuted }),
          Typography.muted(h).prop('numberOfLines', 1).children(options.title),
        ),
      Typography.h3(h).prop('numberOfLines', 1).children(options.value),
      options.progressPct !== undefined &&
        Progress.progress(h, {
          value: Math.max(0, Math.min(100, Math.round(options.progressPct))),
          label: `${options.title}: ${options.value}`,
        }),
      Typography.muted(h).prop('numberOfLines', 1).children(options.detail),
    );
}

function resolveMetricsDisplay(model: WorkoutModel.WorkoutModelState) {
  const { goals, healthDays } = model;
  const reversed = healthDays.toReversed();
  const todaySummary = healthDays.find((day) => day.date === model.todayDate) ?? healthDays.at(-1);
  const latestWeight =
    reversed.find((day) => day.weightLb !== undefined)?.weightLb ?? goals.manualWeightLb;
  const latestSleep = reversed.find((day) => day.sleepHours !== undefined)?.sleepHours;
  const latestHr = reversed.find((day) => day.restingHrBpm !== undefined)?.restingHrBpm;
  const latestHrv = reversed.find((day) => day.hrvMs !== undefined)?.hrvMs;

  const stepsVal = todaySummary?.steps;
  const activeVal = todaySummary?.activeKcal;
  const weightDisplay =
    latestWeight === null || latestWeight === undefined
      ? '—'
      : HealthBridge.formatWeight(latestWeight, goals.weightUnit);
  const weightGoalDetail =
    goals.targetWeightLb === null
      ? 'Tap Log weight to track'
      : `Goal ${HealthBridge.formatWeight(goals.targetWeightLb, goals.weightUnit)}`;
  const recoveryValue = latestSleep === undefined ? '—' : `${latestSleep.toFixed(1)}h`;
  const vitalsParts: string[] = [];
  if (latestHr !== undefined) {
    vitalsParts.push(`${latestHr} bpm`);
  }
  if (latestHrv !== undefined) {
    vitalsParts.push(`${latestHrv} ms HRV`);
  }
  return {
    stepsValue: stepsVal === undefined ? '—' : stepsVal.toLocaleString(),
    stepsPct: stepsVal === undefined ? 0 : (stepsVal / goals.dailyStepsGoal) * 100,
    activeValue: activeVal === undefined ? '—' : `${activeVal}`,
    activePct: activeVal === undefined ? 0 : (activeVal / goals.dailyActiveKcalGoal) * 100,
    weightDisplay,
    weightGoalDetail,
    recoveryValue,
    recoveryDetail: vitalsParts.length > 0 ? vitalsParts.join(' · ') : 'Sleep, RHR & HRV',
  };
}

function renderPersonalMetrics<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { goals } = model;
  const metrics = resolveMetricsDisplay(model);

  return h.view.style({ gap: m.spacing * 2.5 }).children(
    h.view
      .style({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: m.spacing * 2,
      })
      .children(
        Typography.h3(h).children('Personal metrics'),
        button(h, {
          label: 'Log weight',
          variant: 'secondary',
          size: 'sm',
          icon: Scale,
          onPress: mapMsg(Message.OpenedWeightSheet()),
        }),
      ),
    h.view.style({ flexDirection: 'row', gap: m.spacing * 2.5 }).children(
      renderMetricTile(h, {
        title: 'Steps',
        value: metrics.stepsValue,
        detail: `Goal ${goals.dailyStepsGoal.toLocaleString()}`,
        iconGlyph: Activity,
        progressPct: metrics.stepsPct,
      }),
      renderMetricTile(h, {
        title: 'Active kcal',
        value: metrics.activeValue,
        detail: `Goal ${goals.dailyActiveKcalGoal} kcal`,
        iconGlyph: Flame,
        progressPct: metrics.activePct,
      }),
    ),
    h.view.style({ flexDirection: 'row', gap: m.spacing * 2.5 }).children(
      renderMetricTile(h, {
        title: 'Weight',
        value: metrics.weightDisplay,
        detail: metrics.weightGoalDetail,
        iconGlyph: Scale,
      }),
      renderMetricTile(h, {
        title: 'Recovery',
        value: metrics.recoveryValue,
        detail: metrics.recoveryDetail,
        iconGlyph: Moon,
      }),
    ),
  );
}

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

function renderCoachStudioCard<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const cfg = model.coachCharacter;
  const baseLabel = Coach.COACH_MODEL_FILES[cfg.baseModel].label;
  return h.view
    .style({
      backgroundColor: t.surfaceRaised,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      paddingHorizontal: m.spacing * 4,
      paddingVertical: m.spacing * 4,
      gap: m.spacing * 3,
    })
    .children(
      h.view
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: m.spacing * 2,
        })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 2 })
            .children(
              icon(h, { icon: Sparkles, size: m.spacing * 5, color: t.accent }),
              Typography.h3(h).children('Fond Coach'),
            ),
          badge(h, { variant: 'outline', label: baseLabel }),
        ),
      Typography.muted(h).children(
        `Hair: ${cfg.hairStyle} · Top: ${cfg.topStyle} · Gear: ${cfg.headgear}/${cfg.wristgear}`,
      ),
      button(h, {
        label: 'Customize coach',
        variant: 'secondary',
        size: 'sm',
        icon: Sparkles,
        onPress: mapMsg(Message.ToggledCoachCreatorSheet({ open: true })),
      }),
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
                    renderCoachStudioCard(h, model, mapMsg),
                    renderAppleHealthCard(h, model, mapMsg),
                    renderPersonalMetrics(h, model, mapMsg),
                  ),
                h.view
                  .style({ flex: 1, gap: m.spacing * 4 })
                  .children(renderGoalsSection(h, model, derived, mapMsg)),
              )
          : h.view
              .style({ gap: m.spacing * 5 })
              .children(
                renderCoachStudioCard(h, model, mapMsg),
                renderAppleHealthCard(h, model, mapMsg),
                renderPersonalMetrics(h, model, mapMsg),
                renderGoalsSection(h, model, derived, mapMsg),
              ),
      ),
  );

  return {
    content,
    overlays: [
      model.weightSheetOpen && nativeWeightSheet(h, model, mapMsg),
      model.coachCreatorSheetOpen && nativeCoachCreatorSheet(h, model, mapMsg),
    ],
  };
}
