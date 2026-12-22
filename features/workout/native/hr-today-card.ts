import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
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
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const t = h.reads.theme;
  const { hrReadiness, hrWeeklyBudget, plan } = derived;
  const prescription = plan?.hrPrescription;
  const vitalsText = formatVitalsSummary(hrReadiness);
  const busy = model.busyAction !== null;

  return h.view
    .style({
      backgroundColor: t.surface,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      paddingHorizontal: m.spacing * 4,
      paddingVertical: m.spacing * 3.5,
      gap: m.spacing * 2.5,
    })
    .children(
      h.view
        .style({
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: m.spacing * 1.5,
        })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: m.spacing * 1.5 })
            .children(
              icon(h, { icon: HeartPulse, size: m.spacing * 4.5, color: t.accent }),
              Typography.h4(h).children('HR & Readiness'),
            ),
          badge(h, {
            variant: readinessVariant(hrReadiness.level),
            size: 'sm',
            label: hrReadiness.label,
          }),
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
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 1.5 }).children(
        button(h, {
          label: 'Zone 2 Ride',
          variant: 'outline',
          size: 'sm',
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
          size: 'sm',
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
          label: 'Auto HR',
          variant: 'secondary',
          size: 'sm',
          icon: Sparkles,
          disabled: busy,
          onPress: mapMsg(Message.ClickedGenerate({})),
        }),
      ),
    );
}
