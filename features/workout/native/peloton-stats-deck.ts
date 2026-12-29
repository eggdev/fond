import * as WorkoutModel from '@features/workout/model/workout';
import * as Studio from '@features/workout/native/studio-layout';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { badge } from '@repo/design-system/ui/native/badge';
import { button } from '@repo/design-system/ui/native/button';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import * as Typography from '@repo/design-system/ui/native/typography';
import * as BikeTelemetry from '@repo/workout/types/bike-telemetry';
import type { BikeRideStats, TargetRangeStatus } from '@repo/workout/types/bike-telemetry';
import type { PlaybackStep } from '@repo/workout/types/workout';
import { Usb } from 'lucide';

const { Message } = WorkoutModel;
const { nativeMetrics: m } = NativeTokens;

function statusBadgeMeta(status: BikeRideStats['sensorStatus']) {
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

function cadenceGuidance(status: TargetRangeStatus): string {
  if (status === 'in_range') {
    return 'In range';
  }
  return status === 'below' ? 'Spin faster' : 'Ease cadence';
}

function resistanceGuidance(status: TargetRangeStatus): string {
  if (status === 'in_range') {
    return 'In range';
  }
  return status === 'below' ? 'Add resistance' : 'Drop resistance';
}

function formatRangeSubline(
  range: readonly [number, number] | undefined,
  state: TargetRangeStatus | undefined,
  fallback: string,
  guide: (status: TargetRangeStatus) => string,
): string {
  if (range === undefined) {
    return fallback;
  }
  if (state === undefined) {
    return `Target ${range[0]}–${range[1]}`;
  }
  return `${range[0]}–${range[1]} · ${guide(state)}`;
}

function rangeBadgeVariant(live: boolean, rangeState: TargetRangeStatus | undefined) {
  if (!live || rangeState === undefined) {
    return 'outline' as const;
  }
  return rangeState === 'in_range' ? ('success-light' as const) : ('warning-light' as const);
}

function renderPrimaryTile<M>(
  h: ThemedH<M>,
  options: {
    readonly label: string;
    readonly value: string;
    readonly unit: string;
    readonly subline: string;
    readonly rangeState?: TargetRangeStatus | undefined;
    readonly live: boolean;
  },
) {
  const t = h.reads.theme;
  const inRange = options.live && options.rangeState === 'in_range';

  return h.view
    .style({
      flex: 1,
      minWidth: m.spacing * 24,
      backgroundColor: t.surfaceRaised,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: inRange ? t.successFill : t.line,
      paddingHorizontal: m.spacing * (t.isWide ? 4 : 3),
      paddingVertical: m.spacing * (t.isWide ? 3 : 2.5),
      gap: m.spacing,
    })
    .children(
      Typography.muted(h).children(options.label),
      h.view
        .style({ flexDirection: 'row', alignItems: 'baseline', gap: m.spacing })
        .children(
          Typography.metric(h, { size: t.isWide ? 'hero' : 'display' }).children(options.value),
          Typography.muted(h).children(options.unit),
        ),
      options.rangeState === undefined
        ? Typography.metric(h, { size: 'muted' }).prop('numberOfLines', 1).children(options.subline)
        : badge(h, {
            size: 'sm',
            variant: rangeBadgeVariant(options.live, options.rangeState),
            label: options.subline,
          }),
    );
}

function renderSummaryItem<M>(h: ThemedH<M>, label: string, value: string) {
  return h.view
    .style({ flex: 1, minWidth: m.spacing * 20, gap: m.spacing / 2 })
    .children(
      Typography.muted(h).children(label),
      Typography.metric(h, { size: 'body' }).children(value),
    );
}

function renderDeckHeader<M>(
  h: ThemedH<M>,
  stats: BikeRideStats,
  step: PlaybackStep,
  mapMsg: (msg: WorkoutModel.WorkoutMessage) => M,
) {
  const badgeMeta = statusBadgeMeta(stats.sensorStatus);
  const { rideTarget } = step;
  return Studio.row(h).children(
    badge(h, {
      variant: badgeMeta.variant,
      dot: badgeMeta.dot,
      label: badgeMeta.label,
    }),
    stats.sensorStatus === 'needs_permission' &&
      button(h, {
        element: h.view.style({ minHeight: m.controlHeight }),
        label: 'Connect bike',
        icon: Usb,
        variant: 'primary',
        onPress: mapMsg(Message.ClickedConnectBike()),
      }),
    stats.sensorStatus !== 'needs_permission' &&
      rideTarget !== undefined &&
      badge(h, {
        variant: 'outline',
        label: rideTarget.position === 'standing' ? 'Out of saddle' : 'Seated',
      }),
  );
}

function renderPrimaryMetricsRow<M>(h: ThemedH<M>, stats: BikeRideStats, step: PlaybackStep) {
  const live = stats.sensorStatus === 'connected';
  const { rideTarget } = step;
  const cadenceRange = rideTarget?.cadenceRpm;
  const resistanceRange = rideTarget?.resistance;
  const cadenceState =
    live && cadenceRange !== undefined && stats.cadenceRpm > 0
      ? BikeTelemetry.evaluateTargetRange(stats.cadenceRpm, cadenceRange)
      : undefined;
  const resistanceState =
    live && resistanceRange !== undefined
      ? BikeTelemetry.evaluateTargetRange(stats.resistance, resistanceRange)
      : undefined;
  const outputSubline =
    stats.sampleCount > 0
      ? `Avg ${stats.avgOutputWatts} W · Peak ${stats.peakOutputWatts} W`
      : 'Instant power';

  return h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 2 }).children(
    renderPrimaryTile(h, {
      label: 'Cadence',
      value: live ? String(stats.cadenceRpm) : '—',
      unit: 'rpm',
      subline: formatRangeSubline(
        cadenceRange,
        cadenceState,
        live ? `Avg ${stats.avgCadenceRpm} rpm` : 'Waiting for cadence',
        cadenceGuidance,
      ),
      rangeState: cadenceState,
      live,
    }),
    renderPrimaryTile(h, {
      label: 'Output',
      value: live ? String(stats.outputWatts) : '—',
      unit: 'W',
      subline: outputSubline,
      live,
    }),
    renderPrimaryTile(h, {
      label: 'Resistance',
      value: live ? String(stats.resistance) : '—',
      unit: '%',
      subline: formatRangeSubline(
        resistanceRange,
        resistanceState,
        live ? `Avg ${stats.avgResistance}%` : 'Waiting for resistance',
        resistanceGuidance,
      ),
      rangeState: resistanceState,
      live,
    }),
  );
}

