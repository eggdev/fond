import * as AthCrypto from '@repo/workout/types/ath-crypto';
import * as Blocks from '@repo/workout/types/ath-package-blocks';
import type { AthRecordType } from '@repo/workout/types/ath-package-blocks';
import type { HealthDaySummary } from '@repo/workout/ui/health-bridge';

export type AppendAthRecordFn = (
  createdMs: number,
  seedKey: string,
  recordType: AthRecordType,
  data: globalThis.Record<string, unknown>,
  author: 'tool' | 'athlete',
  extensions?: globalThis.Record<string, unknown>,
) => string;

export function appendVitalDayRecords(
  day: HealthDaySummary,
  anchorMs: number,
  healthKitSourceId: string,
  appendRecord: AppendAthRecordFn,
): void {
  const dayMs = Blocks.parseTimestampMs(day.date, anchorMs);
  const dayIso = AthCrypto.isoUtcMillis(dayMs);
  const receipt = Blocks.makeTimestampReceipt(dayIso);

  if (day.restingHrBpm !== undefined && day.restingHrBpm > 0) {
    appendRecord(
      dayMs + 10,
      `vital:rhr:${day.date}:${day.rhrSourceId ?? 'hk'}`,
      'point_measurement',
      {
        source_id: healthKitSourceId,
        received_at: dayIso,
        received_at_basis: 'local_write_time',
        quantity: 'resting_heart_rate',
        recorded_at: dayIso,
        input_timestamp: receipt,
        value: {
          standard_value: day.restingHrBpm,
          standard_unit: 'bpm',
          input_value: day.restingHrBpm,
          input_unit: 'bpm',
        },
      },
      'tool',
    );
  }

  if (day.hrvMs !== undefined && day.hrvMs > 0) {
    const hrvQuantity = day.hrvStatistic === 'rmssd' ? 'hrv_rmssd' : 'hrv_sdnn';
    appendRecord(
      dayMs + 20,
      `vital:${hrvQuantity}:${day.date}:${day.hrvSourceId ?? 'hk'}`,
      'point_measurement',
      {
        source_id: healthKitSourceId,
        received_at: dayIso,
        received_at_basis: 'local_write_time',
        quantity: hrvQuantity,
        recorded_at: dayIso,
        input_timestamp: receipt,
        value: {
          standard_value: day.hrvMs,
          standard_unit: 'ms',
          input_value: day.hrvMs,
          input_unit: 'ms',
        },
      },
      'tool',
    );
  }

  if (day.weightLb !== undefined && day.weightLb > 0) {
    const kg = Math.round((day.weightLb / Blocks.LB_PER_KG) * 100) / 100;
    appendRecord(
      dayMs + 30,
      `vital:weight:${day.date}`,
      'point_measurement',
      {
        source_id: healthKitSourceId,
        received_at: dayIso,
        received_at_basis: 'local_write_time',
        quantity: 'body_weight',
        recorded_at: dayIso,
        input_timestamp: receipt,
        value: {
          standard_value: kg,
          standard_unit: 'kg',
          input_value: day.weightLb,
          input_unit: 'lb',
        },
      },
      'tool',
    );
  }

  if (day.vo2Max !== undefined && day.vo2Max > 0) {
    appendRecord(
      dayMs + 40,
      `vital:vo2max:${day.date}`,
      'point_measurement',
      {
        source_id: healthKitSourceId,
        received_at: dayIso,
        received_at_basis: 'local_write_time',
        quantity: 'vo2_max',
        recorded_at: dayIso,
        input_timestamp: receipt,
        value: {
          standard_value: day.vo2Max,
          standard_unit: 'ml/kg/min',
          input_value: day.vo2Max,
          input_unit: 'ml/kg/min',
        },
      },
      'tool',
    );
  }

  if (day.sleepHours !== undefined && day.sleepHours > 0) {
    const asleepSeconds = Math.round(day.sleepHours * 3600);
    const sleepStartIso = AthCrypto.isoUtcMillis(Math.max(0, dayMs - asleepSeconds * 1000));
    appendRecord(
      dayMs + 50,
      `vital:sleep:${day.date}`,
      'sleep_session',
      {
        source_id: healthKitSourceId,
        received_at: dayIso,
        received_at_basis: 'local_write_time',
        start_at: sleepStartIso,
        end_at: dayIso,
        input_start_timestamp: Blocks.makeTimestampReceipt(sleepStartIso),
        input_end_timestamp: receipt,
        asleep_seconds: asleepSeconds,
        source_reported_summaries: [],
      },
      'tool',
    );
  }

  if (day.steps !== undefined && day.steps > 0) {
    appendRecord(
      dayMs + 60,
      `vital:steps:${day.date}`,
      'provider_summary',
      {
        source_id: healthKitSourceId,
        received_at: dayIso,
        received_at_basis: 'local_write_time',
        summary_type: 'steps',
        recorded_at: dayIso,
        input_timestamp: receipt,
        value: {
          standard_value: day.steps,
          standard_unit: 'steps',
          input_value: day.steps,
          input_unit: 'steps',
        },
      },
      'tool',
    );
  }

  if (day.activeKcal !== undefined && day.activeKcal > 0) {
    appendRecord(
      dayMs + 70,
      `vital:active-energy:${day.date}`,
      'provider_summary',
      {
        source_id: healthKitSourceId,
        received_at: dayIso,
        received_at_basis: 'local_write_time',
        summary_type: 'active_energy',
        recorded_at: dayIso,
        input_timestamp: receipt,
        value: {
          standard_value: day.activeKcal,
          standard_unit: 'kcal',
          input_value: day.activeKcal,
          input_unit: 'kcal',
        },
      },
      'tool',
    );
  }
}
