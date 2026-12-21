import * as WorkoutModel from '@features/workout/model/workout';
import type { DerivedWorkoutView } from '@features/workout/model/workout-derive';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as WebCard from '@repo/design-system/ui/web/card';
import { icon } from '@repo/design-system/ui/web/icon';
import * as Typography from '@repo/design-system/ui/web/typography';
import type { Html } from 'effect/ui/html';
import { Activity, Flame, HeartPulse, Sparkles } from 'lucide';

const { Message } = WorkoutModel;

function readinessVariant(level: DerivedWorkoutView['hrReadiness']['level']) {
  if (level === 'red') {
    return 'destructive-light' as const;
  }
  if (level === 'amber') {
    return 'warning-light' as const;
  }
  return 'success-light' as const;
}

function zoneVariant(zone: number) {
  if (zone >= 4) {
    return 'warning-light' as const;
  }
  if (zone === 2) {
    return 'info' as const;
  }
  return 'secondary' as const;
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

export function webHeartRateTodayCard<M>(
  h: Html.H<M>,
  model: WorkoutModel.WorkoutModelState,
  derived: DerivedWorkoutView,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const { hrReadiness, hrWeeklyBudget, plan } = derived;
  const prescription = plan?.hrPrescription;
  const vitalsText = formatVitalsSummary(hrReadiness);
  const busy = model.busyAction !== null;

  return WebCard.card(h, { flat: true, size: 'sm', className: 'w-full' }).children(
    WebCard.cardContent(h, { size: 'sm' }).children(
      h.div.class('flex flex-col gap-3 pt-4').children(
        h.div.class('flex flex-wrap items-center justify-between gap-2').children(
          h.div
            .class('flex items-center gap-2')
            .children(
              icon(h, { icon: HeartPulse, size: 16 }),
              Typography.small(h).children('Heart Rate & Readiness'),
            ),
          h.div.class('flex flex-wrap items-center gap-1.5').children(
            badge(h, {
              variant: readinessVariant(hrReadiness.level),
              size: 'sm',
              label: hrReadiness.label,
            }),
            prescription !== undefined &&
              badge(h, {
                variant: zoneVariant(prescription.targetZone),
                size: 'sm',
                label: `Zone ${prescription.targetZone} · ${prescription.minBpm}-${prescription.maxBpm} bpm`,
                className: 'tabular-nums',
              }),
          ),
        ),
        Typography.muted(h).children(
          prescription === undefined ? hrReadiness.rationale : prescription.rationale,
        ),
        h.div
          .class('flex flex-wrap items-center justify-between gap-2')
          .children(
            Typography.muted(h).children(hrWeeklyBudget.summary),
            vitalsText !== null &&
              Typography.small(h, { className: 'tabular-nums' }).children(vitalsText),
          ),
        h.div.class('flex flex-wrap items-center gap-2').children(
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
            label: 'Zone 1 Recovery',
            variant: 'outline',
            size: 'sm',
            disabled: busy,
            onPress: mapMsg(Message.ClickedGenerate({ archetype: 'flow_mobility' })),
          }),
          button(h, {
            label: 'Auto HR Plan',
            variant: 'secondary',
            size: 'sm',
            icon: Sparkles,
            disabled: busy,
            onPress: mapMsg(Message.ClickedGenerate({})),
          }),
        ),
      ),
    ),
  );
}
