import { Schema } from 'effect';

export const PelotonSensorStatusSchema = Schema.Literals([
  'unavailable',
  'connecting',
  'needs_permission',
  'connected',
  'disconnected',
]);
export type PelotonSensorStatus = typeof PelotonSensorStatusSchema.Type;

export const PelotonSensorReadingSchema = Schema.Struct({
  available: Schema.Boolean,
  status: PelotonSensorStatusSchema,
  source: Schema.NullOr(Schema.String),
  cadenceRpm: Schema.Int,
  resistance: Schema.Int,
  outputWatts: Schema.Int,
  speedMph: Schema.Number,
  updatedAtMs: Schema.Number,
  framesReceived: Schema.Number,
  permissionNeeded: Schema.Boolean,
  error: Schema.NullOr(Schema.String),
});
export type PelotonSensorReading = typeof PelotonSensorReadingSchema.Type;

export const BikeRideStatsSchema = Schema.Struct({
  sensorStatus: PelotonSensorStatusSchema,
  source: Schema.NullOr(Schema.String),
  cadenceRpm: Schema.Int,
  resistance: Schema.Int,
  outputWatts: Schema.Int,
  speedMph: Schema.Number,
  totalOutputKj: Schema.Number,
  distanceMiles: Schema.Number,
  avgOutputWatts: Schema.Int,
  peakOutputWatts: Schema.Int,
  avgCadenceRpm: Schema.Int,
  avgResistance: Schema.Int,
  activeSeconds: Schema.Number,
  sampleCount: Schema.Int,
  outputSumWatts: Schema.Number,
  cadenceSumRpm: Schema.Number,
  resistanceSum: Schema.Number,
  permissionNeeded: Schema.Boolean,
  error: Schema.NullOr(Schema.String),
});
export type BikeRideStats = typeof BikeRideStatsSchema.Type;

export type TargetRangeStatus = 'below' | 'in_range' | 'above';

export const UNAVAILABLE_PELOTON_READING: PelotonSensorReading = {
  available: false,
  status: 'unavailable',
  source: null,
  cadenceRpm: 0,
  resistance: 0,
  outputWatts: 0,
  speedMph: 0,
  updatedAtMs: 0,
  framesReceived: 0,
  permissionNeeded: false,
  error: null,
};

export function createEmptyBikeRideStats(
  status: PelotonSensorStatus = 'unavailable',
): BikeRideStats {
  return {
    sensorStatus: status,
    source: null,
    cadenceRpm: 0,
    resistance: 0,
    outputWatts: 0,
    speedMph: 0,
    totalOutputKj: 0,
    distanceMiles: 0,
    avgOutputWatts: 0,
    peakOutputWatts: 0,
    avgCadenceRpm: 0,
    avgResistance: 0,
    activeSeconds: 0,
    sampleCount: 0,
    outputSumWatts: 0,
    cadenceSumRpm: 0,
    resistanceSum: 0,
    permissionNeeded: status === 'needs_permission',
    error: null,
  };
}

/**
 * Integrates one Peloton sensor reading into the live session stats.
 * Cumulative output (kJ), distance (mi), peak, and averages advance only when
 * `accumulate` is true (active ride step while running) and the sensor is connected.
 */
export function applyBikeReading(
  previous: BikeRideStats | undefined,
  reading: PelotonSensorReading,
  deltaSeconds: number,
  accumulate: boolean,
): BikeRideStats {
  const base = previous ?? createEmptyBikeRideStats(reading.status);
  const clampedDelta =
    Number.isFinite(deltaSeconds) && deltaSeconds > 0 ? Math.min(5, deltaSeconds) : 0;

  if (reading.status !== 'connected') {
    return {
      ...base,
      sensorStatus: reading.status,
      source: reading.source ?? base.source,
      permissionNeeded: reading.permissionNeeded,
      error: reading.error,
    };
  }

  const cadenceRpm = Math.max(0, Math.min(250, Math.round(reading.cadenceRpm)));
  const resistance = Math.max(0, Math.min(100, Math.round(reading.resistance)));
  const outputWatts = Math.max(0, Math.min(2500, Math.round(reading.outputWatts)));
  const speedMph =
    Number.isFinite(reading.speedMph) && reading.speedMph > 0
      ? Math.round(reading.speedMph * 10) / 10
      : 0;

  if (!accumulate || clampedDelta <= 0) {
    return {
      ...base,
      sensorStatus: 'connected',
      source: reading.source ?? base.source,
      cadenceRpm,
      resistance,
      outputWatts,
      speedMph,
      permissionNeeded: false,
      error: null,
    };
  }

  const activeSeconds = base.activeSeconds + clampedDelta;
  const totalOutputKj = base.totalOutputKj + (outputWatts * clampedDelta) / 1000;
  const distanceMiles = base.distanceMiles + (speedMph * clampedDelta) / 3600;
  const sampleCount = base.sampleCount + 1;
  const outputSumWatts = base.outputSumWatts + outputWatts;
  const cadenceSumRpm = base.cadenceSumRpm + cadenceRpm;
  const resistanceSum = base.resistanceSum + resistance;

  return {
    sensorStatus: 'connected',
    source: reading.source ?? base.source,
    cadenceRpm,
    resistance,
    outputWatts,
    speedMph,
    totalOutputKj: Math.round(totalOutputKj * 1000) / 1000,
    distanceMiles: Math.round(distanceMiles * 10_000) / 10_000,
    avgOutputWatts: Math.round(outputSumWatts / sampleCount),
    peakOutputWatts: Math.max(base.peakOutputWatts, outputWatts),
    avgCadenceRpm: Math.round(cadenceSumRpm / sampleCount),
    avgResistance: Math.round(resistanceSum / sampleCount),
    activeSeconds: Math.round(activeSeconds * 10) / 10,
    sampleCount,
    outputSumWatts,
    cadenceSumRpm,
    resistanceSum,
    permissionNeeded: false,
    error: null,
  };
}

export function evaluateTargetRange(
  value: number,
  range: readonly [number, number],
): TargetRangeStatus {
  const [lo, hi] = range;
  if (value < lo) {
    return 'below';
  }
  if (value > hi) {
    return 'above';
  }
  return 'in_range';
}

export function hasRecordedBikeOutput(stats: BikeRideStats | undefined): boolean {
  if (stats === undefined) {
    return false;
  }
  return stats.sampleCount > 0 || stats.totalOutputKj > 0 || stats.distanceMiles > 0;
}

export function formatOutputKj(totalOutputKj: number): string {
  const safe = Number.isFinite(totalOutputKj) && totalOutputKj > 0 ? totalOutputKj : 0;
  return String(Math.round(safe));
}

export function formatDistanceMiles(distanceMiles: number): string {
  const safe = Number.isFinite(distanceMiles) && distanceMiles > 0 ? distanceMiles : 0;
  return safe.toFixed(2);
}

export function formatSpeedMph(speedMph: number): string {
  const safe = Number.isFinite(speedMph) && speedMph > 0 ? speedMph : 0;
  return safe.toFixed(1);
}
