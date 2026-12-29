import * as WorkoutModel from '@features/workout/model/workout';
import { badge } from '@repo/design-system/ui/web/badge';
import { button } from '@repo/design-system/ui/web/button';
import * as Typography from '@repo/design-system/ui/web/typography';
import * as BikeTelemetry from '@repo/workout/types/bike-telemetry';
import type { BikeRideStats, TargetRangeStatus } from '@repo/workout/types/bike-telemetry';
import type { PlaybackStep } from '@repo/workout/types/workout';
import type { Html } from 'effect/ui/html';
import { Usb } from 'lucide';

const { Message } = WorkoutModel;

function statusMeta(status: BikeRideStats['sensorStatus']) {
  if (status === 'connected') {
    return { variant: 'success-light' as const, label: 'Live bike stats', dot: true };
  }
  if (status === 'needs_permission') {
    return { variant: 'warning-light' as const, label: 'Allow bike USB', dot: false };
  }
  if (status === 'disconnected') {
    return { variant: 'warning-light' as const, label: 'Sensor paused', dot: false };
  }
  return { variant: 'outline' as const, label: 'Connecting to bike…', dot: false };
}

function rangeNote(kind: 'cadence' | 'resistance', state: TargetRangeStatus): string {
  if (state === 'in_range') {
    return 'In range';
  }
  if (kind === 'cadence') {
    return state === 'below' ? 'Spin faster' : 'Ease cadence';
  }
  return state === 'below' ? 'Add resistance' : 'Drop resistance';
}

function formatWebRangeSubline(
  kind: 'cadence' | 'resistance',
  range: readonly [number, number] | undefined,
  state: TargetRangeStatus | undefined,
  fallback: string,
): string {
  if (range === undefined) {
    return fallback;
  }
  if (state === undefined) {
    return `Target ${range[0]}–${range[1]}`;
  }
  return `${range[0]}–${range[1]} · ${rangeNote(kind, state)}`;
}

function tile<M>(
  h: Html.H<M>,
  options: {
    readonly label: string;
    readonly value: string;
    readonly unit: string;
    readonly subline: string;
    readonly inRange?: boolean;
  },
) {
  return h.div
    .class(
      `flex flex-col gap-1 rounded-surface border bg-surface-raised p-3 ${
        options.inRange === true ? 'border-success-fill' : 'border-line'
      }`,
    )
    .children(
      h.span.class('text-caption text-fg-muted').children(options.label),
      h.div
        .class('flex items-baseline gap-1.5')
        .children(
          Typography.metric(h, { size: 'display' }).children(options.value),
          h.span.class('text-caption text-fg-muted').children(options.unit),
        ),
      h.span
        .class(
          `text-caption tabular-nums ${options.inRange === true ? 'text-success-fg' : 'text-fg-muted'}`,
        )
        .children(options.subline),
    );
}

function effortBarClass(effort: string): string {
  if (effort === 'all_out') {
    return 'h-5';
  }
  if (effort === 'hard') {
    return 'h-4';
  }
  if (effort === 'moderate') {
    return 'h-3';
  }
  return 'h-2';
}

function formatNextSegmentCallout(nextRide: PlaybackStep | undefined): string {
  const rt = nextRide?.rideTarget;
  if (!rt) {
    return 'Final cool-down spin';
  }
  const pos = rt.position === 'standing' ? 'Standing' : 'Seated';
  const type = rt.type.replaceAll('_', ' ');
  return `Next: ${pos} ${type} · ${rt.cadenceRpm[0]}–${rt.cadenceRpm[1]} rpm · Res ${rt.resistance[0]}–${rt.resistance[1]}`;
}

function renderWebRideProfileStrip<M>(
  h: Html.H<M>,
  steps: ReadonlyArray<PlaybackStep>,
  currentStepIndex: number,
) {
  const rideSteps = steps.filter((item) => item.rideTarget !== undefined);
  if (rideSteps.length < 2) {
    return false;
  }
  const activePos = rideSteps.findIndex((item) => item.index === currentStepIndex);
  const currentNum = activePos === -1 ? 1 : activePos + 1;
  const nextRide = activePos === -1 ? undefined : rideSteps[activePos + 1];

  return h.div
    .attr('data-testid', 'peloton-road-profile')
    .class('flex flex-col gap-2 border-t border-line pt-2')
    .children(
      h.div
        .class('flex flex-wrap items-center justify-between gap-2 text-caption tabular-nums')
        .children(
          h.span
            .class('font-medium text-fg')
            .children(`Interval ${currentNum} of ${rideSteps.length}`),
          h.span.class('text-fg-muted').children(formatNextSegmentCallout(nextRide)),
        ),
      h.div.class('flex h-5 items-end gap-1').children(
        rideSteps.map((item) => {
          const isCurrent = item.index === currentStepIndex;
          const isDone = item.index < currentStepIndex;
          let bg = 'bg-line';
          if (isCurrent) {
            bg = 'bg-accent';
          } else if (isDone) {
            bg = 'bg-success-fill';
          }
          return h.div
            .key(item.id)
            .style({ flexGrow: String(Math.max(1, Math.round((item.plannedSeconds || 30) / 15))) })
            .class(`rounded-control ${effortBarClass(item.rideTarget?.effort ?? 'easy')} ${bg}`);
        }),
      ),
    );
}