export function nativePelotonStatsDeck<M>(
  h: ThemedH<M>,
  options: {
    readonly stats: BikeRideStats;
    readonly step: PlaybackStep;
    readonly mapMsg: (msg: WorkoutModel.WorkoutMessage) => M;
  },
) {
  const { stats, step, mapMsg } = options;
  const t = h.reads.theme;
  const live = stats.sensorStatus === 'connected';
  const hasTotals = BikeTelemetry.hasRecordedBikeOutput(stats);

  return h.view
    .prop('testID', 'peloton-live-stats')
    .style({
      backgroundColor: t.surface,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      padding: m.spacing * (t.isWide ? 4 : 3),
      gap: m.spacing * 3,
    })
    .children(
      renderDeckHeader(h, stats, step, mapMsg),
      stats.sensorStatus === 'needs_permission' &&
        Typography.muted(h).children(
          'Allow USB access to the Bike+ sensor to show live output, cadence, and resistance.',
        ),
      stats.sensorStatus === 'disconnected' &&
        hasTotals &&
        Typography.muted(h).children('Waiting for bike signal. Your ride totals stay saved.'),
      renderPrimaryMetricsRow(h, stats, step),
      h.view
        .style({
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: m.spacing * 3,
          borderTopWidth: m.hairline,
          borderTopColor: t.line,
          paddingTop: m.spacing * 2.5,
        })
        .children(
          renderSummaryItem(
            h,
            'Total output',
            `${BikeTelemetry.formatOutputKj(stats.totalOutputKj)} kJ`,
          ),
          renderSummaryItem(
            h,
            'Distance',
            `${BikeTelemetry.formatDistanceMiles(stats.distanceMiles)} mi`,
          ),
          renderSummaryItem(
            h,
            'Speed',
            live ? `${BikeTelemetry.formatSpeedMph(stats.speedMph)} mph` : '—',
          ),
          t.isWide === true && renderSummaryItem(h, 'Avg output', `${stats.avgOutputWatts} W`),
        ),
    );
}

export function nativePelotonRideSummary<M>(h: ThemedH<M>, stats: BikeRideStats) {
  const t = h.reads.theme;
  return h.view
    .prop('testID', 'peloton-ride-summary')
    .style({
      width: '100%',
      backgroundColor: t.surfaceRaised,
      borderRadius: m.radiusSurface,
      borderWidth: m.hairline,
      borderColor: t.line,
      padding: m.spacing * 4,
      gap: m.spacing * 3,
    })
    .children(
      Studio.row(h).children(
        Typography.large(h).children('Ride stats'),
        badge(h, {
          variant: 'outline',
          label: `${BikeTelemetry.formatOutputKj(stats.totalOutputKj)} kJ`,
        }),
      ),
      h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', gap: m.spacing * 3 })
        .children(
          renderSummaryItem(
            h,
            'Total output',
            `${BikeTelemetry.formatOutputKj(stats.totalOutputKj)} kJ`,
          ),
          renderSummaryItem(h, 'Avg output', `${stats.avgOutputWatts} W`),
          renderSummaryItem(h, 'Peak output', `${stats.peakOutputWatts} W`),
          renderSummaryItem(
            h,
            'Distance',
            `${BikeTelemetry.formatDistanceMiles(stats.distanceMiles)} mi`,
          ),
          renderSummaryItem(h, 'Avg cadence', `${stats.avgCadenceRpm} rpm`),
          renderSummaryItem(h, 'Avg resistance', `${stats.avgResistance}%`),
        ),
    );
}
