import * as WorkoutModel from '@features/workout/model/workout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import * as Progress from '@repo/design-system/ui/native/progress';
import { switchControl } from '@repo/design-system/ui/native/switch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import { Activity, ExternalLink, Flame, HeartPulse, Moon, RefreshCw, Scale } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function resolveHealthBadge(status: WorkoutModel.WorkoutModelState['healthStatus']) {
  if (status.authorized && status.readOnly === true) {
    return { label: 'Read-only', variant: 'info' as const };
  }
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

function resolveHealthDescription(status: WorkoutModel.WorkoutModelState['healthStatus']): string {
  if (status.authorized && status.readOnly === true) {
    return 'Reading steps, active energy, weight, sleep, resting HR, HRV, and workouts from Apple Health. Enable Workouts write in iOS Health settings to auto-export.';
  }
  if (status.authorized) {
    return 'Syncing steps, active energy, weight, sleep, resting heart rate, HRV, and workouts directly with Apple Health.';
  }
  if (status.status === 'sharingDenied') {
    return 'Apple Health access is currently off. Open iOS Settings → Health → Data Access & Devices → Fond, then tap Refresh.';
  }
  return 'Connect Apple Health to read daily vitals, auto-credit active days toward your streak, and save completed workouts.';
}

function resolvePrimaryHealthAction(authorized: boolean, isDenied: boolean) {
  if (isDenied) {
    return {
      label: 'Open Health Settings',
      loadingLabel: 'Opening…',
      icon: ExternalLink,
      msg: Message.ClickedOpenHealthSettings(),
    };
  }
  if (authorized) {
    return {
      label: 'Sync Apple Health',
      loadingLabel: 'Syncing…',
      icon: RefreshCw,
      msg: Message.ClickedSyncHealth(),
    };
  }
  return {
    label: 'Link Apple Health',
    loadingLabel: 'Linking…',
    icon: HeartPulse,
    msg: Message.ClickedLinkHealth(),
  };
}

export function renderAppleHealthCard<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const statusBadge = resolveHealthBadge(model.healthStatus);
  const { authorized, status } = model.healthStatus;
  const isDenied = !authorized && status === 'sharingDenied';
  const primary = resolvePrimaryHealthAction(authorized, isDenied);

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
      Typography.muted(h).children(resolveHealthDescription(model.healthStatus)),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 2 }).children(
        button(h, {
          label: primary.label,
          loadingLabel: primary.loadingLabel,
          loading: model.healthBusy,
          variant: 'primary',
          size: 'sm',
          icon: primary.icon,
          onPress: mapMsg(primary.msg),
        }),
        isDenied &&
          button(h, {
            label: 'Refresh',
            accessibleName: 'Refresh Apple Health status',
            loading: model.healthBusy,
            variant: 'secondary',
            size: 'sm',
            icon: RefreshCw,
            onPress: mapMsg(Message.ClickedSyncHealth()),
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

function resolveLatestWeight(
  healthDays: WorkoutModel.WorkoutModelState['healthDays'],
  goals: WorkoutModel.WorkoutModelState['goals'],
): number | null {
  const healthWeightDay = healthDays.toReversed().find((day) => day.weightLb !== undefined);
  const manualLb = goals.manualWeightLb;
  if (healthWeightDay?.weightLb === undefined) {
    return manualLb;
  }
  if (
    manualLb !== null &&
    goals.manualWeightDate !== null &&
    goals.manualWeightDate >= healthWeightDay.date
  ) {
    return manualLb;
  }
  return healthWeightDay.weightLb;
}

function resolveMetricsDisplay(model: WorkoutModel.WorkoutModelState) {
  const { goals, healthDays } = model;
  const reversed = healthDays.toReversed();
  const todaySummary = healthDays.find((day) => day.date === model.todayDate) ?? healthDays.at(-1);
  const latestWeight = resolveLatestWeight(healthDays, goals);
  const latestSleep = reversed.find((day) => day.sleepHours !== undefined)?.sleepHours;
  const latestHr = reversed.find((day) => day.restingHrBpm !== undefined)?.restingHrBpm;
  const latestHrv = reversed.find((day) => day.hrvMs !== undefined)?.hrvMs;

  const stepsVal = todaySummary?.steps;
  const activeVal = todaySummary?.activeKcal;
  const workoutMins = todaySummary?.workoutMinutes;
  const weightDisplay =
    latestWeight === null ? '—' : HealthBridge.formatWeight(latestWeight, goals.weightUnit);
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
  const activeDetail =
    workoutMins !== undefined && workoutMins > 0
      ? `${workoutMins}m Health workout`
      : `Goal ${goals.dailyActiveKcalGoal} kcal`;
  return {
    stepsValue: stepsVal === undefined ? '—' : stepsVal.toLocaleString(),
    stepsPct: stepsVal === undefined ? 0 : (stepsVal / goals.dailyStepsGoal) * 100,
    activeValue: activeVal === undefined ? '—' : `${activeVal}`,
    activePct: activeVal === undefined ? 0 : (activeVal / goals.dailyActiveKcalGoal) * 100,
    activeDetail,
    weightDisplay,
    weightGoalDetail,
    recoveryValue,
    recoveryDetail: vitalsParts.length > 0 ? vitalsParts.join(' · ') : 'Sleep, RHR & HRV',
  };
}

export function renderPersonalMetrics<M>(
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
        detail: metrics.activeDetail,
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
