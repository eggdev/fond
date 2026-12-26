import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import * as Studio from '@features/workout/native/studio-layout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import type { PlaybackStep } from '@repo/workout/types/workout';
import { Activity, Flame, HeartPulse, Sparkles } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

export function nativeStepHrBadge<M>(h: ThemedH<M>, step: PlaybackStep) {
  if (step.targetHrZone === undefined || step.targetHrBpm === undefined) {
    return false;
  }
  return badge(h, {
    variant: step.targetHrZone >= 4 ? 'warning-light' : 'info',
    size: 'sm',
    label: `Zone ${step.targetHrZone} · ${step.targetHrBpm[0]}-${step.targetHrBpm[1]} bpm`,
  });
}

function readinessVariant(level: DerivedWorkoutView['hrReadiness']['level']) {
  if (level === 'red') {
    return 'destructive-light' as const;
  }
  if (level === 'amber') {
    return 'warning-light' as const;
  }
  return 'success-light' as const;
}

export function readinessBadge<M>(h: ThemedH<M>, readiness: DerivedWorkoutView['hrReadiness']) {
  return badge(h, { variant: readinessVariant(readiness.level), label: readiness.label });
}

function formatVitalsSummary(readiness: DerivedWorkoutView['hrReadiness']): string | null {
  const parts: string[] = [];
  if (readiness.hrvMs !== undefined) {
    const base = readiness.hrvBaselineMs === undefined ? '' : `/${readiness.hrvBaselineMs}`;
    parts.push(`HRV ${readiness.hrvMs}${base} ms`);
  }
  if (readiness.restingHrBpm !== undefined) {
    parts.push(`RHR ${readiness.restingHrBpm} bpm`);
  }
  if (readiness.sleepHours !== undefined) {
    parts.push(`Sleep ${readiness.sleepHours.toFixed(1)}h`);
  }
  return parts.length > 0 ? parts.join(' · ') : null;
}

export function nativeHeartRateTodayCard<M>(
  h: ThemedH<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  sessionActive: boolean,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const { hrReadiness, hrWeeklyBudget, plan } = derived;
  const prescription = plan?.hrPrescription;
  const vitalsText = formatVitalsSummary(hrReadiness);
  const busy = sessionActive || model.busyAction !== null;

  return Studio.panel(h).children(
    Studio.row(h).children(
      Studio.choices(h)
        .style({ alignItems: 'center' })
        .children(
          icon(h, { icon: HeartPulse, size: m.textTitle, color: t.accent }),
          Typography.h4(h).children('Heart rate & readiness'),
        ),
      !derived.todayWorkout && readinessBadge(h, hrReadiness),
    ),
    prescription !== undefined &&
      badge(h, {
        variant: prescription.targetZone >= 4 ? 'warning-light' : 'info',
        size: 'sm',
        label: `Zone ${prescription.targetZone} · ${prescription.minBpm}-${prescription.maxBpm} bpm`,
      }),
    Typography.muted(h).children(
      prescription === undefined ? hrReadiness.rationale : prescription.rationale,
    ),
    vitalsText !== null && Typography.small(h).children(vitalsText),
    Typography.muted(h).children(hrWeeklyBudget.summary),
    sessionActive && Typography.muted(h).children('Finish your session to build a new workout.'),
    Studio.choices(h).children(
      button(h, {
        label: 'Zone 2 Ride',
        variant: 'outline',
        element: h.view.style({ minHeight: m.controlHeight }),
        icon: Activity,
        disabled: busy,
        onPress: mapMsg(
          Message.ClickedGenerate({
            archetype: 'peloton_ride',
            rideStyle: 'zone2_base',
          }),
        ),
      }),
      button(h, {
        label: '4x4 VO2max',
        variant: 'outline',
        element: h.view.style({ minHeight: m.controlHeight }),
        icon: Flame,
        disabled: busy,
        onPress: mapMsg(
          Message.ClickedGenerate({
            archetype: 'peloton_ride',
            rideStyle: 'vo2_4x4',
          }),
        ),
      }),
      button(h, {
        label: 'Pilates Board',
        variant: 'outline',
        element: h.view.style({ minHeight: m.controlHeight }),
        icon: Activity,
        disabled: busy,
        onPress: mapMsg(
          Message.ClickedGenerate({
            archetype: 'pilates_core',
          }),
        ),
      }),
      button(h, {
        label: 'Auto HR',
        variant: 'secondary',
        element: h.view.style({ minHeight: m.controlHeight }),
        icon: Sparkles,
        disabled: busy,
        onPress: mapMsg(Message.ClickedGenerate({})),
      }),
    ),
  );
}
