import * as WorkoutModel from '@features/workout/model/workout';
import * as Studio from '@features/workout/native/studio-layout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import * as Progress from '@repo/design-system/ui/native/progress';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import { Activity, ExternalLink, Flame, HeartPulse, Moon, RefreshCw, Scale } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function resolveHealthBadge(status: WorkoutModel.WorkoutModelState['healthStatus']) {
  if (!status.available) {
    return { label: 'iPhone only', variant: 'outline' as const };
  }
  if (status.authorized && status.readOnly === true) {
    return { label: 'Read-only', variant: 'info' as const };
  }
  if (status.authorized) {
    return { label: 'Connected', variant: 'success-light' as const };
  }
  if (status.status === 'sharingDenied') {
    return { label: 'Declined', variant: 'warning-light' as const };
  }
  return { label: 'Not linked', variant: 'outline' as const };
}

function resolveHealthDescription(status: WorkoutModel.WorkoutModelState['healthStatus']): string {
  if (!status.available) {
    return 'You can still log your weight and active days here. Apple Health sync is available on iPhone.';
  }
  if (status.authorized && status.readOnly === true) {
    return 'Fond can read your metrics. Allow Fond to write workouts in Health settings to export them.';
  }
  if (status.authorized) {
    return 'Sync activity, weight, sleep and heart rate with Apple Health.';
  }
  if (status.status === 'sharingDenied') {
    return 'Apple Health access is currently off. Open iOS Settings → Health → Data Access & Devices → Fond, then tap Refresh.';
  }
  return 'Link Apple Health to see your metrics, credit active days and save workouts.';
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
  const { available, authorized, status, canWriteWorkouts, readOnly } = model.healthStatus;
  const isDenied = available && !authorized && status === 'sharingDenied';
  const canExport = available && authorized && (canWriteWorkouts ?? !readOnly);
  const primary = resolvePrimaryHealthAction(authorized, isDenied);

  return Studio.panel(h).children(
    Studio.row(h).children(
      Typography.h3(h).children('Apple Health'),
      badge(h, { variant: statusBadge.variant, label: statusBadge.label }),
    ),
    Typography.muted(h).children(resolveHealthDescription(model.healthStatus)),
    Studio.choices(h).children(
      available &&
        button(h, {
          label: primary.label,
          loadingLabel: primary.loadingLabel,
          loading: model.healthBusy,
          variant: 'primary',
          element: h.view.style({ minHeight: m.controlHeight }),
          icon: primary.icon,
          onPress: mapMsg(primary.msg),
        }),
      isDenied &&
        button(h, {
          label: 'Refresh',
          accessibleName: 'Refresh Apple Health status',
          disabled: model.healthBusy,
          variant: 'secondary',
          element: h.view.style({ minHeight: m.controlHeight }),
          icon: RefreshCw,
          onPress: mapMsg(Message.ClickedSyncHealth()),
        }),
      button(h, {
        label: 'Log active day',
        accessibleName: 'Log Apple Health active day',
        disabled: model.todayDate === '',
        variant: 'secondary',
        element: h.view.style({ minHeight: m.controlHeight }),
        icon: Flame,
        onPress: mapMsg(Message.ClickedHealthActiveDay()),
      }),
    ),
    canExport &&
      h.view
        .style({ paddingTop: m.spacing * 4, borderTopWidth: m.hairline, borderTopColor: t.line })
        .children(
          Studio.switchRow(h, {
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
    readonly progressPct?: number | undefined;
  },
) {
  const t = h.reads.theme;
  return h.view
    .style({
      flexBasis: m.spacing * 36,
      flexGrow: 1,
      flexShrink: 1,
      gap: m.spacing * 1.5,
    })
    .children(
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 1.5 })
        .children(
          icon(h, { icon: options.iconGlyph, size: m.textBody, color: t.accentText }),
          Typography.large(h).style({ flexShrink: 1 }).children(options.title),
        ),
      Studio.reading(h).children(options.value),
      options.progressPct !== undefined &&
        Progress.progress(h, {
          size: 'sm',
          value: Math.max(0, Math.min(100, Math.round(options.progressPct))),
          label: `${options.title}: ${options.value}`,
        }),
      Typography.metric(h, { size: 'muted' }).children(options.detail),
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

function progress(value: number | undefined, goal: number) {
  return value === undefined ? undefined : (value / goal) * 100;
}

function resolveMetricsDisplay(model: WorkoutModel.WorkoutModelState) {
  const { goals, healthDays } = model;
  const reversed = healthDays.toReversed();
  const activity = healthDays.find((day) => day.date === model.todayDate) ?? healthDays.at(-1);
  const latestWeight = resolveLatestWeight(healthDays, goals);
  const latestSleep = reversed.find((day) => day.sleepHours !== undefined)?.sleepHours;
  const latestHr = reversed.find((day) => day.restingHrBpm !== undefined)?.restingHrBpm;
  const latestHrv = reversed.find((day) => day.hrvMs !== undefined)?.hrvMs;

  const stepsVal = activity?.steps;
  const activeVal = activity?.activeKcal;
  const workoutMins = activity?.workoutMinutes;
  const weightDisplay =
    latestWeight === null ? '—' : HealthBridge.formatWeight(latestWeight, goals.weightUnit);
  const weightGoalDetail =
    goals.targetWeightLb === null
      ? 'No target set'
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
    activityDate: activity?.date,
    stepsValue: stepsVal === undefined ? '—' : stepsVal.toLocaleString(),
    stepsPct: progress(stepsVal, goals.dailyStepsGoal),
    activeValue: activeVal === undefined ? '—' : `${activeVal}`,
    activePct: progress(activeVal, goals.dailyActiveKcalGoal),
    activeDetail,
    weightDisplay,
    weightGoalDetail,
    recoveryValue,
    recoveryDetail: vitalsParts.length > 0 ? vitalsParts.join(' · ') : 'Sleep & heart rate',
  };
}

export function renderPersonalMetrics<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { goals } = model;
  const metrics = resolveMetricsDisplay(model);

  return Studio.panel(h)
    .style({ backgroundColor: h.reads.theme.surfaceRaised })
    .children(
      Studio.row(h).children(
        Typography.h3(h).children('Personal metrics'),
        button(h, {
          label: 'Log weight',
          variant: 'secondary',
          element: h.view.style({ minHeight: m.controlHeight }),
          icon: Scale,
          onPress: mapMsg(Message.OpenedWeightSheet()),
        }),
      ),
      metrics.activityDate !== undefined &&
        metrics.activityDate !== model.todayDate &&
        Typography.muted(h).children(`Latest activity · ${metrics.activityDate}`),
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 4 }).children(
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
      h.view
        .style({
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: m.spacing * 4,
          borderTopWidth: m.hairline,
          borderTopColor: h.reads.theme.line,
          paddingTop: m.spacing * 4,
        })
        .children(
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
