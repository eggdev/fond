import { describe, expect, test } from 'bun:test';

import * as BikeTelemetry from '@repo/workout/types/bike-telemetry';
import * as PelotonBridge from '@repo/workout/ui/peloton-bridge';

describe('BikeTelemetry and PelotonBridge', () => {
  test('accumulates output kJ, distance, peak, and averages while riding and preserves totals on disconnect', () => {
    const firstReading: BikeTelemetry.PelotonSensorReading = {
      available: true,
      status: 'connected',
      source: 'bike_plus_usb',
      cadenceRpm: 88,
      resistance: 42,
      outputWatts: 200,
      speedMph: 20,
      updatedAtMs: 1000,
      framesReceived: 1,
      permissionNeeded: false,
      error: null,
    };

    const s1 = BikeTelemetry.applyBikeReading(undefined, firstReading, 5, true);
    expect(s1.sensorStatus).toBe('connected');
    expect(s1.cadenceRpm).toBe(88);
    expect(s1.resistance).toBe(42);
    expect(s1.outputWatts).toBe(200);
    expect(s1.totalOutputKj).toBeCloseTo(1, 3);
    expect(s1.avgOutputWatts).toBe(200);
    expect(s1.peakOutputWatts).toBe(200);
    expect(s1.distanceMiles).toBeGreaterThan(0.02);

    const secondReading: BikeTelemetry.PelotonSensorReading = {
      ...firstReading,
      cadenceRpm: 96,
      resistance: 48,
      outputWatts: 300,
      speedMph: 24,
      framesReceived: 2,
    };

    const s2 = BikeTelemetry.applyBikeReading(s1, secondReading, 5, true);
    expect(s2.totalOutputKj).toBeCloseTo(2.5, 3);
    expect(s2.avgOutputWatts).toBe(250);
    expect(s2.peakOutputWatts).toBe(300);
    expect(s2.avgCadenceRpm).toBe(92);
    expect(s2.avgResistance).toBe(45);

    // Paused updates instantaneous readings without integrating cumulative work.
    const paused = BikeTelemetry.applyBikeReading(s2, secondReading, 5, false);
    expect(paused.totalOutputKj).toBe(s2.totalOutputKj);
    expect(paused.sampleCount).toBe(s2.sampleCount);

    // Disconnected keeps cumulative ride totals intact.
    const disconnected = BikeTelemetry.applyBikeReading(
      s2,
      { ...secondReading, status: 'disconnected', error: 'Cable unplugged' },
      5,
      true,
    );
    expect(disconnected.sensorStatus).toBe('disconnected');
    expect(disconnected.totalOutputKj).toBe(s2.totalOutputKj);
    expect(disconnected.peakOutputWatts).toBe(300);
  });

  test('evaluates cadence and resistance target ranges', () => {
    expect(BikeTelemetry.evaluateTargetRange(75, [80, 95])).toBe('below');
    expect(BikeTelemetry.evaluateTargetRange(88, [80, 95])).toBe('in_range');
    expect(BikeTelemetry.evaluateTargetRange(102, [80, 95])).toBe('above');
  });

  test('reads and controls FondNative Peloton sensor bridge safely', () => {
    const prevExpo: unknown = Reflect.get(globalThis, 'expo');
    let started = 0;
    let stopped = 0;
    let requested = 0;
    try {
      Reflect.deleteProperty(globalThis, 'expo');
      expect(PelotonBridge.hasPelotonSensorBridge()).toBe(false);
      expect(PelotonBridge.readPelotonMetrics().status).toBe('unavailable');

      Reflect.set(globalThis, 'expo', {
        modules: {
          FondNative: {
            pelotonSensorStatus: () => ({
              available: true,
              status: 'connecting',
              source: null,
              cadenceRpm: 0,
              resistance: 0,
              outputWatts: 0,
              speedMph: 0,
              updatedAtMs: 0,
              framesReceived: 0,
              permissionNeeded: false,
              error: null,
            }),
            startPelotonSensors: () => {
              started += 1;
              return {
                available: true,
                status: 'needs_permission',
                source: null,
                cadenceRpm: 0,
                resistance: 0,
                outputWatts: 0,
                speedMph: 0,
                updatedAtMs: 0,
                framesReceived: 0,
                permissionNeeded: true,
                error: null,
              };
            },
            requestPelotonUsbPermission: () => {
              requested += 1;
              return {
                available: true,
                status: 'connecting',
                source: 'bike_plus_usb',
                cadenceRpm: 0,
                resistance: 0,
                outputWatts: 0,
                speedMph: 0,
                updatedAtMs: 0,
                framesReceived: 0,
                permissionNeeded: false,
                error: null,
              };
            },
            readPelotonMetrics: () => ({
              available: true,
              status: 'connected',
              source: 'bike_plus_usb',
              cadenceRpm: 91,
              resistance: 44,
              outputWatts: 192,
              speedMph: 19.6,
              updatedAtMs: 5000,
              framesReceived: 12,
              permissionNeeded: false,
              error: null,
            }),
            stopPelotonSensors: () => {
              stopped += 1;
              return true;
            },
          },
        },
      });

      expect(PelotonBridge.hasPelotonSensorBridge()).toBe(true);
      expect(PelotonBridge.startPelotonSensors().status).toBe('needs_permission');
      expect(PelotonBridge.requestPelotonUsbPermission().status).toBe('connecting');
      const live = PelotonBridge.readPelotonMetrics();
      expect(live.status).toBe('connected');
      expect(live.cadenceRpm).toBe(91);
      expect(live.outputWatts).toBe(192);
      expect(live.resistance).toBe(44);
      expect(PelotonBridge.stopPelotonSensors()).toBe(true);
      expect(started).toBe(1);
      expect(requested).toBe(1);
      expect(stopped).toBe(1);
    } finally {
      if (prevExpo === undefined) {
        Reflect.deleteProperty(globalThis, 'expo');
      } else {
        Reflect.set(globalThis, 'expo', prevExpo);
      }
    }
  });
});