export function webPelotonStatsDeck<M>(
  h: Html.H<M>,
  options: {
    readonly stats: BikeRideStats;
    readonly step: PlaybackStep;
    readonly steps?: ReadonlyArray<PlaybackStep>;
    readonly currentStepIndex?: number;
    readonly mapMsg: (msg: WorkoutModel.WorkoutMessage) => M;
  },
) {
  const { stats, step, steps = [], currentStepIndex = step.index, mapMsg } = options;
  const live = stats.sensorStatus === 'connected';
  const meta = statusMeta(stats.sensorStatus);
  const cadRange = step.rideTarget?.cadenceRpm;
  const resRange = step.rideTarget?.resistance;
  const cadState =
    live && cadRange !== undefined && stats.cadenceRpm > 0
      ? BikeTelemetry.evaluateTargetRange(stats.cadenceRpm, cadRange)
      : undefined;
  const resState =
    live && resRange !== undefined
      ? BikeTelemetry.evaluateTargetRange(stats.resistance, resRange)
      : undefined;

  return h.div
    .attr('data-testid', 'peloton-live-stats')
    .class('flex flex-col gap-3 border-t border-line bg-surface p-4')
    .children(
      h.div.class('flex flex-wrap items-center justify-between gap-2').children(
        badge(h, { variant: meta.variant, dot: meta.dot, label: meta.label }),
        stats.sensorStatus === 'needs_permission' &&
          button(h, {
            label: 'Connect bike',
            icon: Usb,
            variant: 'primary',
            size: 'sm',
            onPress: mapMsg(Message.ClickedConnectBike()),
          }),
      ),
      h.div.class('grid grid-cols-3 gap-2').children(
        tile(h, {
          label: 'Cadence',
          value: live ? String(stats.cadenceRpm) : '—',
          unit: 'rpm',
          subline: formatWebRangeSubline(
            'cadence',
            cadRange,
            cadState,
            `Avg ${stats.avgCadenceRpm} rpm`,
          ),
          inRange: cadState === 'in_range',
        }),
        tile(h, {
          label: 'Output',
          value: live ? String(stats.outputWatts) : '—',
          unit: 'W',
          subline:
            stats.sampleCount > 0
              ? `Avg ${stats.avgOutputWatts} W · Peak ${stats.peakOutputWatts} W`
              : 'Instant power',
        }),
        tile(h, {
          label: 'Resistance',
          value: live ? String(stats.resistance) : '—',
          unit: '%',
          subline: formatWebRangeSubline(
            'resistance',
            resRange,
            resState,
            `Avg ${stats.avgResistance}%`,
          ),
          inRange: resState === 'in_range',
        }),
      ),
      h.div
        .class(
          'grid grid-cols-3 gap-2 border-t border-line pt-2 text-caption tabular-nums text-fg-muted',
        )
        .children(
          h.span.children(`Total ${BikeTelemetry.formatOutputKj(stats.totalOutputKj)} kJ`),
          h.span.children(`Distance ${BikeTelemetry.formatDistanceMiles(stats.distanceMiles)} mi`),
          h.span.children(
            live ? `Speed ${BikeTelemetry.formatSpeedMph(stats.speedMph)} mph` : 'Speed —',
          ),
        ),
      renderWebRideProfileStrip(h, steps, currentStepIndex),
    );
}

export function webPelotonRideSummary<M>(h: Html.H<M>, stats: BikeRideStats) {
  return h.div
    .attr('data-testid', 'peloton-ride-summary')
    .class('flex flex-col gap-2 rounded-surface border border-line bg-surface p-3')
    .children(
      Typography.small(h).children('Ride stats'),
      h.div
        .class('grid grid-cols-2 gap-2 text-caption tabular-nums text-fg-muted')
        .children(
          h.span.children(`Total output: ${BikeTelemetry.formatOutputKj(stats.totalOutputKj)} kJ`),
          h.span.children(`Avg output: ${stats.avgOutputWatts} W`),
          h.span.children(`Peak output: ${stats.peakOutputWatts} W`),
          h.span.children(`Distance: ${BikeTelemetry.formatDistanceMiles(stats.distanceMiles)} mi`),
          h.span.children(`Avg cadence: ${stats.avgCadenceRpm} rpm`),
          h.span.children(`Avg resistance: ${stats.avgResistance}%`),
        ),
    );
}
